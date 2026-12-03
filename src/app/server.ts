/**
 * The continuous-intelligence GitHub App server.
 *
 * GitHub ─webhook─► /webhook ─► gate per (repo, PR, head commit) ─► one required check run
 *   check Details link ─► /g/<id>: Course (DeepTutor lesson) and Exam (DeepTutor mimic exam)
 *   pass ─► ledger.recordPass (DeepTutor learner workspace) ─► check run success ─► PR mergeable
 *
 * Personal mode: the gate is a commitment device for the App's owner, not a security boundary.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate as scoreAttempt, gradeAll, minExplanationChars } from "../core/assessment.js";
import { LEVEL_SPECS, levelFromLabels, rank, type AssessedLevel } from "../core/levels.js";
import { DEFAULT_POLICY, POLICY_FILE, STATE_DIR, filterDiff, hasPathFilter, parsePolicy, type Policy } from "../core/policy.js";
import type { Concept, Provider } from "../providers/types.js";
import { renderMarkdown } from "../tutor/ui.js";
import type { ExamService } from "./exam.js";
import { verifyWebhook, type CheckRunInput, type GitHubApp } from "./github.js";
import type { Ledger } from "./ledger.js";
import { ConceptRegistry, type ConceptExtractor } from "./registry.js";
import { GateStore, assessedLevel, type Gate } from "./store.js";
import { renderHome, renderMissingWeb } from "./ui.js";

export interface AppOptions {
  github: GitHubApp;
  appId: string;
  webhookSecret: string;
  /** Base URL for check Details links, e.g. http://127.0.0.1:7430. */
  publicUrl: string;
  /** Holds gates/ and registry.json. */
  home: string;
  /** Personal mode: only this GitHub login's PRs are gated; others get a neutral check. */
  owner?: string;
  checkName?: string;
  extractor: ConceptExtractor;
  ledger: Ledger;
  exams: ExamService;
  /** Lessons, remedial lessons and written-answer grading for one gate (DeepTutor or offline). */
  providerFor: (g: Gate, save: () => void) => Provider;
  /** Max concurrent LLM-heavy jobs (extraction, lessons, exams, grading). */
  concurrency?: number;
  /** Overrides the level's exam time limit (tests). */
  timeLimitMs?: number;
  /** Built web app (index.html + assets). Defaults to dist/web next to the running bundle. */
  webDir?: string;
  log?: (m: string) => void;
}

export const CHECK_NAME = "continuous-intelligence";
const MAX_BODY = 10 * 1024 * 1024;
const PR_ACTIONS = new Set(["opened", "reopened", "synchronize", "labeled", "unlabeled", "ready_for_review", "edited"]);

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new Error("body too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
const send = (res: ServerResponse, code: number, body: string, type = "application/json") => {
  res.writeHead(code, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(body);
};
const json = (res: ServerResponse, code: number, v: unknown) => send(res, code, JSON.stringify(v));

const isLocal = (url: string) => { try { return /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(new URL(url).hostname); } catch { return false; } };
const pct = (n?: number) => `${Math.round((n ?? 0) * 100)}%`;

/** A tiny semaphore so a burst of webhooks can't fan out unbounded subscription calls. */
function limiter(n: number) {
  let active = 0; const waiting: Array<() => void> = [];
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    if (active >= n) await new Promise<void>((r) => waiting.push(r));
    active++;
    try { return await fn(); } finally { active--; waiting.shift()?.(); }
  };
}

/** What the browser sees: never answer keys or rubrics. */
export const timeLimitMs = (g: Gate, override?: number) => override ?? (g.level === "exempt" ? 0 : LEVEL_SPECS[assessedLevel(g)].timeLimitMin * 60_000);

export function publicView(g: Gate, o: { publicUrl: string; learnerLink?: string; timeLimitMs?: number }) {
  const open = g.exam.attempts.at(-1);
  const current = open && !open.graded ? open : undefined;
  const lv = g.level === "exempt" ? undefined : assessedLevel(g);
  const kinds = (qs: { kind: string }[]) => qs.reduce<Record<string, number>>((m, q) => ((m[q.kind] = (m[q.kind] ?? 0) + 1), m), {});
  const conceptById = new Map(g.concepts.map((c) => [c.id, c]));
  return {
    id: g.id, repo: g.repo, pr: g.pr, title: g.title, author: g.author, headSha: g.headSha, status: g.status, reason: g.reason, error: g.error,
    level: g.level, levelReason: g.levelReason, levelDescription: g.level === "exempt" ? "" : LEVEL_SPECS[g.level].description,
    passMark: g.level === "exempt" ? 0 : LEVEL_SPECS[g.level].passMark, localhost: isLocal(o.publicUrl), learnerLink: o.learnerLink,
    concepts: g.concepts.map((c) => {
      const k = g.known.find((s) => s.conceptId === c.id);
      const passedHere = g.status === "passed" && g.owed.includes(c.id);
      return { id: c.id, title: c.title, summary: c.summary, isNew: c.isNew, owed: g.owed.includes(c.id) && !passedHere, passedHere, required: (g.required ?? []).includes(c.id),
        known: (k?.known ?? false) && !passedHere, knownLevel: k?.level, passedAt: k?.passedAt, where: k?.where, refresher: k?.refresher ?? false, lapsed: k?.lapsed ?? false };
    }),
    course: { status: g.course.status, error: g.course.error,
      lessons: g.course.lessons.map((l) => ({ title: l.title, html: renderMarkdown(l.markdown.replace(/^\s*#{1,2} [^\n]*\n+/, "")) })) },
    deeptutor: g.dt?.link,
    scope: { paths: g.policy.paths ?? [], ignorePaths: g.policy.ignorePaths ?? [], files: g.files, skipped: g.skipped ?? [] },
    now: new Date().toISOString(),
    timeLimitMin: Math.round(timeLimitMs(g, o.timeLimitMs) / 6000) / 10,
    minChars: lv ? minExplanationChars(g.policy, lv) : 0,
    exam: {
      status: g.exam.status, activity: g.exam.activity, error: g.exam.error, practice: !!g.exam.practice,
      // Questions stay hidden until the author presses Begin, which starts the clock.
      open: current ? { n: current.n, source: current.source, startedAt: current.startedAt, deadline: current.deadline,
        count: current.questions.length, kinds: kinds(current.questions),
        topics: [...new Set(current.questions.map((q) => conceptById.get(q.conceptId)?.title ?? q.conceptId))],
        draft: current.startedAt ? current.draft ?? {} : {},
        questions: current.startedAt ? current.questions.map(({ id, conceptId, kind, prompt, choices }) =>
          ({ id, conceptId, conceptTitle: conceptById.get(conceptId)?.title ?? conceptId, kind, promptHtml: renderMarkdown(prompt), choices })) : [] } : null,
      history: g.exam.attempts.filter((a) => a.graded).map((a) => ({ n: a.n, score: a.score, passed: a.passed, source: a.source,
        startedAt: a.startedAt, submittedAt: a.submittedAt, autoSubmitted: !!a.autoSubmitted,
        remedialError: a.remedialError, shortConcepts: a.shortConcepts?.map((id) => conceptById.get(id)?.title ?? id), remedialHtml: a.remedial ? renderMarkdown(a.remedial.replace(/^\s*#{1,2} [^\n]*\n+/, "")) : undefined,
        results: a.graded!.map((r) => ({ promptHtml: renderMarkdown(r.question.prompt), conceptTitle: conceptById.get(r.question.conceptId)?.title ?? r.question.conceptId,
          kind: r.question.kind, answer: r.answer, score: r.score, feedback: r.feedback })) })),
    },
  };
}

export function createApp(o: AppOptions) {
  const log = o.log ?? ((m: string) => console.log(`[app] ${m}`));
  const checkName = o.checkName ?? CHECK_NAME;
  const store = new GateStore(join(o.home, "gates"));
  const registry = new ConceptRegistry(join(o.home, "registry.json"));
  const heavy = limiter(o.concurrency ?? 2);
  const seen = new Set<string>();
  const pending = new Set<Promise<unknown>>();
  const queues = new Map<string, Promise<unknown>>();
  const providers = new Map<string, Provider>();
  const prov = (g: Gate) => { let p = providers.get(g.id); if (!p) { p = o.providerFor(g, () => store.save(g)); providers.set(g.id, p); } return p; };
  const gh = (g: Pick<Gate, "installationId">) => o.github.forInstallation(g.installationId);
  const link = (g: Gate) => `${o.publicUrl.replace(/\/+$/, "")}/g/${g.id}`;

  /** Runs jobs for one PR strictly in order; tracks them so tests can wait for quiet. */
  function enqueue(key: string, job: () => Promise<void>) {
    const prev = queues.get(key) ?? Promise.resolve();
    const next = prev.then(job).catch((e) => log(`${key}: ${(e as Error).stack ?? e}`));
    queues.set(key, next);
    pending.add(next); void next.finally(() => pending.delete(next));
  }
  function background(job: () => Promise<void>) {
    const p = job().catch((e) => log(`background: ${(e as Error).stack ?? e}`));
    pending.add(p); void p.finally(() => pending.delete(p));
  }
  async function idle() { while (pending.size) await Promise.allSettled([...pending]); }

  // ---------- check run ----------
  function describePaths(p: Policy) {
    const inc = p.paths?.length ? p.paths.map((x) => `\`${x}\``).join(", ") : "any file";
    return p.ignorePaths?.length ? `${inc} except ${p.ignorePaths.map((x) => `\`${x}\``).join(", ")}` : inc;
  }
  function checkUpdate(g: Gate): Partial<CheckRunInput> {
    const owed = g.concepts.filter((c) => g.owed.includes(c.id));
    const row = (c: Concept) => {
      const k = g.known.find((s) => s.conceptId === c.id);
      const status = !(g.required ?? []).includes(c.id) ? `not required at ${g.level} (beyond its ${LEVEL_SPECS[assessedLevel(g)].maxConcepts} key concepts)`
        : g.status === "passed" && g.owed.includes(c.id) ? `passed in this PR (${g.passedLevel ?? g.level})`
        : g.owed.includes(c.id) ? (k?.lapsed ? "owed (lapsed in practice)" : "owed") : k?.known
        ? `known: ${k.level}, proven in ${k.where}${k.refresher ? " · refresher due" : ""}` : "passed in this PR";
      return `| ${c.title} (\`${c.id}\`) | ${status} |`;
    };
    const table = g.concepts.length ? `| Topic | Status |\n|---|---|\n${g.concepts.map(row).join("\n")}\n` : "";
    const warn = isLocal(o.publicUrl) ? `\n> ⚠️ This link only opens on the computer running continuous-intelligence.\n` : "";
    const level = `Level: ${g.level} (${g.levelReason}).`;
    // The title and first lines stay plain; the technical breakdown sits in a collapsed section.
    const scope = g.skipped?.length && hasPathFilter(g.policy)
      ? `\n\nOnly changes in ${describePaths(g.policy)} are examined (${g.skipped.slice(0, 5).map((f) => `\`${f}\``).join(", ")}${g.skipped.length > 5 ? ` and ${g.skipped.length - 5} more` : ""} skipped).` : "";
    const details = `\n<details><summary>Details</summary>\n\n${level}${g.status === "owed" ? ` Pass mark ${pct(LEVEL_SPECS[assessedLevel(g)].passMark)}.` : ""}${scope}\n\n${table}</details>\n`;
    const topics = (cs: Concept[]) => cs.map((c) => `- ${c.title}`).join("\n");
    const done = (conclusion: CheckRunInput["conclusion"], title: string, summary: string): Partial<CheckRunInput> =>
      ({ status: "completed", conclusion, details_url: link(g), output: { title: title.slice(0, 250), summary } ,
        actions: [{ label: "Re-evaluate", identifier: "reevaluate", description: "Check again what you already know" }] });
    switch (g.status) {
      case "analyzing": return { status: "in_progress", details_url: link(g), output: { title: "Reading your changes…", summary: "This takes about a minute." } };
      case "owed": return done("action_required", "Take a short exam to merge",
        `This pull request uses ${owed.length === 1 ? "an idea" : `${owed.length} ideas`} you haven't been tested on yet:\n\n${topics(owed)}\n\n**[Take the exam](${link(g)})**. A short lesson is there too if you want it first. Pass, and this check turns green.\n${warn}${details}`);
      case "passed": return done("success", "Exam passed. Ready to merge",
        `You showed you understand the ideas in this pull request. It's saved, so you won't be asked about them again.\n\n[See your results](${link(g)})\n${warn}${details}`);
      case "satisfied": return done("success", "Nothing new to learn. Ready to merge",
        `You've already passed exams on the ideas in this pull request, so there's nothing to do.${g.known.some((k) => k.refresher) ? " Some are due for an optional refresher." : ""}\n\n[Practice (optional)](${link(g)})\n${warn}${details}`);
      case "not_applicable": return done("neutral", g.reason ?? "No exam needed", `${g.reason ?? ""}`);
      case "error": return done("action_required", "Something went wrong. Click Re-evaluate to try again", `${g.error ?? ""}\n\n[Open the page](${link(g)})\n${warn}`);
      default: return {};
    }
  }
  async function pushCheck(g: Gate) {
    if (g.status === "superseded") return;
    const upd = checkUpdate(g);
    try {
      if (!g.checkRunId) { g.checkRunId = await gh(g).createCheckRun(g.repo, { name: checkName, head_sha: g.headSha, external_id: g.id, status: "in_progress", ...upd } as CheckRunInput); store.save(g); }
      else await gh(g).updateCheckRun(g.repo, g.checkRunId, upd);
    } catch (e) { log(`${g.repo}#${g.pr} check update failed: ${(e as Error).message}`); }
  }

  // ---------- analysis ----------
  function resolveLevel(labels: string[], policy: Policy): { level: Gate["level"]; reason: string; exempt: boolean } {
    const fromLabels = levelFromLabels(labels);
    const fallback = policy.defaultLevel && policy.defaultLevel !== "exempt" ? policy.defaultLevel : "medium";
    if (fromLabels === "exempt") {
      return policy.allowExempt ? { level: "exempt", reason: "label learning:exempt, allowed by the base branch policy", exempt: true }
        : { level: fallback, reason: `learning:exempt is not allowed by the base branch policy, so the default (${fallback}) applies`, exempt: false };
    }
    if (fromLabels) return { level: fromLabels, reason: `label learning:${fromLabels}`, exempt: false };
    return { level: fallback, reason: policy.defaultLevel ? "base branch policy default" : "default level", exempt: false };
  }

  async function analyze(g: Gate) {
    try {
      g.status = "analyzing"; g.error = undefined; store.save(g); await pushCheck(g);
      const client = gh(g);
      // Policy comes from the BASE branch, so a PR can't exempt itself.
      const policyText = await client.content(g.repo, POLICY_FILE, g.baseSha);
      g.policy = policyText ? parsePolicy(policyText) : { ...DEFAULT_POLICY, minExplanationChars: {} };
      const lv = resolveLevel(g.labels, g.policy);
      g.level = lv.level; g.levelReason = lv.reason;
      if (lv.exempt) return finish(g, "not_applicable", "No exam needed: this pull request is marked learning:exempt.", "exempt");
      // Re-fetched on every analysis: the base policy's paths may have changed since.
      const scoped = filterDiff(await client.diff(g.repo, g.pr), g.policy);
      if (scoped.diff !== g.diff) { g.diff = scoped.diff; g.concepts = []; }
      g.files = scoped.files; g.skipped = scoped.skipped;
      if (!g.files.length) {
        const names = scoped.skipped.slice(0, 5).join(", ") + (scoped.skipped.length > 5 ? ` and ${scoped.skipped.length - 5} more` : "");
        const settingsOnly = scoped.skipped.length > 0 && scoped.skipped.every((f) => f.startsWith(`${STATE_DIR}/`));
        return finish(g, "not_applicable", settingsOnly ? "No exam needed: this pull request only changes continuous-intelligence's settings."
          : `No exam needed: this pull request only changes files outside the examined paths (${names || "no files"}).`, "paths");
      }
      if (!g.concepts.length) g.concepts = await extractCached(g);
      if (!g.concepts.length) throw new Error("no concepts were extracted from the diff");
      await reckon(g);
    } catch (e) {
      g.status = "error"; g.error = (e as Error).message; store.save(g); log(`${g.repo}#${g.pr} error: ${g.error}`);
      await pushCheck(g);
    }
  }

  /** Identical diffs map to identical concepts (same code, same ideas), so extraction is cached by diff hash. */
  async function extractCached(g: Gate) {
    const file = join(o.home, "extractions", `${createHash("sha256").update(g.diff).digest("hex")}.json`);
    if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as Gate["concepts"];
    const concepts = await heavy(() => o.extractor.extract(g.diff, g.files, registry, `${g.repo}#${g.pr}`));
    mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(concepts, null, 2));
    return concepts;
  }

  /** Looks up what the author already knows and decides owed vs satisfied. Cheap: no LLM calls. */
  async function reckon(g: Gate) {
    const level = assessedLevel(g);
    const status = await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level);
    g.known = [...status.values()];
    if (g.status === "passed" && rank(g.level) <= rank(g.passedLevel ?? "light")) {
      store.save(g); return pushCheck(g);
    }
    // The level's key concepts depend only on the code (top N by importance), so the same diff always
    // demands the same things. Of those, the ones not yet proven are owed.
    g.required = g.concepts.slice(0, LEVEL_SPECS[level].maxConcepts).map((c) => c.id);
    g.owed = g.required.filter((id) => !status.get(id)?.known);
    const open = g.exam.attempts.at(-1);
    if (open && !open.graded && !g.exam.practice && open.questions.some((q) => !g.owed.includes(q.conceptId))) {
      g.exam.attempts.pop(); g.exam.status = "none"; // the open exam covered concepts that are no longer owed
    }
    await finish(g, g.owed.length ? "owed" : "satisfied");
  }

  function finish(g: Gate, status: Gate["status"], reason?: string, by?: Gate["notApplicableBy"]) {
    g.status = status; g.reason = reason; g.notApplicableBy = status === "not_applicable" ? by : undefined; store.save(g);
    log(`${g.repo}#${g.pr} @${g.headSha.slice(0, 7)} → ${status}${g.owed.length ? ` (owed: ${g.owed.join(", ")})` : ""}`);
    return pushCheck(g);
  }

  // ---------- webhook ----------
  async function syncPull(installationId: number, repo: string, n: number, opts: { reanalyze?: boolean } = {}) {
    const client = o.github.forInstallation(installationId);
    const pull = await client.pull(repo, n);
    if (pull.state !== "open") return;
    for (const old of store.forPr(repo, n)) {
      if (old.headSha !== pull.headSha && old.status !== "superseded") { old.status = "superseded"; old.reason = `superseded by ${pull.headSha.slice(0, 7)}`; store.save(old); }
    }
    let g = store.find(repo, n, pull.headSha);
    const now = new Date().toISOString();
    if (!g) {
      g = { id: GateStore.newId(), repo, installationId, pr: n, title: pull.title, author: pull.author, headSha: pull.headSha, headRef: pull.headRef,
        baseSha: pull.baseSha, labels: pull.labels, level: "medium", levelReason: "", policy: { ...DEFAULT_POLICY, minExplanationChars: {} }, diff: "", files: [],
        status: "analyzing", concepts: [], known: [], required: [], owed: [], course: { status: "none", lessons: [] }, exam: { status: "none", attempts: [] }, createdAt: now, updatedAt: now };
      store.save(g);
      if (pull.authorType === "Bot") return finish(g, "not_applicable", `No exam needed: ${pull.author} is a bot.`, "bot");
      if (o.owner && pull.author.toLowerCase() !== o.owner.toLowerCase()) {
        return finish(g, "not_applicable", `No exam needed: only @${o.owner}'s pull requests are examined, and this one is by @${pull.author}.`, "owner");
      }
      return analyze(g);
    }
    g.title = pull.title; g.labels = pull.labels; g.baseSha = pull.baseSha;
    // Labels and the base policy can change, so exempt and out-of-scope gates are looked at again.
    if (g.status === "not_applicable" && (g.notApplicableBy === "exempt" || g.notApplicableBy === "paths" || /learning:exempt/.test(g.reason ?? ""))) return analyze(g);
    if (opts.reanalyze || g.status === "error" || g.status === "analyzing") return analyze(g);
    if (g.status === "not_applicable") return;
    const before = g.level;
    const lv = resolveLevel(g.labels, g.policy);
    g.level = lv.level; g.levelReason = lv.reason;
    if (lv.exempt) return finish(g, "not_applicable", "No exam needed: this pull request is marked learning:exempt.", "exempt");
    if (before !== g.level && g.exam.attempts.at(-1) && !g.exam.attempts.at(-1)!.graded) { g.exam.attempts.pop(); g.exam.status = "none"; }
    await reckon(g);
  }

  function onWebhook(event: string, p: any) {
    const repo: string | undefined = p.repository?.full_name;
    const inst: number | undefined = p.installation?.id;
    if (!repo || !inst) return;
    if (event === "pull_request" && PR_ACTIONS.has(p.action)) {
      enqueue(`${repo}#${p.number}`, () => syncPull(inst, repo, p.number));
    } else if (event === "check_run" && String(p.check_run?.app?.id) === String(o.appId) && (p.action === "rerequested" || (p.action === "requested_action" && p.requested_action?.identifier === "reevaluate"))) {
      const g = store.get(p.check_run.external_id) ?? store.all().find((x) => x.checkRunId === p.check_run.id);
      if (g) enqueue(`${g.repo}#${g.pr}`, () => syncPull(inst, repo, g.pr, { reanalyze: g.status === "error" }));
    }
  }

  // ---------- course ----------
  function startCourse(g: Gate) {
    if (g.course.status === "generating" || g.course.status === "ready") return;
    g.course = { status: "generating", lessons: [] }; store.save(g);
    background(async () => {
      try {
        const focus = g.owed.length ? g.concepts.filter((c) => g.owed.includes(c.id)) : g.concepts;
        g.course.lessons = await heavy(() => prov(g).generateCoursework(focus, assessedLevel(g), { diff: g.diff, files: g.files }));
        g.course.status = "ready";
      } catch (e) { g.course.status = "error"; g.course.error = (e as Error).message; }
      store.save(g);
    });
  }

  // ---------- exam ----------
  function examConcepts(g: Gate): Concept[] {
    if (!g.exam.practice) return g.concepts.filter((c) => g.owed.includes(c.id));
    const req = g.concepts.filter((c) => (g.required ?? []).includes(c.id));
    const refresh = req.filter((c) => g.known.find((k) => k.conceptId === c.id)?.refresher);
    return refresh.length ? refresh : req;
  }

  async function makeAttempt(g: Gate) {
    const exclude = g.exam.attempts.flatMap((a) => a.questions.map((q) => q.prompt));
    g.exam.status = "generating"; g.exam.activity = "Writing your exam from the diff"; g.exam.error = undefined; store.save(g);
    const exam = await heavy(() => o.exams.generate(examConcepts(g), assessedLevel(g), { diff: g.diff, files: g.files }, exclude));
    g.exam.attempts.push({ n: g.exam.attempts.length + 1, questions: exam.questions, source: exam.source, note: exam.note });
    g.exam.status = "ready"; g.exam.activity = undefined; store.save(g);
  }

  function startExam(g: Gate): string | undefined {
    if (!["owed", "satisfied", "passed"].includes(g.status)) return `this check is ${g.status}`;
    if (g.exam.status === "generating" || g.exam.status === "grading") return undefined;
    const open = g.exam.attempts.at(-1);
    if (open && !open.graded) return undefined;
    g.exam.practice = g.status !== "owed";
    background(async () => {
      try {
        // Recovering from an error after a failed attempt: retry its lesson on what was missed first.
        const last = g.exam.attempts.at(-1);
        if (last?.graded && !last.passed && !last.remedial) {
          g.exam.status = "generating"; g.exam.activity = "Writing a lesson on what you missed"; store.save(g);
          const misses = last.graded.filter((r) => r.score < 0.7);
          try { last.remedial = await heavy(() => prov(g).generateCourse(examConcepts(g), misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })), { diff: g.diff, files: g.files })); delete last.remedialError; }
          catch (e) { last.remedialError = (e as Error).message; }
          store.save(g);
        }
        await makeAttempt(g);
      } catch (e) { g.exam.status = "error"; g.exam.error = (e as Error).message; g.exam.activity = undefined; store.save(g); }
    });
    return undefined;
  }

  async function grade(g: Gate, answers: Record<string, unknown>) {
    const attempt = g.exam.attempts.at(-1)!;
    const level = assessedLevel(g);
    const ctx = { repo: g.repo, pr: g.pr, headSha: g.headSha };
    try {
      g.exam.activity = "Grading your answers"; store.save(g);
      const graded = await heavy(() => gradeAll(prov(g), attempt.questions, answers));
      const covered = examConcepts(g);
      const out = scoreAttempt(level, g.policy, covered, graded);
      Object.assign(attempt, { graded, score: out.score, passed: out.passed, shortConcepts: out.shortConcepts });
      store.save(g);
      await o.ledger.recordAnswers(g.author, ctx, attempt.n, graded, level).catch((e) => log(`could not record answers: ${(e as Error).message}`));
      if (out.passed) {
        // The pass must reach the ledger: it is what makes later PRs skip these concepts.
        await o.ledger.recordPass(g.author, ctx, covered, level, out.score);
        g.exam.status = "ready"; g.exam.activity = undefined;
        if (!g.exam.practice) { g.passedLevel = level; g.known = [...(await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level)).values()]; await finish(g, "passed"); }
        else { g.known = [...(await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level)).values()]; store.save(g); }
        return;
      }
      g.exam.activity = "Writing a lesson on what you missed"; store.save(g);
      // The lesson on what was missed is helpful but optional: never let it block the retake.
      try { attempt.remedial = await heavy(() => prov(g).generateCourse(covered, out.misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })), { diff: g.diff, files: g.files })); }
      catch (e) { attempt.remedialError = (e as Error).message; log(`${g.repo}#${g.pr} remedial lesson failed: ${attempt.remedialError}`); }
      store.save(g);
      g.exam.activity = "Preparing fresh questions for your retake";
      await makeAttempt(g);
    } catch (e) {
      g.exam.status = "error"; g.exam.error = (e as Error).message; g.exam.activity = undefined; store.save(g);
      log(`${g.repo}#${g.pr} exam error: ${g.exam.error}`);
    }
  }

  // ---------- timing ----------
  const timers = new Map<string, NodeJS.Timeout>();
  /** Grades the open attempt when its deadline passes, using the answers saved so far. */
  function armDeadline(g: Gate) {
    const a = g.exam.attempts.at(-1);
    if (!a?.deadline || a.graded) return;
    clearTimeout(timers.get(g.id));
    const ms = Math.max(0, Date.parse(a.deadline) - Date.now());
    const t = setTimeout(() => {
      timers.delete(g.id);
      const cur = g.exam.attempts.at(-1);
      if (cur !== a || a.graded || g.exam.status !== "ready" || g.status === "superseded") return;
      a.autoSubmitted = true; a.submittedAt = new Date().toISOString();
      g.exam.status = "grading"; store.save(g);
      log(`${g.repo}#${g.pr} attempt ${a.n}: time ran out, grading saved answers`);
      background(() => grade(g, a.draft ?? {}));
    }, ms);
    t.unref?.();
    timers.set(g.id, t);
  }
  function begin(g: Gate, n: number | undefined): string | undefined {
    const a = g.exam.attempts.at(-1);
    if (g.exam.status !== "ready" || !a || a.graded) return `exam is ${g.exam.status}`;
    if (n !== a.n) return `attempt ${n} is not the open attempt (${a.n})`;
    if (!a.startedAt) {
      const now = Date.now();
      a.startedAt = new Date(now).toISOString();
      a.deadline = new Date(now + timeLimitMs(g, o.timeLimitMs)).toISOString();
      store.save(g); armDeadline(g);
    }
    return undefined;
  }
  const GRACE_MS = 15_000;
  const pastDeadline = (a: Gate["exam"]["attempts"][number]) => !!a.deadline && Date.now() > Date.parse(a.deadline) + GRACE_MS;

  // ---------- restart recovery ----------
  for (const g of store.all()) {
    if (g.course.status === "generating") { g.course.status = "none"; store.save(g); }
    if (g.exam.status === "generating") { g.exam.status = "none"; g.exam.activity = undefined; store.save(g); }
    if (g.exam.status === "grading") { const a = g.exam.attempts.at(-1); if (a) { delete a.graded; } g.exam.status = "ready"; g.exam.activity = undefined; store.save(g); }
    if (g.status === "analyzing") enqueue(`${g.repo}#${g.pr}`, () => analyze(g));
    if (g.exam.status === "ready") armDeadline(g);
  }

  // ---------- HTTP ----------
  const webDir = o.webDir ?? join(dirname(fileURLToPath(import.meta.url)), "web");
  const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
  function serveWeb(res: ServerResponse, rel: string) {
    const file = normalize(join(webDir, rel));
    if (!file.startsWith(webDir)) return json(res, 404, { error: "not found" });
    if (!existsSync(file)) return rel === "index.html" ? send(res, 200, renderMissingWeb(), "text/html") : json(res, 404, { error: "not found" });
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      "cache-control": rel === "index.html" ? "no-store" : "public, max-age=31536000, immutable" });
    res.end(readFileSync(file));
  }
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://app");
    const path = url.pathname;
    if (path === "/favicon.ico") { res.writeHead(204); return res.end(); }
    if (req.method === "GET" && path === "/healthz") return json(res, 200, { ok: true, ledger: o.ledger.name, exams: o.exams.name, extractor: o.extractor.name });
    if (req.method === "GET" && path === "/") return send(res, 200, renderHome(), "text/html");
    if (req.method === "GET" && path.startsWith("/assets/")) return serveWeb(res, path.slice(1));

    if (req.method === "POST" && path === "/webhook") {
      const body = await readBody(req);
      if (!verifyWebhook(o.webhookSecret, body, req.headers["x-hub-signature-256"] as string | undefined)) return json(res, 401, { error: "bad signature" });
      const delivery = String(req.headers["x-github-delivery"] ?? "");
      if (delivery && seen.has(delivery)) return json(res, 200, { duplicate: true });
      if (delivery) seen.add(delivery);
      let payload: unknown;
      try { payload = JSON.parse(body); } catch { return json(res, 400, { error: "invalid JSON" }); }
      onWebhook(String(req.headers["x-github-event"] ?? ""), payload);
      return json(res, 202, { accepted: true }); // GitHub wants an answer within 10s; the work is queued.
    }

    const m = /^\/(api\/)?g\/([0-9a-f]{24})(?:\/(course|exam|submit|begin|answers))?$/.exec(path);
    if (m) {
      const g = store.get(m[2]);
      if (!g) return m[1] ? json(res, 404, { error: "unknown check" }) : send(res, 404, renderHome("Unknown or expired link."), "text/html");
      if (req.method === "GET" && !m[1] && !m[3]) return serveWeb(res, "index.html");
      if (req.method === "GET" && m[1] && !m[3]) {
        return json(res, 200, publicView(g, { publicUrl: o.publicUrl, timeLimitMs: o.timeLimitMs, learnerLink: await o.ledger.link?.(g.author).catch(() => undefined) }));
      }
      if (req.method === "POST" && m[1] && (m[3] === "begin" || m[3] === "answers")) {
        let body: { attempt?: number; answers?: Record<string, unknown> };
        try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: "invalid JSON" }); }
        if (m[3] === "begin") { const err = begin(g, body.attempt); return err ? json(res, 409, { error: err }) : json(res, 200, { startedAt: g.exam.attempts.at(-1)!.startedAt, deadline: g.exam.attempts.at(-1)!.deadline }); }
        const a = g.exam.attempts.at(-1);
        if (g.exam.status !== "ready" || !a || a.graded || body.attempt !== a.n || !a.startedAt) return json(res, 409, { error: "no exam in progress" });
        if (pastDeadline(a)) return json(res, 409, { error: "time is up" });
        a.draft = body.answers ?? {}; store.save(g);
        return json(res, 200, { saved: true });
      }
      if (req.method === "POST" && m[1] && m[3] === "course") { startCourse(g); return json(res, 202, { status: g.course.status }); }
      if (req.method === "POST" && m[1] && m[3] === "exam") {
        const err = startExam(g);
        return err ? json(res, 409, { error: err }) : json(res, 202, { status: g.exam.status });
      }
      if (req.method === "POST" && m[1] && m[3] === "submit") {
        let body: { attempt?: number; answers?: Record<string, unknown> };
        try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: "invalid JSON" }); }
        const open = g.exam.attempts.at(-1);
        if (g.status === "superseded") return json(res, 409, { error: "a newer commit was pushed; open the latest check" });
        if (g.exam.status !== "ready" || !open || open.graded) return json(res, 409, { error: `exam is ${g.exam.status}` });
        if (body.attempt !== open.n) return json(res, 409, { error: `attempt ${body.attempt} is not the open attempt (${open.n})` });
        if (!open.startedAt) return json(res, 409, { error: "press Begin before submitting" });
        if (pastDeadline(open)) return json(res, 409, { error: "time is up: your saved answers are being graded" });
        clearTimeout(timers.get(g.id)); timers.delete(g.id);
        open.submittedAt = new Date().toISOString(); open.draft = body.answers ?? open.draft;
        g.exam.status = "grading"; store.save(g);
        background(() => grade(g, body.answers ?? {}));
        return json(res, 202, { status: "grading" });
      }
    }
    return json(res, 404, { error: "not found" });
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => { log(`request error: ${(e as Error).message}`); if (!res.headersSent) json(res, 500, { error: "internal error" }); });
  });
  return { server, store, registry, idle };
}

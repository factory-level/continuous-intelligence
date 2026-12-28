/**
 * The continuous-intelligence GitHub App server.
 *
 * GitHub ─webhook─► /webhook ─► gate per (repo, PR, head commit) ─► one required check run
 *   check Details link ─► /g/<id>: Course (DeepTutor lesson) and Exam (DeepTutor mimic exam)
 *   pass ─► ledger.recordPass (DeepTutor learner workspace) ─► check run success ─► PR mergeable
 *
 * Weekly mode (the default, policy `gate: weekly`): the check never waits on an exam. Owed concepts become
 * learning debt on the PR's learning project (src/app/debt.ts), paid off in one weekly review at /review/<project>.
 * Only an overdue review (or debt over the cap) turns the check to action_required, and only in that project.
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
import { WEEKLY_DEFAULTS, type Cadence, DEFAULT_POLICY, POLICY_FILE, STATE_DIR, cadenceDiff, cadenceOf, filterDiff, gateMode, hasPathFilter, parsePolicy, projectOf, type Policy } from "../core/policy.js";
import type { Concept, Provider, Question } from "../providers/types.js";
import { renderMarkdown } from "../tutor/ui.js";
import { DebtStore, accrue, alwaysAllowed, localDate, freezeBalance, instants, openItems, paidConcepts, selectSession, shortDate, standing, freezeWouldNotHelp, useFreeze, type DebtFile, type DebtItem } from "./debt.js";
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
  /** Concepts left out of re-checks for the monthly memory check (src/app/retention.ts). */
  heldOut?: (learner: string, concept: string, passedAt?: string) => boolean;
  /** Built web app (index.html + assets). Defaults to dist/web next to the running bundle. */
  webDir?: string;
  /** The clock for learning-debt dates (tests move it). Exam deadlines use the real clock. */
  now?: () => number;
  /** How often to re-check projects whose weekly review fell overdue (ms); 0 turns the timer off. Default 15 minutes. */
  sweepMs?: number;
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

/**
 * A tiny semaphore so a burst of webhooks can't fan out unbounded subscription calls.
 * Low-priority jobs (questions generated ahead of a weekly review) wait until no normal job is queued.
 */
function limiter(n: number) {
  let active = 0; const high: Array<() => void> = [], low: Array<() => void> = [];
  return async <T>(fn: () => Promise<T>, priority: "normal" | "low" = "normal"): Promise<T> => {
    if (active >= n) await new Promise<void>((r) => (priority === "low" ? low : high).push(r));
    active++;
    try { return await fn(); } finally { active--; (high.shift() ?? low.shift())?.(); }
  };
}

/** What the browser sees: never answer keys or rubrics. */
export const timeLimitMs = (g: Gate, override?: number) => {
  if (override !== undefined) return override;
  if (g.level === "exempt") return 0;
  const spec = LEVEL_SPECS[assessedLevel(g)];
  // A weekly review covers more concepts than one PR: the level's time per maxConcepts, scaled up.
  const scale = g.review ? Math.max(1, Math.ceil(g.owed.length / spec.maxConcepts)) : 1;
  return spec.timeLimitMin * 60_000 * scale;
};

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
    concepts: (g.review ? g.concepts.filter((c) => g.owed.includes(c.id)) : g.concepts).map((c) => {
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
  /** Weekly review records: Gates with `review` set, kept apart so PR lookups never see them. */
  const reviews = new GateStore(join(o.home, "reviews"));
  const debts = new DebtStore(join(o.home, "debt"));
  const save = (g: Gate) => (g.review ? reviews : store).save(g);
  const clock = () => (o.now ?? Date.now)();
  const registry = new ConceptRegistry(join(o.home, "registry.json"));
  const heavy = limiter(o.concurrency ?? 2);
  const seen = new Set<string>();
  const pending = new Set<Promise<unknown>>();
  const queues = new Map<string, Promise<unknown>>();
  const providers = new Map<string, Provider>();
  const prov = (g: Gate) => { let p = providers.get(g.id); if (!p) { p = o.providerFor(g, () => save(g)); providers.set(g.id, p); } return p; };
  const gh = (g: Pick<Gate, "installationId">) => o.github.forInstallation(g.installationId);
  const base = () => o.publicUrl.replace(/\/+$/, "");
  const reviewLink = (project: string, learner: string) =>
    `${base()}/review/${encodeURIComponent(project)}${o.owner && o.owner.toLowerCase() === learner.toLowerCase() ? "" : `?learner=${encodeURIComponent(learner)}`}`;
  /** Weekly gates link to the project's review; per-PR gates to their own exam page. */
  const link = (g: Gate) => g.debt ? reviewLink(g.debt.project, g.author) : `${base()}/g/${g.id}`;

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
        : g.owed.includes(c.id) ? (g.debt ? "in the weekly review" : k?.lapsed ? "owed (lapsed in practice)" : "owed") : k?.known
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
    // Policy problems never stop the check: each setting fell back to its default, and the summary says which.
    const policyWarnings = g.policy.warnings?.length ? `\n\n> ⚠️ \`${POLICY_FILE}\` on the base branch has problems; these use their defaults:\n${g.policy.warnings.map((w) => `> - ${w}`).join("\n")}\n` : "";
    const done = (conclusion: CheckRunInput["conclusion"], title: string, summary: string): Partial<CheckRunInput> =>
      ({ status: "completed", conclusion, details_url: link(g), output: { title: title.slice(0, 250), summary: summary + policyWarnings } ,
        actions: [{ label: "Re-evaluate", identifier: "reevaluate", description: "Check again what you already know" }] });
    if (g.debt && ["deferred", "blocked", "satisfied", "error"].includes(g.status)) return weeklyCheck(g, done, warn, details);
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
  /** The weekly-mode check: success with the debt it added, or action_required while the project's review is overdue. */
  function weeklyCheck(g: Gate, done: (c: CheckRunInput["conclusion"], t: string, s: string) => Partial<CheckRunInput>, warn: string, details: string) {
    const d = g.debt!;
    const f = debts.find(d.project, g.author);
    // The settings of the repo whose PR this is, even when another repo in the project says otherwise.
    const c = cadenceOf(g.policy);
    const now = clock();
    const s = f ? standing(f, c, now) : undefined;
    const reviewUrl = reviewLink(d.project, g.author);
    const n = (k: number) => `${k} concept${k === 1 ? "" : "s"}`;
    const day = (t: number) => shortDate(localDate(t, c.timezone));
    const lastDay = (iso: string) => day(Date.parse(iso) - 1);
    const debtLine = !s?.open ? "" : `Open debt ${s.open}/${s.maxDebt}; ${s.dueSoon} due ${shortDate(s.nextDue!)}.`;
    const warning = s?.warn && !s.blocked && s.blocksAt ? `\n\n> ⏰ ${debtLine.replace(/\.$/, "")}: blocks after ${lastDay(s.blocksAt)} if unpaid. [Take the review](${reviewUrl}).` : "";
    // Weekly mode never blocks a PR because its own analysis failed: no debt is recorded for this push, and the next
    // push or Re-evaluate tries again. Only a project that is already blocked still blocks it, as it would any PR.
    const failed = g.status === "error";
    const errorNote = failed ? `\n\n> ⚠️ This pull request couldn't be analysed, so no learning debt was recorded for this push. Push again or click **Re-evaluate** to retry.\n>\n> \`${(g.error ?? "unknown error").replace(/`/g, "'").slice(0, 500)}\`` : "";
    const blocked = g.status === "blocked" || (failed && !!f && !d.allowedBy
      && standing({ ...f, items: f.items.filter((i) => !(i.repo === g.repo && i.pr === g.pr) || instants(i.dueDate, c).blockAt <= now) }, c, now).blocked);
    if (blocked && s) {
      const why = s.overdue
        ? `Weekly review overdue for **${d.project}**: ${n(s.overdue)}, oldest from ${day(Date.parse(s.oldest!))}.`
        : `Learning debt for **${d.project}** is over its cap: ${s.open} of at most ${s.maxDebt} concepts open, oldest from ${day(Date.parse(s.oldest!))}.`;
      return done("action_required", "Weekly review overdue. Take the review to merge",
        `${why} **[Take the review](${reviewUrl})** to unblock; this check turns green by itself once ${s.overdue ? "nothing is overdue" : `open debt is ${s.maxDebt} or fewer`}.\n\nPull requests labelled ${c.allowedLabels.map((l) => `\`${l}\``).join(" or ")}, reverts and docs-only changes still merge.${settingsNote(g)}${errorNote}\n${warn}${failed ? "" : details}`);
    }
    if (failed) return done("success", "Analysis failed. Ready to merge",
      `No learning debt was recorded for this push: the analysis failed.${errorNote}${s?.open ? `\n\nOpen debt for **${d.project}**: ${s.open}.` : ""}${warning}\n\n[Open the weekly review](${reviewUrl})\n${warn}`);
    const added = f ? d.added.filter((id) => f.items.some((i) => i.status === "open" && i.concept === id)).length : d.added.length; // paid-off ones no longer count
    const owedHere = g.concepts.filter((x) => g.owed.includes(x.id));
    const due = f && added ? f.items.find((i) => i.status === "open" && d.added.includes(i.concept))?.dueDate : undefined;
    const head = added ? `${n(added)} added to this week's review for **${d.project}**${due ? ` (due ${shortDate(due)})` : ""}. Open debt: ${s?.open ?? added}.`
      : owedHere.length ? `${owedHere.length === 1 ? "This concept is" : "These concepts are"} already in your weekly review for **${d.project}**. Open debt: ${s?.open ?? 0}.`
      : `${g.concepts.length ? "You've already passed exams on the ideas in this pull request." : "This pull request doesn't use any ideas to learn."}${s?.open ? ` Open debt for **${d.project}**: ${s.open}.` : ""}`;
    const allowed = d.allowedBy ? `\n\nThe weekly review for **${d.project}** is overdue, but this pull request merges anyway because ${d.allowedBy}. Its concepts still count as debt.` : "";
    const topics = owedHere.length ? `\n\n${owedHere.map((x) => `- ${x.title}`).join("\n")}` : "";
    const changed = settingsNote(g);
    return done("success", added ? "Added to your weekly review. Ready to merge" : owedHere.length ? "Already in your weekly review. Ready to merge" : "Nothing new to learn. Ready to merge",
      `${head}${topics}${allowed}${warning}${changed}\n\n[Open the weekly review](${reviewUrl})\n${warn}${details}`);
  }
  function settingsNote(g: Gate) {
    const ch = g.debt?.settingsChanged;
    return ch ? `\n\n> ℹ️ This repo's weekly settings differ from those last seen for **${g.debt!.project}**${ch.from && ch.from !== g.repo ? ` (from ${ch.from})` : ""}: ${ch.changes.join("; ")}. This pull request uses this repo's.` : "";
  }

  async function pushCheck(g: Gate) {
    if (g.status === "superseded" || g.review) return;
    const upd = checkUpdate(g);
    try {
      if (!g.checkRunId) { g.checkRunId = await gh(g).createCheckRun(g.repo, { name: checkName, head_sha: g.headSha, external_id: g.id, status: "in_progress", ...upd } as CheckRunInput); save(g); }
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
      g.status = "analyzing"; g.error = undefined; save(g); await pushCheck(g);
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
      // Weekly mode: a change with no concepts (a typo, docs) simply has nothing to learn; the project's block still applies.
      if (!g.concepts.length && gateMode(g.policy) !== "weekly") throw new Error("no concepts were extracted from the diff");
      await reckon(g);
    } catch (e) {
      g.status = "error"; g.error = (e as Error).message;
      // Weekly mode: the check doesn't block on this (see weeklyCheck), but it still follows the project's block state.
      if (gateMode(g.policy) === "weekly") {
        const project = projectOf(g.policy, g.repo);
        g.project = project;
        g.debt = { project, added: g.debt?.project === project ? g.debt.added : [],
          allowedBy: alwaysAllowed({ labels: g.labels, title: g.title, files: [...g.files, ...(g.skipped ?? [])] }, cadenceOf(g.policy)) };
      } else { g.project = undefined; g.debt = undefined; }
      save(g); log(`${g.repo}#${g.pr} error: ${g.error}`);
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
    const weekly = gateMode(g.policy) === "weekly";
    if (!weekly) { g.project = undefined; g.debt = undefined; }
    if (!weekly && g.status === "passed" && rank(g.level) <= rank(g.passedLevel ?? "light")) {
      save(g); return pushCheck(g);
    }
    // The level's key concepts depend only on the code (top N by importance), so the same diff always
    // demands the same things. Of those, the ones not yet proven are owed.
    g.required = g.concepts.slice(0, LEVEL_SPECS[level].maxConcepts).map((c) => c.id);
    g.owed = g.required.filter((id) => !status.get(id)?.known);
    if (weekly) return reckonWeekly(g);
    const open = g.exam.attempts.at(-1);
    if (open && !open.graded && !g.exam.practice && open.questions.some((q) => !g.owed.includes(q.conceptId))) {
      g.exam.attempts.pop(); g.exam.status = "none"; // the open exam covered concepts that are no longer owed
    }
    await finish(g, g.owed.length ? "owed" : "satisfied");
  }

  /**
   * Weekly mode: owed concepts become debt items on the learning project (one open item per concept), and the
   * check is green unless the project's review is overdue. A PR is never blocked by the debt it adds itself.
   */
  const following = new Set<string>();
  async function reckonWeekly(g: Gate) {
    const project = projectOf(g.policy, g.repo);
    const c = cadenceOf(g.policy);
    const now = clock();
    const f = debts.load(project, g.author, now);
    const changes = f.cadence ? cadenceDiff({ ...WEEKLY_DEFAULTS, ...f.cadence }, c) : [];
    const from = f.cadenceFrom;
    // A re-check started by resync only follows the project's state. If it could also change that state, two repos
    // whose settings disagree about blocking would re-check each other forever.
    const follows = following.has(`${g.repo}#${g.pr}`);
    if (!follows) { f.cadence = c; f.cadenceFrom = g.repo; }
    const level = assessedLevel(g);
    const added = accrue(f, g.concepts.filter((x) => g.owed.includes(x.id)).map((x) => ({ concept: x.id, title: x.title, summary: x.summary,
      repo: g.repo, pr: g.pr, headSha: g.headSha, level, accruedAt: new Date(now).toISOString() })), c);
    // This PR's own items never count toward the cap for this PR; they block later PRs once they go stale.
    const own = (i: DebtItem) => i.repo === g.repo && i.pr === g.pr;
    const s = standing({ ...f, items: f.items.filter((i) => !own(i) || instants(i.dueDate, c).blockAt <= now) }, c, now);
    const flipped = standing(f, c, now).blocked !== !!f.blocked;
    debts.save(f);
    const files = [...g.files, ...(g.skipped ?? [])];
    g.project = project;
    g.debt = { project, added: [...new Set([...(g.debt?.project === project ? g.debt.added : []), ...added.map((i) => i.concept)])],
      allowedBy: s.blocked ? alwaysAllowed({ labels: g.labels, title: g.title, files }, c) : undefined,
      settingsChanged: changes.length ? { from, changes } : g.debt?.settingsChanged };
    if (added.length) background(() => pregenerate(f, added, g, c));
    await finish(g, s.blocked && !g.debt.allowedBy ? "blocked" : g.owed.length ? "deferred" : "satisfied");
    // The project just became blocked (or unblocked): its other open PRs follow.
    if (flipped && !follows) await resync(project, g.author);
  }

  /**
   * Writes each new debt item's questions ahead of the review, at low priority, so the weekly session can be put
   * together without waiting minutes on DeepTutor. Runs after the PR's check is pushed and never touches it.
   */
  async function pregenerate(f: DebtFile, items: DebtItem[], g: Gate, c: Cadence) {
    for (const item of items) {
      const concept = g.concepts.find((x) => x.id === item.concept) ?? { id: item.concept, title: item.title, summary: item.summary, files: [] };
      // At least questionsPerConcept, and always one exam's worth at the item's level. Three rounds at most.
      const spec = LEVEL_SPECS[item.level];
      const want = Math.max(c.questionsPerConcept, spec.mcq + spec.explain + spec.debug);
      for (let round = 0; round < 3 && item.status === "open" && (item.questions?.length ?? 0) < want; round++) {
        try {
          const have = item.questions ?? [];
          let started = 0;
          const exam = await heavy(() => { started = Date.now(); return o.exams.generate([concept], item.level, { diff: g.diff, files: g.files }, have.map((q) => q.prompt)); }, "low");
          const ms = Date.now() - started; // time generating, not time queued
          item.questionsMs = (item.questionsMs ?? 0) + ms;
          log(`${f.project}: wrote ${exam.questions.length} questions ahead for ${item.concept} in ${(ms / 1000).toFixed(1)}s (${exam.source})`);
          const prompts = new Set(have.map((q) => q.prompt)), ids = new Set(have.map((q) => q.id));
          const fresh = exam.questions.filter((q) => !prompts.has(q.prompt)).map((q) => (ids.has(q.id) ? { ...q, id: `${q.id}-${round + 1}` } : q));
          if (!fresh.length) break; // the generator has nothing new to offer
          item.questions = [...have, ...fresh]; item.questionsLevel = item.level; item.questionsSource = exam.source; delete item.questionsError;
        } catch (e) { item.questionsError = (e as Error).message; log(`${f.project}: could not pre-generate questions for ${item.concept}: ${item.questionsError}`); break; }
        debts.save(f);
      }
    }
  }

  function finish(g: Gate, status: Gate["status"], reason?: string, by?: Gate["notApplicableBy"]) {
    g.status = status; g.reason = reason; g.notApplicableBy = status === "not_applicable" ? by : undefined; save(g);
    log(`${g.repo}#${g.pr} @${g.headSha.slice(0, 7)} → ${status}${g.owed.length ? ` (owed: ${g.owed.join(", ")})` : ""}`);
    return pushCheck(g);
  }

  // ---------- webhook ----------
  async function syncPull(installationId: number, repo: string, n: number, opts: { reanalyze?: boolean } = {}) {
    const client = o.github.forInstallation(installationId);
    const pull = await client.pull(repo, n);
    // Closed and merged PRs are remembered, so re-checking a project after its review doesn't fetch them again.
    for (const x of store.forPr(repo, n)) if (!!x.prClosed !== (pull.state !== "open")) { x.prClosed = pull.state !== "open" || undefined; save(x); }
    if (pull.state !== "open") return;
    for (const old of store.forPr(repo, n)) {
      if (old.headSha !== pull.headSha && old.status !== "superseded") { old.status = "superseded"; old.reason = `superseded by ${pull.headSha.slice(0, 7)}`; save(old); }
    }
    let g = store.find(repo, n, pull.headSha);
    const now = new Date().toISOString();
    if (!g) {
      g = { id: GateStore.newId(), repo, installationId, pr: n, title: pull.title, author: pull.author, headSha: pull.headSha, headRef: pull.headRef,
        baseSha: pull.baseSha, labels: pull.labels, level: "medium", levelReason: "", policy: { ...DEFAULT_POLICY, minExplanationChars: {} }, diff: "", files: [],
        status: "analyzing", concepts: [], known: [], required: [], owed: [], course: { status: "none", lessons: [] }, exam: { status: "none", attempts: [] }, createdAt: now, updatedAt: now };
      save(g);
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
    g.course = { status: "generating", lessons: [] }; save(g);
    background(async () => {
      try {
        // The exam covers only the key concepts, but the lesson teaches every one not proven yet: code that depends on
        // an idea nobody mentioned is how a learner ends up confidently wrong. Examined ones come first.
        const proven = new Set(g.known.filter((k) => k.known).map((k) => k.conceptId));
        const unproven = g.concepts.filter((c) => !proven.has(c.id));
        const owed = (c: { id: string }) => g.owed.includes(c.id);
        const focus = unproven.length ? [...unproven.filter(owed), ...unproven.filter((c) => !owed(c))] : g.concepts;
        g.course.lessons = await heavy(() => prov(g).generateCoursework(focus, assessedLevel(g), { diff: g.diff, files: g.files }));
        g.course.status = "ready";
      } catch (e) { g.course.status = "error"; g.course.error = (e as Error).message; }
      save(g);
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
    g.exam.status = "generating"; g.exam.activity = g.review ? "Putting your weekly review together" : "Writing your exam from the diff"; g.exam.error = undefined; save(g);
    const exam = g.review ? await reviewExam(g, exclude) : await heavy(() => o.exams.generate(examConcepts(g), assessedLevel(g), { diff: g.diff, files: g.files }, exclude));
    g.exam.attempts.push({ n: g.exam.attempts.length + 1, questions: exam.questions, source: exam.source, note: exam.note });
    g.exam.status = "ready"; g.exam.activity = undefined; save(g);
  }

  /** After a grading error the answers are still saved: grade them again rather than losing the exam. */
  function regrade(g: Gate): boolean {
    const a = g.exam.attempts.at(-1);
    if (g.exam.status !== "error" || !a || a.graded || !a.submittedAt) return false;
    g.exam.status = "grading"; g.exam.error = undefined; save(g);
    background(() => grade(g, a.draft ?? {}));
    return true;
  }

  function startExam(g: Gate): string | undefined {
    if (regrade(g)) return undefined;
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
          g.exam.status = "generating"; g.exam.activity = "Writing a lesson on what you missed"; save(g);
          const misses = last.graded.filter((r) => r.score < 0.7);
          try { last.remedial = await heavy(() => prov(g).generateCourse(examConcepts(g), misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })), { diff: g.diff, files: g.files })); delete last.remedialError; }
          catch (e) { last.remedialError = (e as Error).message; }
          save(g);
        }
        await makeAttempt(g);
      } catch (e) { g.exam.status = "error"; g.exam.error = (e as Error).message; g.exam.activity = undefined; save(g); }
    });
    return undefined;
  }

  async function grade(g: Gate, answers: Record<string, unknown>) {
    if (g.review) return gradeReview(g, answers);
    const attempt = g.exam.attempts.at(-1)!;
    const level = assessedLevel(g);
    const ctx = { repo: g.repo, pr: g.pr, headSha: g.headSha };
    let recorded = false;
    try {
      g.exam.activity = "Grading your answers"; save(g);
      const graded = await heavy(() => gradeAll(prov(g), attempt.questions, answers));
      const covered = examConcepts(g);
      const out = scoreAttempt(level, g.policy, covered, graded);
      Object.assign(attempt, { graded, score: out.score, passed: out.passed, shortConcepts: out.shortConcepts });
      save(g);
      await o.ledger.recordAnswers(g.author, ctx, attempt.n, graded, level).catch((e) => log(`could not record answers: ${(e as Error).message}`));
      if (out.passed) {
        // The pass must reach the ledger: it is what makes later PRs skip these concepts.
        await o.ledger.recordPass(g.author, ctx, covered, level, out.score);
        recorded = true;
        g.exam.status = "ready"; g.exam.activity = undefined;
        if (!g.exam.practice) { g.passedLevel = level; g.known = [...(await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level)).values()]; await finish(g, "passed"); }
        else { g.known = [...(await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level)).values()]; save(g); }
        return;
      }
      recorded = true;
      g.exam.activity = "Writing a lesson on what you missed"; save(g);
      // The lesson on what was missed is helpful but optional: never let it block the retake.
      try { attempt.remedial = await heavy(() => prov(g).generateCourse(covered, out.misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })), { diff: g.diff, files: g.files })); }
      catch (e) { attempt.remedialError = (e as Error).message; log(`${g.repo}#${g.pr} remedial lesson failed: ${attempt.remedialError}`); }
      save(g);
      g.exam.activity = "Preparing fresh questions for your retake";
      await makeAttempt(g);
    } catch (e) {
      if (!recorded) delete attempt.graded; // not saved in the ledger yet: a retry grades the same answers again
      g.exam.status = "error"; g.exam.error = (e as Error).message; g.exam.activity = undefined; save(g);
      log(`${g.repo}#${g.pr} exam error: ${g.exam.error}`);
    }
  }

  // ---------- weekly review ----------
  const LEVEL_ORDER = ["light", "medium", "comprehensive"] as const;

  /** The learner's review record for a project, created on first use. */
  function reviewFor(project: string, learner: string): Gate {
    const f = debts.load(project, learner, clock());
    let g = f.reviewId ? reviews.get(f.reviewId) : undefined;
    if (!g) {
      const now = new Date().toISOString();
      g = { id: GateStore.newId(), repo: project, installationId: 0, pr: 0, title: `Weekly review: ${project}`, author: f.learner, headSha: "", headRef: "", baseSha: "",
        labels: [], level: "medium", levelReason: "weekly review", policy: { ...DEFAULT_POLICY, minExplanationChars: {} }, diff: "", files: [], status: "satisfied",
        concepts: [], known: [], required: [], owed: [], course: { status: "none", lessons: [] }, exam: { status: "none", attempts: [] },
        review: { project, learner: f.learner, rechecks: [] }, createdAt: now, updatedAt: now };
      f.reviewId = g.id; save(g); debts.save(f);
    }
    return g;
  }

  const reviewBusy = (g: Gate) => g.exam.status === "generating" || g.exam.status === "grading" || (!!g.exam.attempts.at(-1) && !g.exam.attempts.at(-1)!.graded);

  /** Picks the next session (oldest debt first, then due re-checks) unless one is already in progress. */
  async function refreshSession(g: Gate) {
    if (reviewBusy(g)) return;
    const { project, learner } = g.review!;
    const f = debts.load(project, learner, clock());
    const c = f.cadence ?? WEEKLY_DEFAULTS;
    const paid = paidConcepts(f);
    // Spaced re-checks: concepts paid in this project that the ledger says are due again (or lapsed).
    const paidStatus = paid.length ? await o.ledger.lookup(learner, paid.map((i) => i.concept), "light") : new Map();
    // Lapsed ones first, then the most overdue.
    const dueAt = (id: string) => { const k = paidStatus.get(id); return k?.known ? k.dueAt ?? 0 : 0; };
    const due = paid.filter((i) => { const k = paidStatus.get(i.concept); return !k || !k.known || (k.refresher && !o.heldOut?.(learner, i.concept, k.passedAt)); }).map((i) => i.concept).sort((a, b) => dueAt(a) - dueAt(b));
    const sel = selectSession(f, c, due);
    const byId = new Map(f.items.map((i) => [i.concept, i] as const));
    for (const i of sel.items) byId.set(i.concept, i);
    const levels = sel.items.map((i) => i.level);
    g.level = LEVEL_ORDER.filter((l) => levels.includes(l)).at(-1) ?? g.level ?? "medium";
    g.levelReason = "the highest level among this session's concepts";
    const old = new Map(g.concepts.map((x) => [x.id, x]));
    g.concepts = [...sel.order.map((id) => { const i = byId.get(id)!; return { id, title: i.title, summary: i.summary, files: [], isNew: i.status === "open", reason: "" }; }),
      ...[...old.values()].filter((x) => !sel.order.includes(x.id))]; // kept so past results keep their titles
    g.owed = [...sel.order]; g.required = [...sel.order];
    g.review!.rechecks = sel.rechecks;
    g.known = [...(await o.ledger.lookup(learner, sel.order, assessedLevel(g))).values()];
    // The exam is about the code: the diffs of the PRs the session's concepts came from.
    const prs = [...new Map(sel.order.map((id) => byId.get(id)!).map((i) => [`${i.repo}#${i.pr}`, i])).values()];
    const parts = prs.map((i) => store.forPr(i.repo, i.pr).filter((x) => x.diff).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)).filter((x): x is Gate => !!x);
    g.diff = parts.map((x) => `# ${x.repo}#${x.pr}: ${x.title}\n${x.diff.slice(0, 40_000)}`).join("\n");
    g.files = [...new Set(parts.flatMap((x) => x.files.map((file) => `${x.repo}/${file}`)))];
    g.status = sel.order.length ? "owed" : "satisfied";
    g.exam.practice = false;
    save(g);
  }

  /**
   * A session is put together right after the last one, so debt can arrive before it is begun. Passing it would then
   * leave overdue items unpaid. If it hasn't begun, drop it (its questions go back to their items) and pick again.
   */
  function dropStaleSession(g: Gate) {
    const a = g.exam.attempts.at(-1);
    if (g.exam.status !== "ready" || !a || a.graded || a.startedAt) return;
    const f = debts.load(g.review!.project, g.review!.learner, clock());
    if (selectSession(f, f.cadence ?? WEEKLY_DEFAULTS, []).items.every((i) => g.owed.includes(i.concept))) return;
    for (const i of openItems(f)) {
      const back = a.questions.filter((q) => q.conceptId === i.concept);
      if (!back.length || (i.questions?.length && i.questionsLevel !== g.level)) continue;
      i.questions = [...back, ...(i.questions ?? [])]; i.questionsLevel = assessedLevel(g);
    }
    debts.save(f);
    g.exam.attempts.pop(); g.exam.status = "none"; save(g);
  }

  /** Picks the session and starts writing its exam in the background, so it is ready when the learner gets there. */
  async function prepareReview(g: Gate) {
    dropStaleSession(g);
    if (reviewBusy(g)) return;
    await refreshSession(g);
    if (g.status === "owed" && g.exam.status !== "error") startExam(g);
  }

  /** The session's exam: questions written ahead for each debt item where there are some, generated only for the gaps. */
  async function reviewExam(g: Gate, exclude: string[]) {
    const f = debts.load(g.review!.project, g.review!.learner, clock());
    const level = assessedLevel(g);
    const concepts = examConcepts(g);
    const used = new Set(exclude);
    // From each item's bank, take one exam's worth in the level's shape (mcq, written, debugging); the rest stays for a retake.
    const spec = LEVEL_SPECS[level];
    const need = { mcq: spec.mcq, explain: spec.explain, debug: spec.debug };
    const cached = new Map<string, Question[]>();
    for (const c of concepts) {
      const i = f.items.find((x) => x.status === "open" && x.concept === c.id);
      if (!i?.questions?.length || i.questionsLevel !== level) continue;
      const bank = i.questions.filter((q) => !used.has(q.prompt));
      const pick = (Object.keys(need) as Array<keyof typeof need>).flatMap((k) => bank.filter((q) => q.kind === k).slice(0, need[k]));
      if (pick.length !== spec.mcq + spec.explain + spec.debug) continue;
      cached.set(c.id, pick);
      i.questions = i.questions.filter((q) => !pick.includes(q)); // one use each
      if (!i.questions.length) { delete i.questions; delete i.questionsLevel; delete i.questionsSource; }
    }
    const gaps = concepts.filter((c) => !cached.has(c.id));
    const fresh = gaps.length ? await heavy(() => o.exams.generate(gaps, level, { diff: g.diff, files: g.files }, exclude)) : undefined;
    const questions = concepts.flatMap((c) => cached.get(c.id) ?? fresh!.questions.filter((q) => q.conceptId === c.id));
    debts.save(f);
    const sources = [...(cached.size ? [`${cached.size} written ahead`] : []), ...(fresh ? [fresh.source] : [])];
    return { questions, source: sources.join(" + ") || "none", note: fresh?.note };
  }

  /** Grades a review per concept: a passed concept is paid (and recorded in the ledger), a missed one stays open. */
  async function gradeReview(g: Gate, answers: Record<string, unknown>) {
    const attempt = g.exam.attempts.at(-1)!;
    const level = assessedLevel(g);
    const { project, learner } = g.review!;
    let recorded = false;
    try {
      g.exam.activity = "Grading your answers"; save(g);
      const graded = await heavy(() => gradeAll(prov(g), attempt.questions, answers));
      const covered = examConcepts(g);
      const overall = scoreAttempt(level, g.policy, covered, graded);
      const perConcept = covered.map((c) => ({ c, out: scoreAttempt(level, g.policy, [c], graded.filter((r) => r.question.conceptId === c.id)) }));
      const passedIds = perConcept.filter((x) => x.out.passed).map((x) => x.c.id);
      Object.assign(attempt, { graded, score: overall.score, passed: passedIds.length === covered.length,
        shortConcepts: perConcept.flatMap((x) => x.out.shortConcepts) });
      save(g);
      const stamp = new Date(clock()).toISOString();
      await o.ledger.recordAnswers(learner, { repo: project, pr: 0, headSha: `review-${stamp.slice(0, 10)}` }, attempt.n, graded, level)
        .catch((e) => log(`could not record answers: ${(e as Error).message}`));
      const f = debts.load(project, learner, clock());
      for (const { c, out } of perConcept) {
        const item = f.items.find((i) => i.status === "open" && i.concept === c.id)
          ?? f.items.filter((i) => i.concept === c.id).sort((a, b) => (a.paidAt ?? "").localeCompare(b.paidAt ?? "")).at(-1);
        if (!item) continue;
        if (item.status === "open") item.attempts++;
        if (!out.passed) {
          if (item.status === "open") item.lastFailedAt = stamp;
          else await o.ledger.recordLapse(learner, c.id); // a missed re-check: owed again
          continue;
        }
        // Recorded exactly as a passed per-PR exam is, so DeepTutor's spaced repetition sees it.
        await o.ledger.recordPass(learner, { repo: item.repo, pr: item.pr, headSha: item.headSha }, [c], level, out.score);
        if (item.status === "open") { item.status = "paid"; item.paidAt = stamp; }
      }
      debts.save(f);
      recorded = true;
      g.exam.status = "ready"; g.exam.activity = undefined; save(g);
      log(`review ${project} @${learner}: paid ${passedIds.length}/${covered.length}`);
      await resync(project, learner);
      // Misses stay open and come back in the next session, which is put together straight away.
      await prepareReview(g);
    } catch (e) {
      if (!recorded) delete attempt.graded;
      g.exam.status = "error"; g.exam.error = (e as Error).message; g.exam.activity = undefined; save(g);
      log(`review ${project} exam error: ${g.exam.error}`);
    }
  }

  /**
   * Re-checks the learner's open PRs in a project after its block state may have changed (a review, a freeze, or
   * the clock passing a deadline). Each PR is synced again, so closed PRs are skipped.
   */
  async function resync(project: string, learner: string) {
    const f = debts.find(project, learner);
    if (!f) return;
    const s = standing(f, f.cadence ?? WEEKLY_DEFAULTS, clock());
    f.blocked = s.blocked; debts.save(f);
    const want = s.blocked ? ["deferred", "satisfied"] : ["blocked"];
    const gates = store.all().filter((g) => g.project === project && g.author.toLowerCase() === learner.toLowerCase() && want.includes(g.status)
      && !g.prClosed && !(s.blocked && g.debt?.allowedBy));
    for (const g of gates) {
      const key = `${g.repo}#${g.pr}`;
      enqueue(key, async () => { following.add(key); try { await syncPull(g.installationId, g.repo, g.pr); } finally { following.delete(key); } });
    }
    // A failed analysis isn't retried here (that waits for a push or Re-evaluate); its check just follows the block.
    for (const g of store.all().filter((x) => x.project === project && x.status === "error" && x.debt && !x.prClosed && x.author.toLowerCase() === learner.toLowerCase())) {
      enqueue(`${g.repo}#${g.pr}`, () => pushCheck(g));
    }
  }

  /** Runs on a timer: re-checks projects whose block state flipped, and starts writing the review when items come due. */
  async function sweep() {
    const now = clock();
    for (const f of debts.all()) {
      const c = f.cadence ?? WEEKLY_DEFAULTS;
      const s = standing(f, c, now);
      if (s.blocked !== !!f.blocked) await resync(f.project, f.learner);
      // Items coming due: have the session's exam ready before the learner opens the page.
      if (s.warn && s.open) { await prepareReview(reviewFor(f.project, f.learner)); }
    }
  }

  function freeze(g: Gate): string | undefined {
    const { project, learner } = g.review!;
    const f = debts.load(project, learner, clock());
    if (!openItems(f).length) return "there is no open debt to freeze";
    if (freezeBalance(f, f.cadence ?? WEEKLY_DEFAULTS, clock()) >= 1 && freezeWouldNotHelp(f, f.cadence ?? WEEKLY_DEFAULTS, clock())) return "a freeze wouldn't unblock this project, so it wasn't used: take the review instead";
    if (!useFreeze(f, f.cadence ?? WEEKLY_DEFAULTS, clock())) return "no freezes left: you earn one every four weeks";
    debts.save(f);
    log(`review ${project} @${learner}: freeze used`);
    return undefined;
  }

  function reviewView(g: Gate) {
    const { project, learner } = g.review!;
    const f = debts.load(project, learner, clock());
    const c = f.cadence ?? WEEKLY_DEFAULTS;
    const now = clock();
    const s = standing(f, c, now);
    return { project, learner, ...s, freezes: freezeBalance(f, c, now), freezesUsed: f.freezes.used, reviewDay: c.reviewDay, timezone: c.timezone,
      rechecks: g.review!.rechecks,
      items: f.items.filter((i) => i.status === "open").sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.accruedAt.localeCompare(b.accruedAt))
        .map((i) => ({ concept: i.concept, title: i.title, repo: i.repo, pr: i.pr, accruedAt: i.accruedAt, dueDate: i.dueDate, blockAt: new Date(instants(i.dueDate, c).blockAt).toISOString(),
          overdue: instants(i.dueDate, c).blockAt <= now, attempts: i.attempts, ready: !!i.questions?.length })),
      paid: f.items.filter((i) => i.status === "paid").length };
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
      g.exam.status = "grading"; save(g);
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
      save(g); armDeadline(g);
    }
    return undefined;
  }
  const GRACE_MS = 15_000;
  const pastDeadline = (a: Gate["exam"]["attempts"][number]) => !!a.deadline && Date.now() > Date.parse(a.deadline) + GRACE_MS;

  // ---------- restart recovery ----------
  for (const g of [...store.all(), ...reviews.all()]) {
    if (g.course.status === "generating") { g.course.status = "none"; save(g); }
    if (g.exam.status === "generating") { g.exam.status = "none"; g.exam.activity = undefined; save(g); }
    if (g.exam.status === "grading") { const a = g.exam.attempts.at(-1); if (a) { delete a.graded; } g.exam.status = "ready"; g.exam.activity = undefined; save(g); }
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

    const r = /^\/(api\/)?review\/([^/]+)(?:\/(course|exam|submit|begin|answers|freeze))?$/.exec(path);
    if (r) {
      let project: string;
      try { project = decodeURIComponent(r[2]); } catch { return json(res, 400, { error: "bad project name" }); }
      // Owner-only, like the rest of personal mode: the review belongs to the App's owner.
      const asked = url.searchParams.get("learner") ?? undefined;
      if (o.owner && asked && asked.toLowerCase() !== o.owner.toLowerCase()) return json(res, 403, { error: `only @${o.owner} has a weekly review here` });
      const learner = o.owner ?? asked;
      if (!learner) return json(res, 400, { error: "say whose review: ?learner=<login>" });
      if (!debts.find(project, learner)) return r[1] ? json(res, 404, { error: `no learning debt recorded for ${project}` }) : send(res, 404, renderHome(`No learning debt recorded for ${project} yet.`), "text/html");
      const g = reviewFor(project, learner);
      if (req.method === "GET" && !r[1] && !r[3]) { background(() => prepareReview(g)); return serveWeb(res, "index.html"); }
      if (req.method === "GET" && r[1] && !r[3]) {
        // Opening the page starts the session's exam in the background, so it is ready by the time they press Start.
        if (g.exam.status !== "error") background(() => prepareReview(g));
        return json(res, 200, { ...publicView(g, { publicUrl: o.publicUrl, timeLimitMs: o.timeLimitMs, learnerLink: await o.ledger.link?.(learner).catch(() => undefined) }), review: reviewView(g) });
      }
      if (req.method === "POST" && r[1] && r[3] === "freeze") {
        const err = freeze(g);
        if (err) return json(res, 409, { error: err });
        await resync(project, learner);
        return json(res, 200, { review: reviewView(g) });
      }
      if (req.method === "POST" && r[1] && r[3] === "exam") {
        if (regrade(g)) return json(res, 202, { status: g.exam.status });
        if (g.exam.status === "error") { g.exam.status = "none"; g.exam.error = undefined; }
        await prepareReview(g);
        return g.status === "owed" ? json(res, 202, { status: g.exam.status }) : json(res, 409, { error: "nothing to review: no open debt" });
      }
      if (req.method === "POST" && r[1] && r[3]) return gateAction(req, res, g, r[3]);
      return json(res, 404, { error: "not found" });
    }

    const m = /^\/(api\/)?g\/([0-9a-f]{24})(?:\/(course|exam|submit|begin|answers))?$/.exec(path);
    if (m) {
      const g = store.get(m[2]);
      if (!g) return m[1] ? json(res, 404, { error: "unknown check" }) : send(res, 404, renderHome("Unknown or expired link."), "text/html");
      if (req.method === "GET" && !m[1] && !m[3]) return serveWeb(res, "index.html");
      if (req.method === "GET" && m[1] && !m[3]) {
        return json(res, 200, publicView(g, { publicUrl: o.publicUrl, timeLimitMs: o.timeLimitMs, learnerLink: await o.ledger.link?.(g.author).catch(() => undefined) }));
      }
      if (req.method === "POST" && m[1] && m[3]) return gateAction(req, res, g, m[3]);
    }
    return json(res, 404, { error: "not found" });
  }

  /** Exam and course actions on one gate (a PR's or a weekly review's). */
  async function gateAction(req: IncomingMessage, res: ServerResponse, g: Gate, action: string) {
    {
      if (action === "begin" || action === "answers") {
        let body: { attempt?: number; answers?: Record<string, unknown> };
        try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: "invalid JSON" }); }
        if (action === "begin") { const err = begin(g, body.attempt); return err ? json(res, 409, { error: err }) : json(res, 200, { startedAt: g.exam.attempts.at(-1)!.startedAt, deadline: g.exam.attempts.at(-1)!.deadline }); }
        const a = g.exam.attempts.at(-1);
        if (g.exam.status !== "ready" || !a || a.graded || body.attempt !== a.n || !a.startedAt) return json(res, 409, { error: "no exam in progress" });
        if (pastDeadline(a)) return json(res, 409, { error: "time is up" });
        a.draft = body.answers ?? {}; save(g);
        return json(res, 200, { saved: true });
      }
      if (action === "course") { startCourse(g); return json(res, 202, { status: g.course.status }); }
      if (action === "exam") {
        const err = startExam(g);
        return err ? json(res, 409, { error: err }) : json(res, 202, { status: g.exam.status });
      }
      if (action === "submit") {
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
        g.exam.status = "grading"; save(g);
        background(() => grade(g, body.answers ?? {}));
        return json(res, 202, { status: "grading" });
      }
    }
    return json(res, 404, { error: "not found" });
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => { log(`request error: ${(e as Error).message}`); if (!res.headersSent) json(res, 500, { error: "internal error" }); });
  });
  const sweepMs = o.sweepMs ?? 15 * 60_000;
  if (sweepMs > 0) {
    const t = setInterval(() => background(sweep), sweepMs);
    t.unref?.();
    server.on("close", () => clearInterval(t));
  }
  return { server, store, reviews, debts, registry, idle, sweep };
}

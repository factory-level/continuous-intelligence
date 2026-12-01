import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { evaluate, finalize, gradeAll, minExplanationChars, planConcepts } from "../core/assessment.js";
import { LEVEL_SPECS, isLevel } from "../core/levels.js";
import { writeCourse } from "../core/obsidian.js";
import { SIGNATURE_HEADER, sessionId, tutorLink, verifyBody, type SessionPayload } from "../core/session.js";
import type { Provider } from "../providers/types.js";
import { pushRecord } from "./push.js";
import { SessionStore, type Session } from "./store.js";
import { renderIndex, renderMarkdown, renderSessionPage } from "./ui.js";

export interface TutorOptions {
  provider: Provider;
  /** Builds a session-specific provider (e.g. DeepTutor, which keeps per-repo/per-PR state). */
  providerFor?: (s: Session, save: () => void) => Provider;
  /** Called after each graded attempt (e.g. to record it in DeepTutor's question notebook). */
  onGraded?: (s: Session, attemptN: number, graded: Awaited<ReturnType<typeof gradeAll>>) => Promise<void>;
  /** Where evidence points when there is no vault. */
  evidenceRef?: (s: Session, conceptId: string) => string;
  /** Obsidian vault (deprecated; optional). */
  vault?: string;
  secret: string;
  /** Holds sessions/ and repos/. */
  home: string;
  /** Base URL put in links, e.g. http://my-box:7420. */
  publicUrl: string;
  log?: (msg: string) => void;
}

const MAX_BODY = 5 * 1024 * 1024;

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
const json = (res: ServerResponse, code: number, value: unknown) => send(res, code, JSON.stringify(value));

function validPayload(p: Partial<SessionPayload>): p is SessionPayload {
  return typeof p.repo === "string" && Number.isInteger(p.pr) && typeof p.headSha === "string" && /^[0-9a-f]{40}$/.test(p.headSha)
    && typeof p.headRef === "string" && typeof p.cloneUrl === "string" && isLevel(p.level) && (p.level as string) !== "exempt"
    && typeof p.diff === "string" && Array.isArray(p.files) && typeof p.policy === "object";
}

/** What the browser may see: no answer keys, no rubrics. */
export function publicView(s: Session) {
  const p = s.payload;
  const current = s.attempts.at(-1);
  const open = current && !current.graded ? current : undefined;
  return {
    id: s.id, status: s.status, activity: s.activity, error: s.error, provider: s.provider,
    repo: p.repo, pr: p.pr, title: p.title, learner: p.learner, headSha: p.headSha, headRef: p.headRef, level: p.level,
    levelDescription: LEVEL_SPECS[p.level].description, passMark: LEVEL_SPECS[p.level].passMark,
    minChars: minExplanationChars(p.policy, p.level),
    concepts: (s.toAssess.length || s.priorKnowledge.length
      ? s.concepts.filter((c) => s.priorKnowledge.includes(c.id) || s.toAssess.some((t) => t.id === c.id)) : s.concepts).map((c) => ({ id: c.id, title: c.title, summary: c.summary, files: c.files, prior: s.priorKnowledge.includes(c.id) })),
    lessons: s.lessons.map((l) => ({ conceptId: l.conceptId, title: l.title, html: renderMarkdown(l.markdown.replace(/^\s*#{1,2} [^\n]*\n+/, "")) })),
    attempt: open ? { n: open.n, questions: open.questions.map(({ id, conceptId, kind, prompt, choices }) => ({ id, conceptId, kind, prompt, choices })) } : null,
    history: s.attempts.filter((a) => a.graded).map((a) => ({
      n: a.n, score: a.score, passed: a.passed, shortConcepts: a.shortConcepts,
      results: a.graded!.map((g) => ({ prompt: g.question.prompt, kind: g.question.kind, conceptId: g.question.conceptId, answer: g.answer, score: g.score, feedback: g.feedback })),
      remedialHtml: a.remedial ? renderMarkdown(a.remedial) : undefined, remedialPath: a.remedialPath,
    })),
    deeptutor: s.dt,
    record: s.record ? { score: s.record.score, level: s.record.level, concepts: s.record.concepts, priorKnowledge: s.record.priorKnowledge, evidence: s.record.evidence } : undefined,
    push: s.push,
  };
}

export function createTutor(opts: TutorOptions) {
  const store = new SessionStore(join(opts.home, "sessions"));
  const log = opts.log ?? ((m: string) => console.log(`[tutor] ${m}`));
  const busy = new Set<string>();
  const providers = new Map<string, Provider>();
  const prov = (s: Session): Provider => {
    if (!opts.providerFor) return opts.provider;
    let pr = providers.get(s.id);
    if (!pr) { pr = opts.providerFor(s, () => store.save(s)); providers.set(s.id, pr); }
    return pr;
  };

  const input = (s: Session) => ({ diff: s.payload.diff, files: s.payload.files });

  async function step(s: Session, activity: string, fn: () => Promise<void>) {
    s.activity = activity; store.save(s); log(`${s.id} ${activity}`);
    await fn();
  }

  function complete(s: Session, graded: Parameters<typeof finalize>[0]["graded"], outcome: Parameters<typeof finalize>[0]["outcome"]) {
    s.record = finalize({ vault: opts.vault, evidenceRef: (c) => opts.evidenceRef?.(s, c) ?? "record", pr: s.payload.pr, level: s.payload.level, learner: s.payload.learner, codeCommit: s.payload.headSha,
      provider: prov(s).name, secret: opts.secret, toAssess: s.toAssess, priorKnowledge: s.priorKnowledge, priorEvidence: s.priorEvidence, graded, outcome });
    s.activity = "Pushing the signed record to the PR branch"; store.save(s);
    s.push = pushRecord(join(opts.home, "repos"), s.payload, s.record);
    log(`${s.id} ${s.push.message}`);
    s.status = "passed"; s.activity = undefined; store.save(s);
  }

  async function generate(s: Session) {
    busy.add(s.id);
    try {
      const { level, policy } = s.payload;
      await step(s, "Identifying the concepts this PR depends on", async () => { s.concepts = await prov(s).extractConcepts(input(s)); });
      const plan = planConcepts(opts.vault, s.concepts, level, minExplanationChars(policy, level));
      Object.assign(s, { toAssess: plan.toAssess, priorKnowledge: plan.priorKnowledge, priorEvidence: plan.priorEvidence });
      if (s.toAssess.length === 0) {
        complete(s, [], evaluate(level, policy, [], []));
        return;
      }
      await step(s, "Writing your coursework from the diff", async () => { s.lessons = await prov(s).generateCoursework(s.toAssess, level, input(s)); });
      await step(s, "Preparing your assessment", async () => {
        s.attempts.push({ n: 1, questions: await prov(s).generateQuestions(s.toAssess, level, input(s)) });
      });
      s.status = "ready"; s.activity = undefined; store.save(s);
    } catch (e) {
      s.status = "error"; s.error = (e as Error).message; s.activity = undefined; store.save(s);
      log(`${s.id} error: ${s.error}`);
    } finally { busy.delete(s.id); }
  }

  async function grade(s: Session, answers: Record<string, unknown>) {
    busy.add(s.id);
    const attempt = s.attempts.at(-1)!;
    try {
      const { level, policy } = s.payload;
      let graded: Awaited<ReturnType<typeof gradeAll>> = [];
      await step(s, "Grading your answers", async () => { graded = await gradeAll(prov(s), attempt.questions, answers); });
      const outcome = evaluate(level, policy, s.toAssess, graded);
      Object.assign(attempt, { graded, score: outcome.score, passed: outcome.passed, shortConcepts: outcome.shortConcepts });
      if (opts.onGraded) {
        try { await opts.onGraded(s, attempt.n, graded); } catch (e) { log(`${s.id} could not record attempt: ${(e as Error).message}`); }
      }
      if (outcome.passed) { complete(s, graded, outcome); return; }
      await step(s, "Writing a course for the gaps in your answers", async () => {
        attempt.remedial = await prov(s).generateCourse(s.toAssess, outcome.misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })));
        if (opts.vault) { try { attempt.remedialPath = writeCourse(opts.vault, s.payload.pr, attempt.remedial); } catch { /* best effort */ } }
      });
      await step(s, "Preparing fresh questions for your retake", async () => {
        const asked = s.attempts.flatMap((a) => a.questions.map((q) => q.prompt));
        s.attempts.push({ n: attempt.n + 1, questions: await prov(s).generateQuestions(s.toAssess, level, input(s), asked) });
      });
      s.status = "ready"; s.activity = undefined; store.save(s);
    } catch (e) {
      s.status = "error"; s.error = (e as Error).message; s.activity = undefined; store.save(s);
      log(`${s.id} error: ${s.error}`);
    } finally { busy.delete(s.id); }
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://tutor");
    const path = url.pathname;
    const m = /^\/(api\/)?s\/([0-9a-f]{16})(\/submit)?$/.exec(path);

    if (path === "/favicon.ico") { res.writeHead(204); return res.end(); }
    if (req.method === "GET" && path === "/healthz") return json(res, 200, { ok: true, provider: opts.provider.name });
    if (req.method === "GET" && path === "/") return send(res, 200, renderIndex(store.list().map(publicView)), "text/html");

    if (req.method === "POST" && path === "/api/sessions") {
      const body = await readBody(req);
      if (!verifyBody(body, req.headers[SIGNATURE_HEADER] as string | undefined, opts.secret)) return json(res, 401, { error: "bad signature" });
      let p: Partial<SessionPayload>;
      try { p = JSON.parse(body); } catch { return json(res, 400, { error: "invalid JSON" }); }
      if (!validPayload(p)) return json(res, 400, { error: "invalid session payload" });
      const id = sessionId(p.repo, p.pr, p.headSha);
      const url = tutorLink(opts.publicUrl, id);
      const existing = store.get(id);
      if (existing && existing.status !== "error") return json(res, 200, { id, url, status: existing.status, created: false });
      const now = new Date().toISOString();
      const s: Session = { id, payload: p, status: "generating", concepts: [], toAssess: [], priorKnowledge: [], priorEvidence: [], lessons: [], attempts: [],
        provider: "", createdAt: now, updatedAt: now };
      s.provider = prov(s).name;
      store.save(s);
      log(`${id} registered ${p.repo}#${p.pr} @ ${p.headSha.slice(0, 7)} (${p.level}) → ${url}`);
      void generate(s);
      return json(res, 201, { id, url, status: s.status, created: true });
    }

    if (m) {
      const s = store.get(m[2]);
      if (!s) return m[1] ? json(res, 404, { error: "unknown session" }) : send(res, 404, renderIndex([], "Unknown tutor session."), "text/html");
      if (req.method === "GET" && !m[1] && !m[3]) return send(res, 200, renderSessionPage(s.id), "text/html");
      if (req.method === "GET" && m[1] && !m[3]) return json(res, 200, publicView(s));
      if (req.method === "POST" && m[1] && m[3]) {
        let body: { attempt?: number; answers?: Record<string, unknown> };
        try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: "invalid JSON" }); }
        const open = s.attempts.at(-1);
        if (s.status !== "ready" || busy.has(s.id) || !open || open.graded) return json(res, 409, { error: `session is ${s.status}` });
        if (body.attempt !== open.n) return json(res, 409, { error: `attempt ${body.attempt} is not the open attempt (${open.n})` });
        s.status = "grading"; store.save(s);
        void grade(s, body.answers ?? {});
        return json(res, 202, { status: "grading" });
      }
    }
    return json(res, 404, { error: "not found" });
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => { log(`request error: ${(e as Error).message}`); if (!res.headersSent) json(res, 500, { error: "internal error" }); });
  });
  return { server, store };
}

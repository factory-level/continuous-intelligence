/**
 * Minimal client for an unmodified DeepTutor (HKUDS/DeepTutor) server.
 * DeepTutor runs its LLM on your Claude subscription via its built-in `claude_code` provider.
 */
import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export interface QaPair {
  question_id: string;
  question: string;
  question_type: string;
  options?: Record<string, string> | null;
  correct_answer: string;
  explanation?: string;
  difficulty?: string;
}

export interface TurnResult {
  sessionId: string;
  turnId: string;
  /** Final assistant text for chat turns. */
  text: string;
  qaPairs: QaPair[];
  /** Mastery turns: the question now waiting for an answer, and the verdict on the last one. */
  card?: MasteryCard;
  grade?: MasteryGrade;
}

export interface NotebookEntry {
  session_id: string;
  turn_id: string;
  question_id: string;
  question: string;
  question_type: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  options?: Record<string, string>;
  explanation?: string;
}

export interface PracticeState {
  entry_id: number; is_mistake: number | boolean; due_at: number | null; interval_days: number; streak?: number;
  lapses?: number; review_count: number; last_review_at?: number | null; version: number;
}

export interface NotebookItem {
  id: number; question_id: string; question: string; knowledge_point_id: string; material_id: string; material_title: string;
  difficulty: string; is_correct: boolean; result: string; origin_ref: string; created_at: number; updated_at: number;
  practice?: PracticeState | null;
  correct_answer?: string;
}

/** A question the mastery tutor put on a card. The answer goes back with the next turn. */
export interface MasteryCard { question_id: string; prompt: string; options: Array<{ label: string; body: string }>; objective?: { name: string }; questions?: MasteryCard[] }
export interface MasteryGrade { question_id: string; is_correct: boolean | null; explanation?: string; feedback?: string; correct_label?: string; correct_body?: string }

/** The first value under `key`, however deep DeepTutor put it. */
function dig(o: unknown, key: string): unknown {
  if (!o || typeof o !== "object") return undefined;
  const own = (o as Record<string, unknown>)[key];
  if (own && typeof own === "object") return own;
  for (const v of Object.values(o)) { const r = dig(v, key); if (r) return r; }
  return undefined;
}

export interface DeepTutorOptions {
  /** Backend API, e.g. http://127.0.0.1:8001 */
  apiUrl: string;
  /** Web UI the learner opens, e.g. http://127.0.0.1:3782 */
  uiUrl: string;
  /** Host directory mounted as the container's workspace root. */
  workspaceHostDir: string;
  /** That root as seen inside the container. */
  workspaceContainerDir?: string;
  /** Optional bearer token when DeepTutor auth is enabled. */
  token?: string;
}

/** The turn was not started, and can be asked for again. */
class Busy extends Error {}

/** A turn fails if DeepTutor sends nothing for this long (it streams progress while working). */
const TURN_IDLE_MS = 4 * 60_000;

export class DeepTutor {
  private wsCache = new Map<string, string>();
  constructor(readonly o: DeepTutorOptions) {}

  private headers(ws?: string): Record<string, string> {
    return { "content-type": "application/json", ...(ws ? { "x-deeptutor-workspace": ws } : {}),
      ...(this.o.token ? { authorization: `Bearer ${this.o.token}` } : {}) };
  }

  /** One REST call. `ws` selects the workspace; without it DeepTutor uses its default one, which is what its UI opens. */
  async api<T>(path: string, init: RequestInit & { ws?: string } = {}): Promise<T> {
    const headers = { ...this.headers(init.ws), ...(init.headers as object) } as Record<string, string>;
    if (init.body instanceof FormData) delete headers["content-type"]; // fetch sets it, with the boundary
    const res = await fetch(`${this.o.apiUrl}${path}`, { ...init, headers });
    const text = await res.text();
    if (!res.ok) throw new Error(`DeepTutor ${init.method ?? "GET"} ${path} → ${res.status}: ${text.slice(0, 300)}`);
    return (text ? JSON.parse(text) : {}) as T;
  }

  private wsUrl(path: string, workspace?: string) {
    const u = new URL(path, this.o.apiUrl.replace(/^http/, "ws"));
    if (workspace) u.searchParams.set("dt_workspace", workspace);
    if (this.o.token) u.searchParams.set("token", this.o.token);
    return u.toString();
  }

  async health(): Promise<boolean> {
    try { return (await fetch(`${this.o.apiUrl}/health/ready`)).ok; } catch { return false; }
  }

  /** One DeepTutor workspace per repository: its own sessions, question notebook and history. */
  ensureWorkspace(repo: string): Promise<string> {
    return this.ensureNamedWorkspace(`ci: ${repo}`, repo.replace(/[^\w.-]+/g, "__"),
      `Learning workspace for pull requests in ${repo}. The learner must understand the code they merge.`);
  }

  /** Finds or registers a workspace by display name; its folder lives under <workspaces>/ci/<slug>. */
  async ensureNamedWorkspace(name: string, slug: string, instructions: string): Promise<string> {
    const cached = this.wsCache.get(name);
    if (cached) return cached;
    const list = await this.api<{ workspaces: Array<{ workspace_id: string; display_name: string; archived?: boolean }> }>("/api/settings/workspace/registrations");
    let id = list.workspaces.find((w) => w.display_name === name && !w.archived)?.workspace_id;
    if (!id) {
      const hostDir = join(this.o.workspaceHostDir, "ci", slug);
      if (!existsSync(hostDir)) mkdirSync(hostDir, { recursive: true, mode: 0o777 });
      try { chmodSync(hostDir, 0o777); } catch { /* best effort: the container user must be able to write */ }
      const res = await this.api<{ workspace: { workspace_id: string } }>("/api/settings/workspace/registrations", {
        method: "POST", body: JSON.stringify({ name, path: `${this.containerRoot()}/ci/${slug}`, instructions }),
      });
      id = res.workspace.workspace_id;
    }
    this.wsCache.set(name, id);
    return id;
  }

  containerRoot() { return this.o.workspaceContainerDir ?? "/workspace"; }

  /** Question-bank upsert (no chat session needed with origin_type "external_import"). */
  upsertEntry(workspace: string, entry: Record<string, unknown>): Promise<NotebookItem> {
    return this.api<NotebookItem>("/api/question-notebook/entries/upsert", { method: "POST", ws: workspace, body: JSON.stringify(entry) });
  }

  async listEntries(workspace: string, query: Record<string, string>): Promise<NotebookItem[]> {
    const q = new URLSearchParams({ limit: "200", ...query });
    return (await this.api<{ items: NotebookItem[] }>(`/api/question-notebook/entries?${q}`, { ws: workspace })).items;
  }

  /** A spaced-repetition review (SM-2 in DeepTutor's Practice). self_report skips answer checking. */
  practiceReview(workspace: string, entryId: number, version: number, rating: "again" | "hard" | "good" | "easy", requestId: string) {
    return this.api<PracticeState>(`/api/question-notebook/practice/questions/${entryId}/review`, { method: "POST", ws: workspace,
      body: JSON.stringify({ answer: "", self_report: true, request_id: requestId, version, rating }) });
  }

  /** Hard-deletes a session (e.g. an exam-generation chat that holds answer keys): DeepTutor purges only from its recycle bin. */
  async purgeSession(workspace: string, sessionId: string) {
    await this.api(`/api/sessions/${sessionId}`, { method: "DELETE", ws: workspace }).catch(() => undefined);
    await this.api(`/api/sessions/${sessionId}/purge`, { method: "DELETE", ws: workspace }).catch(() => undefined);
    // With the recycle bin off, the first call is already permanent and the second is a 404. What matters is that it's gone.
    const left = await this.api(`/api/sessions/${sessionId}`, { ws: workspace }).then(() => "it is still there", (e: Error) => (/→ 404/.test(e.message) ? "" : e.message));
    if (left) throw new Error(`session ${sessionId} was not deleted: ${left}`);
  }

  /**
   * Runs one unified turn (protocol 2.0) and waits for it to finish. Retries turns that Claude's
   * safety classifier rejects. Those are intermittent false positives on security-heavy code reviews.
   */
  async runTurn(workspace: string | undefined, req: { capability: "chat" | "deep_question" | "mastery_path"; extra?: object; content: string; sessionId?: string; config?: object; onSession?: (id: string) => void }): Promise<TurnResult> {
    for (let attempt = 1; ; attempt++) {
      try { return await this.runTurnOnce(workspace, req); } catch (e) {
        const msg = (e as Error).message;
        // DeepTutor says "done" slightly before the session takes its next turn; nothing has started, so asking again is safe.
        if (e instanceof Busy && attempt <= 12) { await new Promise((r) => setTimeout(r, Math.min(250 * attempt, 1500))); continue; }
        if (attempt >= 3 || !/safeguards|safety classifier/i.test(msg)) throw e;
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
  }

  private runTurnOnce(workspace: string | undefined, req: { capability: "chat" | "deep_question" | "mastery_path"; extra?: object; content: string; sessionId?: string; config?: object; onSession?: (id: string) => void }): Promise<TurnResult> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl("/ws", workspace));
      const out: TurnResult = { sessionId: req.sessionId ?? "", turnId: "", text: "", qaPairs: [] };
      let settled = false, lastError = "";
      let idle: ReturnType<typeof setTimeout>;
      const finish = (err?: Error) => {
        if (settled) return; settled = true; clearTimeout(idle);
        try { ws.close(); } catch { /* already closed */ }
        if (err) reject(err); else resolve(out);
      };
      const arm = () => { clearTimeout(idle); idle = setTimeout(() => finish(new Error(`DeepTutor ${req.capability} turn went silent for ${TURN_IDLE_MS / 1000}s`)), TURN_IDLE_MS); };
      arm();
      ws.onopen = () => ws.send(JSON.stringify({ type: "start_turn", protocol_version: "2.0", content: req.content, capability: req.capability,
        knowledge_bases: [], tools: [], ...(req.sessionId ? { session_id: req.sessionId } : {}), ...(req.config ? { config: req.config } : {}), ...req.extra }));
      ws.onmessage = (m) => {
        arm();
        const e = JSON.parse(String(m.data));
        if (e.session_id && e.session_id !== out.sessionId) { out.sessionId = e.session_id; req.onSession?.(e.session_id); }
        if (e.turn_id) out.turnId = e.turn_id;
        if (req.capability === "mastery_path") {
          out.card = dig(e, "mastery_question") as MasteryCard | undefined ?? out.card;
          out.grade = dig(e, "mastery_grade") as MasteryGrade | undefined ?? out.grade;
        }
        if (e.type === "result") {
          const md = e.metadata ?? {};
          out.text = md.response ?? out.text;
          out.qaPairs = (md.summary?.results ?? []).map((r: { qa_pair: QaPair }) => r.qa_pair).filter(Boolean);
        }
        if (e.type === "protocol_error") {
          const why = `DeepTutor refused the ${req.capability} turn: ${e.message ?? e.error_code}`;
          return finish(e.retryable && e.error_code === "start_turn_rejected" ? new Busy(why) : new Error(why));
        }
        if (e.type === "error") lastError = String(e.content || JSON.stringify(e.metadata ?? {})).slice(0, 400);
        if (e.type === "done") {
          const status = e.metadata?.status;
          if (status && status !== "completed") finish(new Error(`DeepTutor ${req.capability} turn ${status}: ${lastError || "no detail"}`));
          else if (req.capability === "deep_question" && !out.qaPairs.length) finish(new Error(`DeepTutor produced no quiz: ${lastError || "empty result"}`));
          else finish();
        }
      };
      ws.onerror = () => finish(new Error(`cannot reach DeepTutor at ${this.o.apiUrl}`));
      ws.onclose = (ev) => finish(new Error(`DeepTutor closed the ${req.capability} turn before it finished (code ${ev.code})${lastError ? `: ${lastError}` : ""}`));
    });
  }


  /**
   * DeepTutor's AI judge (on your Claude subscription). Returns 1 / 0.5 / 0 from its structured verdict frame.
   * The prose is only feedback: it can quote the learner's own "✅", so it must never decide the score.
   */
  judge(workspace: string, q: QaPair, userAnswer: string): Promise<{ score: number; feedback: string }> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl("/ws/questions/judge", workspace));
      let text = "", verdict: { result?: string; final?: boolean; reason?: string } | undefined;
      const fail = (m: string) => { clearTimeout(timer); ws.close(); reject(new Error(m)); };
      const timer = setTimeout(() => fail("DeepTutor judge timed out"), 5 * 60_000);
      ws.onopen = () => ws.send(JSON.stringify({ question: q.question, question_type: q.question_type, options: q.options ?? null,
        correct_answer: q.correct_answer, explanation: q.explanation ?? "", user_answer: userAnswer, language: "en" }));
      ws.onmessage = (m) => {
        let e: { type?: string; content?: string; verdict?: typeof verdict };
        try { e = JSON.parse(String(m.data)); } catch { return fail("judge sent an unreadable frame"); }
        if (e.type === "text") text += e.content;
        if (e.type === "verdict") verdict = e.verdict;
        if (e.type === "error") fail(`judge: ${e.content}`);
        if (e.type === "done") {
          const score = { correct: 1, partial: 0.5, incorrect: 0 }[verdict?.result ?? ""];
          // Ungraded or unsure: let the caller's fallback grader decide.
          if (score === undefined || !verdict?.final) return fail(`judge gave no final verdict (${verdict?.reason ?? verdict?.result ?? "none sent"})`);
          clearTimeout(timer); ws.close();
          resolve({ score, feedback: cleanVerdict(text.trim().split("\n").find((l) => l.trim()) ?? "").slice(0, 300) });
        }
      };
      ws.onerror = () => { clearTimeout(timer); reject(new Error("cannot reach DeepTutor judge")); };
      // Settled promises ignore later rejects, so this only fires when the socket drops before "done".
      ws.onclose = () => { clearTimeout(timer); reject(new Error("DeepTutor judge closed before giving a verdict")); };
    });
  }

  chatLink(workspace: string, sessionId: string) {
    return `${this.o.uiUrl.replace(/\/+$/, "")}/chat/${sessionId}?dt_workspace=${workspace}`;
  }
}

export interface QuizResultItem {
  question_id: string; question: string; question_type: string; options: Record<string, string>;
  user_answer: string; correct_answer: string; explanation: string; difficulty: string; is_correct: boolean;
}

/** Records quiz answers in DeepTutor's question notebook, the same call its own QuizViewer makes. */
export async function recordQuizResults(dt: DeepTutor, workspace: string, sessionId: string, turnId: string, answers: QuizResultItem[]) {
  const res = await fetch(`${dt.o.apiUrl}/api/sessions/${sessionId}/quiz-results`, {
    method: "POST", body: JSON.stringify({ answers, turn_id: turnId }),
    headers: { "content-type": "application/json", "x-deeptutor-workspace": workspace, ...(dt.o.token ? { authorization: `Bearer ${dt.o.token}` } : {}) },
  });
  if (!res.ok) throw new Error(`DeepTutor quiz-results → ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as { recorded: boolean; notebook_count: number };
}

/** "❌ **Incorrect** (not yet attempted): The answer…" → "The answer…". The page shows its own verdict icon. */
export function cleanVerdict(line: string): string {
  return line.replace(/\*\*/g, "").replace(/^\s*[✅⚠️❌\uFE0F]+\s*/u, "")
    .replace(/^(correct|incorrect|partially correct|partly correct)\b\s*(\([^)]*\))?\s*[:.\-–—]?\s*/i, "").trim();
}

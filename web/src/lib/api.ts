/** The App's JSON view of one check (src/app/server.ts publicView). Answer keys never reach the browser. */
export type GateStatus = "analyzing" | "owed" | "satisfied" | "passed" | "not_applicable" | "superseded" | "error";
export type WorkStatus = "none" | "generating" | "ready" | "grading" | "error";
export type Kind = "mcq" | "explain" | "debug";

export interface Topic {
  id: string; title: string; summary: string; isNew?: boolean;
  owed: boolean; passedHere: boolean; required: boolean; known: boolean;
  knownLevel?: string; passedAt?: string; where?: string; refresher: boolean; lapsed: boolean;
}
export interface Question { id: string; conceptId: string; conceptTitle: string; kind: Kind; promptHtml: string; choices?: string[] }
export interface OpenAttempt {
  n: number; source: string; startedAt?: string; deadline?: string;
  count: number; kinds: Partial<Record<Kind, number>>; topics: string[];
  draft: Record<string, string | number>; questions: Question[];
}
export interface Result { promptHtml: string; conceptTitle: string; kind: Kind; answer: string; score: number; feedback: string }
export interface Attempt {
  n: number; score: number; passed: boolean; source: string; startedAt?: string; submittedAt?: string; autoSubmitted: boolean;
  shortConcepts?: string[]; remedialHtml?: string; remedialError?: string; results: Result[];
}
export interface GateView {
  id: string; repo: string; pr: number; title: string; author: string; headSha: string;
  status: GateStatus; reason?: string; error?: string;
  level: string; levelReason: string; levelDescription: string; passMark: number; localhost: boolean;
  learnerLink?: string; deeptutor?: string; now: string; timeLimitMin: number; minChars: number;
  scope: { paths: string[]; ignorePaths: string[]; files: string[]; skipped: string[] };
  concepts: Topic[];
  course: { status: WorkStatus; error?: string; lessons: { title: string; html: string }[] };
  exam: { status: WorkStatus; activity?: string; error?: string; practice: boolean; open: OpenAttempt | null; history: Attempt[] };
}

export const gateId = () => location.pathname.match(/\/g\/([0-9a-f]{24})/)?.[1] ?? new URLSearchParams(location.search).get("g") ?? "";

const base = () => `/api/g/${gateId()}`;

export async function fetchGate(): Promise<GateView> {
  const r = await fetch(base(), { cache: "no-store" });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
  return r.json();
}

export async function post<T = unknown>(what: "course" | "exam" | "begin" | "answers" | "submit", body: unknown = {}): Promise<T> {
  const r = await fetch(`${base()}/${what}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
  return data as T;
}

export const pct = (n: number | undefined) => `${Math.round((n ?? 0) * 100)}%`;
export const prUrl = (g: Pick<GateView, "repo" | "pr">) => `https://github.com/${g.repo}/pull/${g.pr}`;
export const kindLabel: Record<Kind, string> = { mcq: "Multiple choice", explain: "Written answer", debug: "Debugging" };

/** Strips a grader's emoji verdict prefix ("❌ Incorrect (…):") from older stored feedback. */
export const cleanFeedback = (f: string) => f.replace(/\*\*/g, "").replace(/^\s*[✅⚠️❌\uFE0F]+\s*/u, "")
  .replace(/^(correct|incorrect|partially correct|partly correct)\b\s*(\([^)]*\))?\s*[:.\-–—]?\s*/i, "").replace(/`/g, "").trim();

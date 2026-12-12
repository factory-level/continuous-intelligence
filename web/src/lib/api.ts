/** The App's JSON view of one check (src/app/server.ts publicView). Answer keys never reach the browser. */
export type GateStatus = "analyzing" | "owed" | "satisfied" | "passed" | "not_applicable" | "superseded" | "error" | "deferred" | "blocked";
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
/** A weekly review's debt (src/app/server.ts reviewView). */
export interface ReviewItem { concept: string; title: string; repo: string; pr: number; accruedAt: string; dueDate: string; blockAt: string; overdue: boolean; attempts: number; ready: boolean }
export interface ReviewInfo {
  project: string; learner: string; open: number; maxDebt: number; overdue: number; overCap: boolean; blocked: boolean;
  oldest?: string; nextDue?: string; dueSoon: number; blocksAt?: string; warn: boolean;
  freezes: number; freezesUsed: { at: string; days: number }[]; reviewDay: number; timezone: string;
  rechecks: string[]; items: ReviewItem[]; paid: number;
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
  /** Set on the weekly review page. */
  review?: ReviewInfo;
}

export const gateId = () => location.pathname.match(/\/g\/([0-9a-f]{24})/)?.[1] ?? new URLSearchParams(location.search).get("g") ?? "";

/** /review/<project> is a learner's weekly review; /g/<id> is one pull request's check. */
export const reviewProject = () => { const m = location.pathname.match(/^\/review\/([^/]+)/); return m ? decodeURIComponent(m[1]) : undefined; };
const base = () => { const p = reviewProject(); return p !== undefined ? `/api/review/${encodeURIComponent(p)}` : `/api/g/${gateId()}`; };
const query = () => (reviewProject() !== undefined ? location.search : "");

export async function fetchGate(): Promise<GateView> {
  const r = await fetch(`${base()}${query()}`, { cache: "no-store" });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
  return r.json();
}

export async function post<T = unknown>(what: "course" | "exam" | "begin" | "answers" | "submit" | "freeze", body: unknown = {}): Promise<T> {
  const r = await fetch(`${base()}/${what}${query()}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
  return data as T;
}

export const pct = (n: number | undefined) => `${Math.round((n ?? 0) * 100)}%`;
export const prUrl = (g: Pick<GateView, "repo" | "pr">) => `https://github.com/${g.repo}/pull/${g.pr}`;
/** "Fri 12 Dec" for a YYYY-MM-DD review day. */
export const shortDate = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)).replace(",", "");
/** The calendar day before an instant (when it starts blocking) in a timezone, as "Fri 18 Dec". */
export const lastDayBefore = (iso: string, tz: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: tz }).format(new Date(Date.parse(iso) - 1)).replace(",", "");
export const kindLabel: Record<Kind, string> = { mcq: "Multiple choice", explain: "Written answer", debug: "Debugging" };

/** Strips a grader's emoji verdict prefix ("❌ Incorrect (…):") from older stored feedback. */
export const cleanFeedback = (f: string) => f.replace(/\*\*/g, "").replace(/^\s*[✅⚠️❌\uFE0F]+\s*/u, "")
  .replace(/^(correct|incorrect|partially correct|partly correct)\b\s*(\([^)]*\))?\s*[:.\-–—]?\s*/i, "").replace(/`/g, "").trim();

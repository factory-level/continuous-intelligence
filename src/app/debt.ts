/**
 * Weekly learning debt (docs/designs/github-app-gate.md, "Weekly learning debt").
 *
 * In weekly mode a PR never waits on an exam. Each concept its author still owes becomes one DEBT ITEM on the
 * PR's LEARNING PROJECT (policy `project`, default the repo). The author pays debt off in a weekly review.
 *
 *   accrued ──► due on the first review day ≥ minAgeDays later ──► (graceDays) ──► blocking
 *      └──(passed in a review)──► paid
 *
 * The project is BLOCKED for its learner while any open item is past due + grace, or while more than maxDebt
 * items are open. It unblocks by itself as soon as neither holds: debt does not have to reach zero.
 *
 * Storage: <home>/debt/<project-slug>/<learner>.json, written atomically like GateStore.
 */
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { AssessedLevel } from "../core/levels.js";
import { DEFAULT_CADENCE, type Cadence } from "../core/policy.js";
import type { Question } from "../providers/types.js";

export { DEFAULT_CADENCE, type Cadence };

export interface DebtItem {
  concept: string;
  title: string;
  summary: string;
  /** Where it accrued. */
  repo: string;
  pr: number;
  headSha: string;
  level: AssessedLevel;
  accruedAt: string;
  /** The review day (YYYY-MM-DD in the cadence's timezone) the item is due by, end of day. */
  dueDate: string;
  status: "open" | "paid";
  paidAt?: string;
  /** Review sessions that covered this item. */
  attempts: number;
  lastFailedAt?: string;
  /** Questions generated ahead of the review, so the session can start without waiting on DeepTutor. */
  questions?: Question[];
  questionsLevel?: AssessedLevel;
  questionsSource?: string;
  questionsError?: string;
}

export interface DebtFile {
  learner: string;
  project: string;
  items: DebtItem[];
  freezes: { balance: number; asOf: string; used: Array<{ at: string; days: number }> };
  /** The cadence from the policy of the latest PR that touched this project. */
  cadence?: Cadence;
  /** The review's exam record (a Gate in <home>/reviews). */
  reviewId?: string;
  /** Learner's last block state, so a sweep can tell when it flips. */
  blocked?: boolean;
}

export type NewItem = Omit<DebtItem, "dueDate" | "status" | "attempts">;

const DAY = 86_400_000;
const FREEZE_DAYS = 7;
const FOUR_WEEKS = 28 * DAY;

// ---------- calendar in a timezone ----------
const fmtCache = new Map<string, Intl.DateTimeFormat>();
function parts(t: number, tz: string) {
  let f = fmtCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); fmtCache.set(tz, f); }
  const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second) };
}
const ymd = (utcMs: number) => new Date(utcMs).toISOString().slice(0, 10);
const split = (date: string) => date.split("-").map(Number) as [number, number, number];
export const addDays = (date: string, n: number) => { const [y, m, d] = split(date); return ymd(Date.UTC(y, m - 1, d + n)); };
/** The calendar date of an instant, in a timezone. */
export function localDate(t: number, tz: string) { const p = parts(t, tz); return ymd(Date.UTC(p.y, p.m - 1, p.d)); }
/** Local time minus UTC at an instant, in ms. */
function offset(t: number, tz: string) { const p = parts(t, tz); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000; }
/** The instant a local calendar day begins in a timezone. */
export function zonedMidnight(date: string, tz: string) {
  const [y, m, d] = split(date);
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - offset(guess, tz);
  const o2 = offset(t, tz);
  if (guess - o2 !== t) t = guess - o2; // crossed a DST change
  return t;
}
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** The first review day at least minAgeDays after the item accrued: never the day of the merge, and a Thursday merge waits for the next Friday but one. */
export function dueDate(accruedMs: number, c: Cadence): string {
  const earliest = addDays(localDate(accruedMs, c.timezone), c.minAgeDays);
  return addDays(earliest, (c.reviewDay - weekday(earliest) + 7) % 7);
}

/** dueEnd: the end of the due review day. blockAt: when the item starts blocking (dueEnd + graceDays). */
export function instants(due: string, c: Cadence) {
  return { dueEnd: zonedMidnight(addDays(due, 1), c.timezone), blockAt: zonedMidnight(addDays(due, 1 + c.graceDays), c.timezone) };
}

/** "Fri 12 Dec" */
export function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).replace(",", "");
}

// ---------- the ledger of debt ----------
/** Adds one open item per concept; a concept that already has an open item is not added again. Returns what was added. */
export function accrue(f: DebtFile, items: NewItem[], c: Cadence): DebtItem[] {
  const added: DebtItem[] = [];
  for (const n of items) {
    if (f.items.some((i) => i.status === "open" && i.concept === n.concept)) continue;
    const item: DebtItem = { ...n, dueDate: dueDate(Date.parse(n.accruedAt), c), status: "open", attempts: 0 };
    f.items.push(item); added.push(item);
  }
  return added;
}

export const openItems = (f: DebtFile) => f.items.filter((i) => i.status === "open");

export interface Standing {
  open: number;
  maxDebt: number;
  /** Open items past due + grace. */
  overdue: number;
  overCap: boolean;
  blocked: boolean;
  /** Accrual time of the oldest item behind the block (or the oldest open item). */
  oldest?: string;
  /** Earliest due review day among open items, and how many are due on it. */
  nextDue?: string;
  dueSoon: number;
  /** When the earliest open item starts blocking. */
  blocksAt?: string;
  /** An open item is due within warnDays (or already due, inside its grace). */
  warn: boolean;
}

export function standing(f: DebtFile, c: Cadence, now: number): Standing {
  const open = openItems(f);
  const overdueItems = open.filter((i) => instants(i.dueDate, c).blockAt <= now);
  const overCap = open.length > c.maxDebt;
  const byAge = (xs: DebtItem[]) => xs.map((i) => i.accruedAt).sort()[0];
  const nextDue = open.map((i) => i.dueDate).sort()[0];
  const blockAt = open.map((i) => instants(i.dueDate, c).blockAt).sort((a, b) => a - b)[0];
  return {
    open: open.length, maxDebt: c.maxDebt, overdue: overdueItems.length, overCap, blocked: overdueItems.length > 0 || overCap,
    oldest: byAge(overdueItems.length ? overdueItems : open), nextDue, dueSoon: open.filter((i) => i.dueDate === nextDue).length,
    blocksAt: blockAt === undefined ? undefined : new Date(blockAt).toISOString(),
    warn: open.some((i) => instants(i.dueDate, c).dueEnd - now <= c.warnDays * DAY),
  };
}

// ---------- freezes ----------
/** 1 freeze per 4 weeks per project (freezesPerFourWeeks), banked up to maxFreezes. */
export function freezeBalance(f: DebtFile, c: Cadence, now: number) {
  const periods = Math.max(0, Math.floor((now - Date.parse(f.freezes.asOf)) / FOUR_WEEKS));
  return Math.min(c.maxFreezes, f.freezes.balance + periods * c.freezesPerFourWeeks);
}

/** Spends a freeze: every open item's due date moves back 7 days. False when none is left. */
export function useFreeze(f: DebtFile, c: Cadence, now: number): boolean {
  const balance = freezeBalance(f, c, now);
  if (balance < 1) return false;
  const periods = Math.max(0, Math.floor((now - Date.parse(f.freezes.asOf)) / FOUR_WEEKS));
  f.freezes.asOf = new Date(Date.parse(f.freezes.asOf) + periods * FOUR_WEEKS).toISOString();
  f.freezes.balance = balance - 1;
  f.freezes.used.push({ at: new Date(now).toISOString(), days: FREEZE_DAYS });
  for (const i of openItems(f)) i.dueDate = addDays(i.dueDate, FREEZE_DAYS);
  return true;
}

// ---------- the review session ----------
function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * One review session: the oldest open items first (at most maxNewPerSession), then spaced re-checks of concepts
 * already paid in this project that the ledger says are due, up to sessionSize. Shuffled, so repos interleave.
 */
export function selectSession(f: DebtFile, c: Cadence, dueRechecks: string[]) {
  const items = openItems(f).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.accruedAt.localeCompare(b.accruedAt))
    .slice(0, Math.min(c.maxNewPerSession, c.sessionSize));
  const taken = new Set(items.map((i) => i.concept));
  const rechecks = [...new Set(dueRechecks)].filter((id) => !taken.has(id)).slice(0, Math.max(0, c.sessionSize - items.length));
  return { items, rechecks, order: shuffle([...items.map((i) => i.concept), ...rechecks]) };
}

/** Concepts paid in this project before, oldest payment first: the pool for spaced re-checks. */
export function paidConcepts(f: DebtFile) {
  const open = new Set(openItems(f).map((i) => i.concept));
  return [...new Map(f.items.filter((i) => i.status === "paid" && !open.has(i.concept))
    .sort((a, b) => (a.paidAt ?? "").localeCompare(b.paidAt ?? "")).map((i) => [i.concept, i])).values()];
}

// ---------- allowed while blocked ----------
/** Hotfixes, reverts and docs-only changes merge even while the project is blocked (they still accrue debt). */
export function alwaysAllowed(pr: { labels: string[]; title: string; files: string[] }): string | undefined {
  const labels = pr.labels.map((l) => l.toLowerCase());
  if (labels.includes("hotfix")) return "it is labelled hotfix";
  if (labels.includes("revert")) return "it is labelled revert";
  if (pr.title.startsWith('Revert "')) return "it is a revert";
  if (pr.files.length && pr.files.every((f) => f.toLowerCase().endsWith(".md") || f.startsWith("docs/"))) return "it only changes docs";
  return undefined;
}

// ---------- storage ----------
export const projectSlug = (project: string) => project.replace(/[^\w.-]+/g, "_");
const learnerKey = (learner: string) => learner.toLowerCase().replace(/[^\w.-]+/g, "_");

export class DebtStore {
  private files = new Map<string, DebtFile>();
  constructor(readonly dir: string) {
    mkdirSync(dir, { recursive: true });
    for (const p of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      for (const f of readdirSync(join(dir, p.name)).filter((f) => f.endsWith(".json"))) {
        try { const d = JSON.parse(readFileSync(join(dir, p.name, f), "utf8")) as DebtFile; this.files.set(this.key(d.project, d.learner), d); } catch { /* skip corrupt */ }
      }
    }
  }
  private key = (project: string, learner: string) => `${projectSlug(project)}/${learnerKey(learner)}`;
  /** The learner's debt on a project; a new, empty file (not yet saved) when there is none. */
  load(project: string, learner: string, now = Date.now()): DebtFile {
    const k = this.key(project, learner);
    let f = this.files.get(k);
    if (!f) { f = { learner: learner.toLowerCase(), project, items: [], freezes: { balance: 1, asOf: new Date(now).toISOString(), used: [] } }; this.files.set(k, f); }
    return f;
  }
  find(project: string, learner: string) { return this.files.get(this.key(project, learner)); }
  all() { return [...this.files.values()]; }
  save(f: DebtFile) {
    const dir = join(this.dir, projectSlug(f.project));
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const file = join(dir, `${learnerKey(f.learner)}.json`);
    writeFileSync(`${file}.tmp`, JSON.stringify(f, null, 2));
    renameSync(`${file}.tmp`, file);
  }
}

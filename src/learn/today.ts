/** One short list of what's due, across DeepTutor topics and pull requests. */
import { join } from "node:path";
import { debtStatus, shortDate, type ProjectStatus } from "../app/debt.js";
import type { DeepTutorLedger, ProvenConcept } from "../app/ledger.js";
import { heldOut, pickForCheck, readRetention } from "../app/retention.js";
import { appHome } from "./home.js";
import { inbox } from "./inbox.js";
import type { Learn, Topic } from "./learn.js";

export interface Today {
  topics: Array<{ topic: Topic; due: number }>;
  /** Unfinished topics with nothing due: something to continue. */
  next?: Topic;
  rechecks: ProvenConcept[];
  debts: ProjectStatus[];
  inbox: number; suggested: number;
  /** Concepts ready for the monthly memory check. */
  check: number;
  problems: string[];
}

const DAY = 86_400_000;
export const owner = () => process.env.CI_APP_OWNER;

/** Proven concepts due for a re-check: forgotten ones first, then the most overdue. Skips the ones held out. */
export function dueRechecks(all: ProvenConcept[], learner: string, now = Date.now(), home = appHome()): ProvenConcept[] {
  const f = readRetention(home);
  return all.filter((c) => c.lapsed || ((c.dueAt ?? Infinity) * 1000 <= now && !heldOut(f, learner, c.conceptId, c.passedAt, now)))
    .sort((a, b) => Number(b.lapsed) - Number(a.lapsed) || (a.dueAt ?? 0) - (b.dueAt ?? 0));
}

export async function gather(learn: Learn, ledger: DeepTutorLedger, now = Date.now()): Promise<Today> {
  const problems: string[] = [];
  const attempt = async <T>(what: string, f: () => Promise<T> | T, none: T) => { try { return await f(); } catch (e) { problems.push(`${what}: ${(e as Error).message}`); return none; } };
  const login = owner();
  const [topics, proven, debts, box] = await Promise.all([
    attempt("topics", () => learn.list(), [] as Topic[]),
    attempt("proven concepts", () => (login ? ledger.all(login) : []), [] as ProvenConcept[]),
    attempt("weekly review", () => debtStatus(join(appHome(), "debt"), { now }).filter((r) => r.open && (!login || r.learner === login.toLowerCase())), [] as ProjectStatus[]),
    attempt("inbox", () => inbox(), []),
  ]);
  const f = await attempt("memory check", () => readRetention(appHome()), undefined);
  const lastCheck = Math.max(0, ...(f?.checks ?? []).map((c) => Date.parse(c.at)));
  const ready = f && now - lastCheck >= 28 * DAY ? pickForCheck(f, proven, now) : [];
  return {
    topics: topics.filter((t) => t.map.due_reviews).map((t) => ({ topic: t, due: t.map.due_reviews })),
    next: topics.find((t) => !t.map.due_reviews && t.map.counts.mastered < t.map.counts.total),
    rechecks: login ? dueRechecks(proven, login, now) : [], debts, inbox: box.length, suggested: box.filter((i) => i.from === "session").length,
    check: ready.length >= 4 ? ready.length : 0, problems,
  };
}

export const reviewLink = (project: string) => `${(process.env.CI_APP_URL ?? "http://127.0.0.1:7430").replace(/\/+$/, "")}/review/${encodeURIComponent(project)}`;
const n = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;

export function formatToday(t: Today, learn: Learn, cmd: string): string {
  const out: string[] = [];
  const due = t.topics.reduce((a, x) => a + x.due, 0);
  if (due || t.rechecks.length) {
    out.push(`Review now (about ${Math.max(2, 2 * Math.min(due + t.rechecks.length, 10))} min):  ${cmd} review`);
    for (const x of t.topics) out.push(`  ${x.topic.name}: ${n(x.due, "review")}\n    ${learn.link(x.topic)}`);
    if (t.rechecks.length) out.push(`  From your pull requests: ${t.rechecks.slice(0, 5).map((c) => c.title).join(", ")}${t.rechecks.length > 5 ? `, and ${t.rechecks.length - 5} more` : ""}`);
  }
  for (const d of t.debts) out.push(`${d.blocked ? "OVERDUE weekly review" : "Weekly review"}, ${d.project}: ${n(d.open, "concept")}${d.nextDue ? `, due ${shortDate(d.nextDue)}` : ""}\n    ${reviewLink(d.project)}`);
  if (t.check) out.push(`Monthly memory check (${n(t.check, "question")}):  ${cmd} check`);
  if (!out.length && !t.problems.length) out.push("Nothing is due.");
  if (t.next) out.push(`Continue: ${t.next.name}${t.next.next.knowledge_point_name ? ` (next: ${t.next.next.knowledge_point_name})` : ""}\n    ${learn.link(t.next)}`);
  if (t.inbox) out.push(`Inbox: ${n(t.inbox, "item")}${t.suggested ? `, ${t.suggested} suggested from your coding sessions` : ""}:  ${cmd} inbox`);
  for (const p of t.problems) out.push(`Could not check ${p}`);
  return out.join("\n");
}

/** The notification's text, or undefined when nothing needs doing. Counts only: it may pass through a push service. */
export function reminder(t: Today, now = Date.now()): string | undefined {
  const due = t.topics.reduce((a, x) => a + x.due, 0) + t.rechecks.length, bits: string[] = [];
  if (due) bits.push(`${n(due, "review")} due`);
  const soon = t.debts.filter((d) => d.blocked || (d.nextDue && Date.parse(d.nextDue) - now <= 2 * DAY));
  if (soon.length) bits.push(soon.some((d) => d.blocked) ? "weekly review overdue" : "weekly review due soon");
  if (t.check) bits.push("monthly memory check ready");
  if (t.problems.length) bits.push("some things could not be checked");
  return bits.length ? `${bits.join(", ")}. Run: learn today` : undefined;
}

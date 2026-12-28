/**
 * Does reviewing help you remember? Concepts you prove are split at random: one in four is left out of re-checks for
 * eight weeks. A monthly check then tests both groups, at least four weeks after you passed each concept.
 *
 * Groups are fixed when a concept is first passed and never depend on how you did, so they can be compared fairly.
 * Off until the learner turns it on: without the file, nothing is ever held out.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DAY = 86_400_000;
export const HOLD_ONE_IN = 4, HOLD_DAYS = 56, MIN_AGE_DAYS = 28, QUIET_DAYS = 7, ENOUGH = 15;

export interface CheckResult { concept: string; heldOut: boolean; passedAt: string; at: string; score: number; remembered: boolean }
export interface RetentionFile { startedAt: string; learner: string; checks: CheckResult[] }
export const retentionPath = (home: string) => join(home, "retention.json");
export function readRetention(home: string): RetentionFile | undefined {
  const f = retentionPath(home);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) as RetentionFile : undefined;
}

export const inHoldout = (learner: string, concept: string) =>
  createHash("sha256").update(`${learner.toLowerCase()}|${concept}`).digest().readUInt32BE(0) % HOLD_ONE_IN === 0;

/** Whether a concept must not be re-checked yet. */
export function heldOut(f: RetentionFile | undefined, learner: string, concept: string, passedAt: string | undefined, now: number): boolean {
  if (!f || !passedAt || learner.toLowerCase() !== f.learner.toLowerCase() || !inHoldout(learner, concept)) return false;
  const at = Date.parse(passedAt);
  return at >= Date.parse(f.startedAt) && now - at < HOLD_DAYS * DAY && !f.checks.some((c) => c.concept === concept);
}

/** Old enough, not tested here before, and not touched in the last week. Up to `each` per group, oldest first. */
export function pickForCheck<T extends { conceptId: string; passedAt?: string; lastEventAt?: number }>(f: RetentionFile, all: T[], now: number, each = 5): Array<T & { held: boolean }> {
  const ok = all.filter((c) => c.passedAt && Date.parse(c.passedAt) >= Date.parse(f.startedAt) && now - Date.parse(c.passedAt) >= MIN_AGE_DAYS * DAY
    && now - (c.lastEventAt ?? 0) * 1000 >= QUIET_DAYS * DAY && !f.checks.some((x) => x.concept === c.conceptId))
    .sort((a, b) => a.passedAt!.localeCompare(b.passedAt!)).map((c) => ({ ...c, held: inHoldout(f.learner, c.conceptId) }));
  return [...ok.filter((c) => c.held).slice(0, each), ...ok.filter((c) => !c.held).slice(0, each)];
}

export function formatRetention(f: RetentionFile): string {
  const line = (label: string, held: boolean) => { const xs = f.checks.filter((c) => c.heldOut === held), y = xs.filter((c) => c.remembered).length; return `  ${label.padEnd(18)} ${xs.length ? `${y} of ${xs.length} remembered (${Math.round((100 * y) / xs.length)}%)` : "none tested yet"}`; };
  const n = Math.min(...[true, false].map((h) => f.checks.filter((c) => c.heldOut === h).length));
  return ["Four weeks or more after you passed them:", line("with re-checks", false), line("without re-checks", true),
    n < ENOUGH ? `Too few to conclude anything: wait for at least ${ENOUGH} in each group.` : "This is a small sample of one person: trust a big gap, not a small one."].join("\n");
}

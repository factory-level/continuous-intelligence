import { existsSync, readFileSync } from "node:fs";
import { join, matchesGlob } from "node:path";
import { parse } from "yaml";
import { isLevel, type AssessedLevel, type Level } from "./levels.js";

export const STATE_DIR = ".continuous-intelligence";
export const POLICY_FILE = join(STATE_DIR, "policy.yml");

export interface Policy {
  allowExempt: boolean;
  defaultLevel?: Level;
  minExplanationChars: Partial<Record<AssessedLevel, number>>;
  /** Only changes to files matching one of these globs are examined (default: every file). */
  paths?: string[];
  /** Changes to files matching any of these globs are never examined. */
  ignorePaths?: string[];
  /** weekly (default): PRs merge freely and unlearned concepts become learning debt; per-pr: the exam blocks each PR. */
  gate?: GateMode;
  /** The learning project whose debt pool this repo's PRs feed (default: the repo's owner/name). */
  project?: string;
  /** Weekly-mode cadence; any field left out takes DEFAULT_CADENCE's value. */
  cadence?: Partial<Cadence>;
}

export type GateMode = "weekly" | "per-pr";

export interface Cadence {
  /** Weekday of the review, 0 = Sunday … 6 = Saturday (policy: `reviewDay: friday`). */
  reviewDay: number;
  /** IANA timezone in which days and the review day are counted. */
  timezone: string;
  /** An item is due on the first review day at least this many days after it accrued. */
  minAgeDays: number;
  /** Days past the end of the due review day before the project blocks. */
  graceDays: number;
  /** The project also blocks while more than this many items are open. */
  maxDebt: number;
  /** Most items in one review session (new debt plus re-checks). */
  sessionSize: number;
  /** Most debt items (new concepts) in one review session. */
  maxNewPerSession: number;
  freezesPerFourWeeks: number;
  maxFreezes: number;
  /** Success summaries warn when an item is due within this many days. */
  warnDays: number;
}

/** Defaults from the research (docs/designs/github-app-gate.md, "Weekly learning debt"). */
export const DEFAULT_CADENCE: Cadence = { reviewDay: 5, timezone: "UTC", minAgeDays: 2, graceDays: 7, maxDebt: 30, sessionSize: 12, maxNewPerSession: 8,
  freezesPerFourWeeks: 1, maxFreezes: 2, warnDays: 2 };

export const DEFAULT_POLICY: Policy = { allowExempt: false, minExplanationChars: {} };

export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
export const gateMode = (p: Pick<Policy, "gate">): GateMode => p.gate ?? "weekly";
export const projectOf = (p: Pick<Policy, "project">, repo: string) => p.project ?? repo;
export const cadenceOf = (p: Pick<Policy, "cadence">): Cadence => ({ ...DEFAULT_CADENCE, ...p.cadence });

function validTimezone(tz: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
}

export function parsePolicy(text: string): Policy {
  const raw = (parse(text) ?? {}) as Record<string, unknown>;
  const policy: Policy = { ...DEFAULT_POLICY, minExplanationChars: {} };
  if (typeof raw.allowExempt === "boolean") policy.allowExempt = raw.allowExempt;
  if (raw.defaultLevel !== undefined) {
    if (!isLevel(raw.defaultLevel)) throw new Error(`policy.defaultLevel is not a level: ${String(raw.defaultLevel)}`);
    policy.defaultLevel = raw.defaultLevel;
  }
  const min = raw.minExplanationChars;
  if (min && typeof min === "object") {
    for (const [k, v] of Object.entries(min)) {
      if (isLevel(k) && k !== "exempt" && typeof v === "number") policy.minExplanationChars[k] = v;
    }
  }
  for (const key of ["paths", "ignorePaths"] as const) {
    const v = raw[key];
    if (v === undefined || v === null) continue;
    const list = typeof v === "string" ? [v] : v;
    if (!Array.isArray(list) || list.some((x) => typeof x !== "string" || !x.trim())) throw new Error(`policy.${key} must be a glob or a list of globs`);
    if (list.length) policy[key] = list.map((x: string) => x.trim().replace(/^\.?\//, ""));
  }
  if (raw.gate !== undefined) {
    if (raw.gate !== "weekly" && raw.gate !== "per-pr") throw new Error(`policy.gate must be weekly or per-pr, not ${String(raw.gate)}`);
    policy.gate = raw.gate;
  }
  if (raw.project !== undefined && raw.project !== null) {
    if (typeof raw.project !== "string" || !raw.project.trim()) throw new Error("policy.project must be a non-empty name");
    policy.project = raw.project.trim();
  }
  const cadence: Partial<Cadence> = {};
  if (raw.reviewDay !== undefined) {
    const d = WEEKDAYS.indexOf(String(raw.reviewDay).toLowerCase());
    if (d < 0) throw new Error(`policy.reviewDay must be a weekday name, not ${String(raw.reviewDay)}`);
    cadence.reviewDay = d;
  }
  if (raw.timezone !== undefined) {
    if (typeof raw.timezone !== "string" || !validTimezone(raw.timezone)) throw new Error(`policy.timezone is not a known timezone: ${String(raw.timezone)}`);
    cadence.timezone = raw.timezone;
  }
  const counts: Array<[keyof Cadence, number]> = [["minAgeDays", 0], ["graceDays", 0], ["maxDebt", 1], ["sessionSize", 1], ["maxNewPerSession", 1],
    ["freezesPerFourWeeks", 0], ["maxFreezes", 0], ["warnDays", 0]];
  for (const [key, min] of counts) {
    const v = raw[key];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isInteger(v) || v < min) throw new Error(`policy.${key} must be a whole number of at least ${min}`);
    (cadence as Record<string, number>)[key] = v;
  }
  if (Object.keys(cadence).length) policy.cadence = cadence;
  return policy;
}

/** `**` also matches dotfiles and dot-directories (.github/…), which Node's matchesGlob skips by default. */
function globMatch(file: string, glob: string): boolean {
  if (matchesGlob(file, glob)) return true;
  if (!glob.includes("**")) return false;
  const hidden = file.split("/").map((seg) => seg.startsWith(".") ? `\u0000${seg.slice(1)}` : seg).join("/");
  return matchesGlob(hidden, glob);
}

/** Whether a changed file counts toward the exam under this policy. */
export function inScope(policy: Pick<Policy, "paths" | "ignorePaths">, file: string): boolean {
  // The gate's own settings are reviewed in the PR, not examined (or a policy change would need an exam on YAML).
  if (file === STATE_DIR || file.startsWith(`${STATE_DIR}/`)) return false;
  if (policy.paths?.length && !policy.paths.some((g) => globMatch(file, g))) return false;
  return !policy.ignorePaths?.some((g) => globMatch(file, g));
}

export const hasPathFilter = (p: Pick<Policy, "paths" | "ignorePaths">) => Boolean(p.paths?.length || p.ignorePaths?.length);

/** Keeps only the in-scope files' blocks of a unified diff (as GitHub's .diff returns it). */
export function filterDiff(diff: string, policy: Pick<Policy, "paths" | "ignorePaths">): { diff: string; files: string[]; skipped: string[] } {
  const blocks = diff.split(/^(?=diff --git )/m).filter((b) => b.startsWith("diff --git "));
  const files: string[] = [], skipped: string[] = [], kept: string[] = [];
  for (const b of blocks) {
    const head = b.slice(0, b.indexOf("\n") === -1 ? undefined : b.indexOf("\n"));
    const m = head.match(/^diff --git a\/(.+) b\/(.+)$/);
    const plus = b.match(/^\+\+\+ b\/(.+)$/m)?.[1], minus = b.match(/^--- a\/(.+)$/m)?.[1];
    const file = plus ?? minus ?? m?.[2] ?? head.slice(11);
    const old = minus ?? m?.[1];
    // A rename counts when either side is in scope, so moving code out of src/ is still examined.
    if (inScope(policy, file) || (old && old !== file && inScope(policy, old))) { files.push(file); kept.push(b); } else skipped.push(file);
  }
  if (!blocks.length) return { diff, files: [...diff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((x) => x[1]), skipped: [] };
  return { diff: kept.join(""), files, skipped };
}

export function loadPolicy(repoRoot: string): Policy {
  const path = join(repoRoot, POLICY_FILE);
  return existsSync(path) ? parsePolicy(readFileSync(path, "utf8")) : { ...DEFAULT_POLICY, minExplanationChars: {} };
}

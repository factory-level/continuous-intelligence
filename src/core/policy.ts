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
  /** Overrides from the policy's `weekly:` block; anything left out takes WEEKLY_DEFAULTS. */
  weekly?: Partial<Cadence>;
  /** Problems found in the policy (unknown keys, bad values). Each fell back to its default; shown on the check. */
  warnings?: string[];
}

export type GateMode = "weekly" | "per-pr";

/** Weekly-mode settings: the policy's `weekly:` block. Defaults in WEEKLY_DEFAULTS. */
export interface Cadence {
  /** Weekday of the review, 0 = Sunday … 6 = Saturday (in the policy, a name: `reviewDay: friday`). */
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
  /** Freezes earned per four weeks, per project. */
  freezesPerFourWeeks: number;
  /** Most freezes that can be banked. */
  maxFreezes: number;
  /** Days a freeze pushes every open item's due date back. */
  freezeDays: number;
  /** Success summaries warn when an item is due within this many days. */
  warnWithinDays: number;
  /** Questions written ahead for each new debt item (at least one exam's worth at the item's level is always written). */
  questionsPerConcept: number;
  /** PR labels that merge even while the project is blocked. */
  allowedLabels: string[];
  /** PR title prefixes that merge even while blocked (GitHub's revert PRs start with `Revert "`). */
  allowedTitlePrefixes: string[];
  /** A PR whose changed files all match these globs is docs-only and merges even while blocked. */
  docsPaths: string[];
}

/**
 * Every weekly-mode number, in one place. Reasons (docs/designs/github-app-gate.md, "Weekly learning debt"):
 * the first review comes 2+ days after learning (spacing), weekly sessions of ≤12 items with ≤8 new ones (successive
 * relearning), a week's grace and a cap of 30 open items (an error budget), and banked freezes (emergency reserves).
 */
export const WEEKLY_DEFAULTS: Readonly<Cadence> = Object.freeze({
  reviewDay: 5, timezone: "UTC", minAgeDays: 2, graceDays: 7, maxDebt: 30, sessionSize: 12, maxNewPerSession: 8,
  freezesPerFourWeeks: 1, maxFreezes: 2, freezeDays: 7, warnWithinDays: 2, questionsPerConcept: 3,
  allowedLabels: ["hotfix", "revert"], allowedTitlePrefixes: ['Revert "'], docsPaths: ["**/*.md", "*.md", "docs/**"],
});

export const DEFAULT_POLICY: Policy = { allowExempt: false, minExplanationChars: {} };

export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
export const gateMode = (p: Pick<Policy, "gate">): GateMode => p.gate ?? "weekly";
export const projectOf = (p: Pick<Policy, "project">, repo: string) => p.project ?? repo;
export const cadenceOf = (p: Pick<Policy, "weekly">): Cadence => ({ ...WEEKLY_DEFAULTS, ...p.weekly });

/** The settings that differ between two cadences, as "key a → b". */
export function cadenceDiff(a: Cadence, b: Cadence): string[] {
  const show = (k: keyof Cadence, v: unknown) => k === "reviewDay" ? WEEKDAYS[v as number] : Array.isArray(v) ? v.join(", ") : String(v);
  return (Object.keys(WEEKLY_DEFAULTS) as Array<keyof Cadence>).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) => `${k} ${show(k, a[k])} → ${show(k, b[k])}`);
}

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
  const warnings: string[] = [];
  if (raw.gate !== undefined) {
    if (raw.gate === "weekly" || raw.gate === "per-pr") policy.gate = raw.gate;
    else warnings.push(`gate: must be weekly or per-pr, not "${String(raw.gate)}"; using weekly`);
  }
  if (raw.project !== undefined && raw.project !== null) {
    if (typeof raw.project === "string" && raw.project.trim()) policy.project = raw.project.trim();
    else warnings.push("project: must be a non-empty name; using the repository's owner/name");
  }
  for (const k of Object.keys(WEEKLY_DEFAULTS)) {
    if (k in raw) warnings.push(`${k}: belongs under weekly:, so it was ignored`);
  }
  if (raw.weekly !== undefined && raw.weekly !== null) {
    if (typeof raw.weekly !== "object" || Array.isArray(raw.weekly)) warnings.push("weekly: must be a map of settings; using the defaults");
    else {
      const { values, warnings: w } = parseWeekly(raw.weekly as Record<string, unknown>);
      if (Object.keys(values).length) policy.weekly = values;
      warnings.push(...w);
    }
  }
  if (warnings.length) policy.warnings = warnings;
  return policy;
}

const COUNT_MIN: Partial<Record<keyof Cadence, number>> = { minAgeDays: 0, graceDays: 0, maxDebt: 1, sessionSize: 1, maxNewPerSession: 1,
  freezesPerFourWeeks: 0, maxFreezes: 0, freezeDays: 1, warnWithinDays: 0, questionsPerConcept: 1 };

/** Validates a `weekly:` block. A bad value or unknown key is reported and falls back to its default; it never throws. */
export function parseWeekly(raw: Record<string, unknown>): { values: Partial<Cadence>; warnings: string[] } {
  const values: Partial<Cadence> = {};
  const warnings: string[] = [];
  const fallback = (k: keyof Cadence) => { const v = WEEKLY_DEFAULTS[k]; return k === "reviewDay" ? WEEKDAYS[v as number] : Array.isArray(v) ? `[${v.join(", ")}]` : String(v); };
  for (const [k, v] of Object.entries(raw)) {
    if (!(k in WEEKLY_DEFAULTS)) { warnings.push(`weekly.${k}: unknown setting, ignored`); continue; }
    const key = k as keyof Cadence;
    const bad = (why: string) => warnings.push(`weekly.${key}: ${why}; using the default (${fallback(key)})`);
    if (key === "reviewDay") {
      const d = WEEKDAYS.indexOf(String(v).toLowerCase());
      if (d < 0) bad(`"${String(v)}" is not a weekday name`); else values.reviewDay = d;
    } else if (key === "timezone") {
      if (typeof v !== "string" || !validTimezone(v)) bad(`"${String(v)}" is not a known timezone`); else values.timezone = v;
    } else if (key === "allowedLabels" || key === "allowedTitlePrefixes" || key === "docsPaths") {
      const list = typeof v === "string" ? [v] : v;
      if (!Array.isArray(list) || list.some((x) => typeof x !== "string" || !x.trim())) bad("must be a string or a list of strings");
      else values[key] = list.map((x: string) => key === "allowedTitlePrefixes" ? x : x.trim());
    } else {
      const min = COUNT_MIN[key] ?? 0;
      if (typeof v !== "number" || !Number.isInteger(v) || v < min) bad(`must be a whole number of at least ${min}, not ${JSON.stringify(v)}`);
      else (values as Record<string, number>)[key] = v;
    }
  }
  return { values, warnings };
}

/** `**` also matches dotfiles and dot-directories (.github/…), which Node's matchesGlob skips by default. */
export function globMatch(file: string, glob: string): boolean {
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

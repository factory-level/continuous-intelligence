import { LEVEL_SPECS, isLevel, rank, type Level } from "./levels.js";
import type { Policy } from "./policy.js";
import { verifySignature, type AssessmentRecord } from "./record.js";
import type { BindingResult } from "./binding.js";

export type CheckName = "assessment" | "evidence";

export interface CheckInput {
  pr: number;
  labelLevel: Level | undefined;
  policy: Policy;
  record: AssessmentRecord | null;
  /** Problem parsing the record file, if any. */
  recordError?: string;
  secret: string;
  /** Lazily computed so tests and exempt PRs need no git. */
  binding: (codeCommit: string) => BindingResult;
}

export interface CheckResult {
  ok: boolean;
  /** Final line shown in the check summary. */
  summary: string;
  failures: string[];
  notes: string[];
  requiredLevel?: Level;
}

function requiredLevel(input: CheckInput): Level | undefined {
  return input.labelLevel ?? input.policy.defaultLevel;
}

function fail(summary: string, failures: string[], notes: string[], requiredLevel?: Level): CheckResult {
  return { ok: false, summary, failures, notes, requiredLevel };
}

/** Shared gate: required level, exemption and a trustworthy record. */
function preflight(input: CheckInput): CheckResult | { record: AssessmentRecord; level: Exclude<Level, "exempt"> } {
  const level = requiredLevel(input);
  const notes: string[] = [];
  if (!level) {
    return fail("No learning level", ["Add a label: learning:light, learning:medium, learning:comprehensive or learning:exempt."], notes);
  }
  notes.push(`Required level: ${level}${input.labelLevel ? " (from label)" : " (policy default)"}`);
  if (level === "exempt") {
    return input.policy.allowExempt
      ? { ok: true, summary: "Exempt by repository policy", failures: [], notes, requiredLevel: level }
      : fail("Exemption not permitted", ["learning:exempt is not allowed by .continuous-intelligence/policy.yml (allowExempt: false)."], notes, level);
  }
  if (input.recordError) return fail("Unreadable assessment record", [input.recordError], notes, level);
  if (!input.record) {
    return fail("Awaiting assessment", [`No assessment record for PR #${input.pr}. Run: continuous-intelligence assess --pr ${input.pr}`], notes, level);
  }
  const r = input.record;
  if (!verifySignature(r, input.secret)) {
    return fail("Record signature invalid", ["The assessment record was edited after signing, or was signed with a different secret."], notes, level);
  }
  return { record: r, level };
}

export function checkAssessment(input: CheckInput): CheckResult {
  const pre = preflight(input);
  if ("ok" in pre) return pre;
  const { record: r, level } = pre;
  const failures: string[] = [];
  const notes = [`Required level: ${level}`, `Learner: ${r.learner}`, `Provider: ${r.provider}`];

  if (r.pr !== input.pr) failures.push(`Record is for PR #${r.pr}, not #${input.pr}.`);
  if (!isLevel(r.level) || r.level === ("exempt" as string)) failures.push(`Record level "${String(r.level)}" is not an assessed level.`);
  else if (rank(r.level) < rank(level)) failures.push(`Assessed at ${r.level}, but this PR requires ${level}.`);

  const passMark = isLevel(r.level) && r.level !== ("exempt" as string) ? LEVEL_SPECS[r.level].passMark : 1;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  if (!r.passed || !(r.score >= passMark)) {
    failures.push(`Assessment not passed: scored ${pct(r.score)}, needs ${pct(passMark)}. Run: continuous-intelligence course --pr ${input.pr}, then reassess.`);
  }
  if (r.concepts.length === 0 && r.priorKnowledge.length === 0) failures.push("Record covers no concepts.");

  const binding = input.binding(r.codeCommit);
  if (!binding.ok) failures.push(`Stale assessment: ${binding.reason}`);
  else notes.push(`Bound to commit ${r.codeCommit.slice(0, 7)}`);

  return failures.length
    ? fail("Assessment requirement not met", failures, notes, level)
    : { ok: true, summary: `Passed ${r.level} assessment with ${pct(r.score)}`, failures, notes, requiredLevel: level };
}

export function checkEvidence(input: CheckInput): CheckResult {
  const pre = preflight(input);
  if ("ok" in pre) return pre;
  const { record: r, level } = pre;
  const failures: string[] = [];
  const notes = [`Required level: ${level}`];
  const min = input.policy.minExplanationChars[level] ?? LEVEL_SPECS[level].minExplanationChars;

  if (!r.passed) failures.push("No verified knowledge: the assessment has not been passed yet.");
  for (const concept of [...r.concepts, ...r.priorKnowledge]) {
    const ev = r.evidence.find((e) => e.concept === concept);
    if (!ev) { failures.push(`No Obsidian evidence for concept "${concept}".`); continue; }
    if (!/^[0-9a-f]{64}$/.test(ev.sha256)) failures.push(`Evidence for "${concept}" has no valid content hash.`);
    if (ev.chars < min) failures.push(`Explanation for "${concept}" is ${ev.chars} chars; ${level} requires ${min}.`);
    if (ev.source === "prior" && !r.priorKnowledge.includes(concept)) failures.push(`Evidence for "${concept}" claims prior knowledge but the record does not list it.`);
    notes.push(`${concept}: ${ev.notePath} (${ev.source}, ${ev.chars} chars)`);
  }
  return failures.length
    ? fail("Knowledge evidence incomplete", failures, notes, level)
    : { ok: true, summary: `Verified knowledge recorded for ${r.concepts.length + r.priorKnowledge.length} concept(s)`, failures, notes, requiredLevel: level };
}

export const CHECKS: Record<CheckName, (i: CheckInput) => CheckResult> = { assessment: checkAssessment, evidence: checkEvidence };

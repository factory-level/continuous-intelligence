/** Assessment rules shared by the CLI (`assess`) and the browser tutor. */
import { LEVEL_SPECS, type AssessedLevel } from "./levels.js";
import type { Policy } from "./policy.js";
import { sha256, signRecord, type AssessmentRecord, type Evidence } from "./record.js";
import { priorEvidence, writeConceptNote } from "./obsidian.js";
import type { Concept, Provider, Question } from "../providers/types.js";

export interface GradedAnswer {
  question: Question;
  /** Human-readable answer (choice text for MCQ). */
  answer: string;
  score: number;
  feedback: string;
}

export interface Outcome {
  score: number;
  passed: boolean;
  passMark: number;
  minChars: number;
  /** Concepts whose written explanation is below the level minimum. */
  shortConcepts: string[];
  explanations: Map<string, string>;
  misses: GradedAnswer[];
}

export const minExplanationChars = (policy: Policy, level: AssessedLevel) =>
  policy.minExplanationChars[level] ?? LEVEL_SPECS[level].minExplanationChars;

/** Splits concepts into ones to assess and ones already demonstrated in the vault. */
export function planConcepts(vault: string | undefined, concepts: Concept[], level: AssessedLevel, minChars: number) {
  const toAssess: Concept[] = [];
  const priorKnowledge: string[] = [];
  const evidence: Evidence[] = [];
  for (const c of concepts.slice(0, LEVEL_SPECS[level].maxConcepts)) {
    const prior = vault ? priorEvidence(vault, c.id, level, minChars) : null;
    if (prior) { priorKnowledge.push(c.id); evidence.push({ concept: c.id, source: "prior", ...prior }); }
    else toAssess.push(c);
  }
  return { toAssess, priorKnowledge, priorEvidence: evidence };
}

export async function gradeOne(provider: Provider, q: Question, raw: unknown): Promise<GradedAnswer> {
  if (q.kind === "mcq") {
    const idx = Number(raw);
    const ok = Number.isInteger(idx) && idx === q.answerIndex;
    return { question: q, answer: q.choices?.[idx] ?? String(raw ?? ""), score: ok ? 1 : 0,
      feedback: ok ? "Correct." : `Incorrect. Correct answer: ${q.choices?.[q.answerIndex!]}` };
  }
  const answer = String(raw ?? "").trim();
  if (!answer) return { question: q, answer, score: 0, feedback: "No answer given." };
  const g = await provider.gradeFreeText(q, answer);
  return { question: q, answer, score: Math.max(0, Math.min(1, g.score)), feedback: g.feedback };
}

export async function gradeAll(provider: Provider, questions: Question[], answers: Record<string, unknown>): Promise<GradedAnswer[]> {
  // Free-text grading may call Claude; run it concurrently.
  return Promise.all(questions.map((q) => gradeOne(provider, q, answers[q.id])));
}

export function evaluate(level: AssessedLevel, policy: Policy, toAssess: Concept[], graded: GradedAnswer[]): Outcome {
  const passMark = LEVEL_SPECS[level].passMark;
  const minChars = minExplanationChars(policy, level);
  const score = graded.length ? graded.reduce((s, r) => s + r.score, 0) / graded.length : 1;
  const explanations = new Map<string, string>();
  for (const r of graded) if (r.question.kind !== "mcq") {
    explanations.set(r.question.conceptId, [explanations.get(r.question.conceptId), r.answer].filter(Boolean).join("\n\n"));
  }
  const shortConcepts = toAssess.filter((c) => (explanations.get(c.id) ?? "").trim().length < minChars).map((c) => c.id);
  return { score, passed: score >= passMark && shortConcepts.length === 0, passMark, minChars, shortConcepts, explanations,
    misses: graded.filter((r) => r.score < 0.7) };
}

/** Writes Obsidian notes on a pass and returns the signed record (written for passes and fails alike). */
export function finalize(args: {
  /** Obsidian vault (deprecated). Without one, evidence points at `evidenceRef` (e.g. the DeepTutor session). */
  vault?: string;
  evidenceRef?: (conceptId: string) => string; pr: number; level: AssessedLevel; learner: string; codeCommit: string; provider: string; secret: string;
  toAssess: Concept[]; priorKnowledge: string[]; priorEvidence: Evidence[]; graded: GradedAnswer[]; outcome: Outcome;
}): AssessmentRecord {
  const { outcome: o } = args;
  const evidence: Evidence[] = [...args.priorEvidence];
  if (o.passed) {
    for (const c of args.toAssess) {
      const qa = args.graded.filter((r) => r.question.conceptId === c.id).map((r) => ({ q: r.question.prompt, a: r.answer, feedback: r.feedback }));
      const explanation = (o.explanations.get(c.id) ?? "").trim();
      evidence.push({ concept: c.id, source: "assessment", ...(args.vault
        ? writeConceptNote(args.vault, { concept: c, level: args.level, pr: args.pr, explanation, qa })
        : { notePath: args.evidenceRef?.(c.id) ?? "record", sha256: sha256(explanation), chars: explanation.length }) });
    }
  }
  return signRecord({
    version: 1, pr: args.pr, level: args.level, learner: args.learner, codeCommit: args.codeCommit,
    concepts: args.toAssess.map((c) => c.id), priorKnowledge: args.priorKnowledge,
    score: Math.round(o.score * 1000) / 1000, passed: o.passed, evidence: o.passed ? evidence : [],
    provider: args.provider, ts: new Date().toISOString(),
  }, args.secret);
}

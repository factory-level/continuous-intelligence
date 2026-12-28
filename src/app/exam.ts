/**
 * Exam generation.
 *
 * MimicExamService (spike 4: 10/10 runs, no refusals, exact count and type fidelity):
 *   1. `claude -p` writes a REFERENCE exam from the diff, shaped by LEVEL_SPECS (choice / written / coding).
 *   2. DeepTutor's deep_question MIMIC mode turns it into the real exam, in a hidden "ci: exam-forge" workspace.
 *      The reference is a pre-parsed paper (`<dir>/ref_questions.json`), so DeepTutor needs no PDF parser.
 *   3. The result is validated (count, types, valid choice keys). On any failure the exam falls back to the
 *      base provider's questions (`claude -p`), and the source is recorded.
 *   4. The generation session (it streams the answers in plain text) and the reference file are deleted.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { LEVEL_SPECS, type AssessedLevel } from "../core/levels.js";
import { CHOICE_RULES, clip, optionsGiveAway, runClaude } from "../providers/claude-cli.js";
import type { Concept, DiffInput, Provider, Question, QuestionKind } from "../providers/types.js";
import type { DeepTutor, QaPair } from "../tutor/deeptutor.js";

export interface Exam { questions: Question[]; source: string; note?: string }

export interface ExamService {
  name: string;
  generate(concepts: Concept[], level: AssessedLevel, input: DiffInput, exclude: string[]): Promise<Exam>;
}

export const providerExamService = (p: Provider): ExamService => ({
  name: p.name,
  async generate(concepts, level, input, exclude) {
    return { questions: await p.generateQuestions(concepts, level, input, exclude), source: p.name };
  },
});

type DtType = "choice" | "written" | "coding";
interface RefQuestion { conceptId: string; question_type: DtType; question_text: string; answer: string }

const KIND: Record<DtType, QuestionKind> = { choice: "mcq", written: "explain", coding: "debug" };
const refSchema = {
  type: "object", required: ["questions"],
  properties: { questions: { type: "array", items: { type: "object", required: ["conceptId", "question_type", "question_text", "answer"],
    properties: { conceptId: { type: "string" }, question_type: { enum: ["choice", "written", "coding"] }, question_text: { type: "string" }, answer: { type: "string" } } } } },
};

/** The exact sequence of (concept, type) slots the level requires. Mimic must reproduce it. */
export function examSlots(concepts: Concept[], level: AssessedLevel): Array<{ conceptId: string; type: DtType }> {
  const s = LEVEL_SPECS[level];
  return concepts.flatMap((c) => [
    ...Array.from({ length: s.mcq }, () => ({ conceptId: c.id, type: "choice" as const })),
    ...Array.from({ length: s.explain }, () => ({ conceptId: c.id, type: "written" as const })),
    ...Array.from({ length: s.debug }, () => ({ conceptId: c.id, type: "coding" as const })),
  ]);
}

/** Converts mimic output to the gate's Question shape, checking it against the slots. Throws on mismatch. */
export function fromQaPairs(qa: QaPair[], slots: Array<{ conceptId: string; type: DtType }>): Question[] {
  if (qa.length !== slots.length) throw new Error(`mimic returned ${qa.length} questions, expected ${slots.length}`);
  const counters = new Map<string, number>();
  return qa.map((q, i) => {
    const slot = slots[i];
    if (q.question_type !== slot.type) throw new Error(`question ${i + 1} is ${q.question_type}, expected ${slot.type}`);
    const kind = KIND[slot.type];
    const key = `${slot.conceptId}:${kind}`;
    const n = (counters.get(key) ?? 0) + 1; counters.set(key, n);
    const base = { id: `${key}${n}`, conceptId: slot.conceptId, kind, prompt: q.question };
    if (kind !== "mcq") return { ...base, rubric: [q.correct_answer, q.explanation].filter((x): x is string => !!x && !!x.trim()) };
    const keys = Object.keys(q.options ?? {}).sort();
    const answerIndex = keys.indexOf(q.correct_answer.trim());
    if (keys.length < 2 || answerIndex < 0) throw new Error(`question ${i + 1} has no valid answer key`);
    return { ...base, choices: keys.map((k) => q.options![k]), answerIndex };
  });
}

export class MimicExamService implements ExamService {
  name = "deeptutor-mimic";
  constructor(readonly dt: DeepTutor, readonly fallback: Provider, readonly log: (m: string) => void = () => {}) {}

  private forge() {
    return this.dt.ensureNamedWorkspace("ci: exam-forge", "_exam-forge",
      "Exam generation for continuous-intelligence. Holds answer keys while an exam is built; sessions are deleted afterwards. Not for learners.");
  }

  async reference(concepts: Concept[], level: AssessedLevel, input: DiffInput, exclude: string[]): Promise<RefQuestion[]> {
    const slots = examSlots(concepts, level);
    const res = (await runClaude(
      `Write a REFERENCE exam for the author of this pull request, at level "${level}" (${LEVEL_SPECS[level].description}). ` +
      `Another system will produce a fresh exam in the same style from it, so make each question specific to THIS diff.\n` +
      `Produce exactly these ${slots.length} questions, in this order:\n${slots.map((s, i) => `${i + 1}. conceptId "${s.conceptId}", question_type "${s.type}"`).join("\n")}\n` +
      `- "choice": include four options in the question text as "A) ... B) ... C) ... D) ...", exactly one correct; answer = the letter.\n` +
      `- "written": ask the author to explain a decision or behaviour in the diff; answer = the key points a good answer covers.\n` +
      `- "coding": describe a realistic failure in THIS code to diagnose and fix; answer = the diagnosis and the fix.\n${CHOICE_RULES}` +
      (exclude.length ? `This is a retake. Do not reuse or lightly reword these earlier questions:\n${exclude.map((p) => `- ${p.slice(0, 200)}`).join("\n")}\n` : "") +
      `\nCONCEPTS:\n${concepts.map((c) => `- ${c.id}: ${c.title}. ${c.summary}`).join("\n")}\n\nDIFF:\n${clip(input.diff)}`, refSchema)) as { questions: RefQuestion[] };
    const qs = res.questions;
    if (qs.length !== slots.length || qs.some((q, i) => q.question_type !== slots[i].type)) throw new Error("reference exam does not match the level's slots");
    return qs.map((q, i) => ({ ...q, conceptId: slots[i].conceptId }));
  }

  async generate(concepts: Concept[], level: AssessedLevel, input: DiffInput, exclude: string[]): Promise<Exam> {
    const slots = examSlots(concepts, level);
    const id = randomBytes(8).toString("hex");
    const hostDir = join(this.dt.o.workspaceHostDir, "ci", "_exam-forge", id);
    let forge = "";
    const sessions: string[] = []; // every attempt's session, including safety-classifier retries
    try {
      const ref = await this.reference(concepts, level, input, exclude);
      forge = await this.forge();
      mkdirSync(hostDir, { recursive: true, mode: 0o777 }); chmodSync(hostDir, 0o777);
      writeFileSync(join(hostDir, "ref_questions.json"), JSON.stringify({ questions: ref.map((q) => ({
        question_text: q.question_text, question_type: q.question_type, difficulty: q.question_type === "coding" ? "hard" : "medium", answer: q.answer })) }));
      const turn = await this.dt.runTurn(forge, { capability: "deep_question", 
        // DeepTutor only sees the paper otherwise, and invents details about code it hasn't read.
        content: "Mimic this exam paper, keeping every question about the same code. State only facts about the code that the paper or this diff supports.\n" +
          `${CHOICE_RULES}\nDIFF:\n${clip(input.diff)}`,
        config: { mode: "mimic", paper_path: `${this.dt.containerRoot()}/ci/_exam-forge/${id}`, max_questions: slots.length },
        onSession: (sid) => sessions.push(sid) });
      const questions = fromQaPairs(turn.qaPairs, slots);
      if (optionsGiveAway(questions)) throw new Error("the longest option was usually the right one");
      return { questions, source: this.name };
    } catch (e) {
      const note = `mimic exam failed (${(e as Error).message.slice(0, 160)}); used ${this.fallback.name} questions`;
      this.log(note);
      return { questions: await this.fallback.generateQuestions(concepts, level, input, exclude), source: this.fallback.name, note };
    } finally {
      rmSync(hostDir, { recursive: true, force: true });
      for (const sid of sessions) await this.dt.purgeSession(forge, sid).catch((e) => this.log(`could not purge exam session ${sid}: ${(e as Error).message}`));
    }
  }
}

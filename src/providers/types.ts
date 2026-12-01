import type { AssessedLevel } from "../core/levels.js";

export interface Concept {
  id: string;
  title: string;
  summary: string;
  /** Changed files where the concept appears. */
  files: string[];
}

export type QuestionKind = "mcq" | "explain" | "debug";

export interface Question {
  /** Stable id: `<conceptId>:<kind><n>`, used by --answers files. */
  id: string;
  conceptId: string;
  kind: QuestionKind;
  prompt: string;
  choices?: string[];
  answerIndex?: number;
  /** What a good free-text answer must cover (shown to graders, not learners). */
  rubric?: string[];
}

export interface Grade {
  score: number;
  feedback: string;
}

export interface DiffInput {
  diff: string;
  files: string[];
}

export interface Provider {
  name: string;
  extractConcepts(input: DiffInput): Promise<Concept[]>;
  generateQuestions(concepts: Concept[], level: AssessedLevel, input: DiffInput): Promise<Question[]>;
  gradeFreeText(question: Question, answer: string): Promise<Grade>;
  generateCourse(concepts: Concept[], misses: Array<{ question: Question; answer: string; feedback: string }>): Promise<string>;
}

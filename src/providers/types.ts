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

export interface Lesson {
  conceptId: string;
  title: string;
  markdown: string;
}

export interface Provider {
  name: string;
  extractConcepts(input: DiffInput): Promise<Concept[]>;
  /** Diff-grounded lessons, one per concept, studied before the assessment. */
  generateCoursework(concepts: Concept[], level: AssessedLevel, input: DiffInput): Promise<Lesson[]>;
  /** `exclude`: prompts already asked in earlier attempts, so retakes get fresh questions. */
  generateQuestions(concepts: Concept[], level: AssessedLevel, input: DiffInput, exclude?: string[]): Promise<Question[]>;
  gradeFreeText(question: Question, answer: string): Promise<Grade>;
  generateCourse(concepts: Concept[], misses: Array<{ question: Question; answer: string; feedback: string }>, input?: DiffInput): Promise<string>;
}

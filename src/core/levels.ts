export const LEVELS = ["exempt", "light", "medium", "comprehensive"] as const;
export type Level = (typeof LEVELS)[number];
export type AssessedLevel = Exclude<Level, "exempt">;

export interface LevelSpec {
  /** Multiple-choice questions per concept. */
  mcq: number;
  /** Free-text "explain the implementation" questions per concept. */
  explain: number;
  /** Debugging / practical exercises per concept. */
  debug: number;
  /** Minimum average score (0..1) to pass. */
  passMark: number;
  /** Minimum characters of the learner's own explanation recorded as evidence. */
  minExplanationChars: number;
  /** Maximum concepts assessed in one sitting. */
  maxConcepts: number;
  /** Exam time limit in minutes; the exam auto-submits when it runs out. */
  timeLimitMin: number;
  description: string;
}

export const LEVEL_SPECS: Record<AssessedLevel, LevelSpec> = {
  light: { mcq: 1, explain: 1, debug: 0, passMark: 0.7, minExplanationChars: 40, maxConcepts: 2, timeLimitMin: 10,
    description: "Basic conceptual understanding" },
  medium: { mcq: 2, explain: 1, debug: 0, passMark: 0.8, minExplanationChars: 120, maxConcepts: 3, timeLimitMin: 20,
    description: "Explain implementation and architectural decisions" },
  comprehensive: { mcq: 2, explain: 1, debug: 1, passMark: 0.85, minExplanationChars: 250, maxConcepts: 4, timeLimitMin: 30,
    description: "Deep understanding, debugging and practical exercises" },
};

export const LABEL_PREFIX = "learning:";

export function rank(level: Level): number {
  return LEVELS.indexOf(level);
}

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

/**
 * Reads the required level from PR label names. Exempt wins only when it is the sole
 * learning label; otherwise the strictest assessed level wins.
 */
export function levelFromLabels(labels: string[]): Level | undefined {
  const found = labels
    .filter((l) => l.startsWith(LABEL_PREFIX))
    .map((l) => l.slice(LABEL_PREFIX.length))
    .filter(isLevel);
  if (found.length === 0) return undefined;
  const assessed = found.filter((l) => l !== "exempt");
  if (assessed.length === 0) return "exempt";
  return assessed.reduce((a, b) => (rank(b) > rank(a) ? b : a));
}

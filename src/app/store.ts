import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GradedAnswer } from "../core/assessment.js";
import type { AssessedLevel, Level } from "../core/levels.js";
import type { Policy } from "../core/policy.js";
import type { Lesson, Question } from "../providers/types.js";
import type { DeepTutorState } from "../tutor/store.js";
import type { ConceptStatus } from "./ledger.js";
import type { ExtractedConcept } from "./registry.js";

/**
 * One gate per (repo, PR, head commit). A push makes a new gate and supersedes the old one.
 *
 *   analyzing ──► owed ──(exam passed)──► passed            check: action_required → success
 *       │           ▲
 *       │           └──(re-evaluate after a lapse / label raised)
 *       ├──► satisfied   (every concept already known)    check: success, exam optional practice
 *       ├──► not_applicable (bot, not the owner, exempt)  check: neutral
 *       └──► error       (re-run with "Re-evaluate")      check: action_required
 *   any ──► superseded   (a newer commit was pushed)
 *
 * Weekly mode (policy `gate: weekly`, the default) never uses owed/passed. Owed concepts become learning debt
 * on the project (src/app/debt.ts) instead:
 *   analyzing ──► deferred   (owed concepts added to the weekly review)   check: success
 *       ├──► satisfied       (nothing new to learn)                      check: success
 *       └──► blocked         (the project's weekly review is overdue)    check: action_required
 *   blocked ──(review taken or freeze used: nothing overdue)──► deferred / satisfied
 *
 * A weekly review is also stored as a Gate (in <home>/reviews, with `review` set), so it reuses the exam
 * machinery and the exam UI: owed = the session's concepts, status owed while there is debt to pay.
 */
export type GateStatus = "analyzing" | "owed" | "satisfied" | "passed" | "not_applicable" | "superseded" | "error" | "deferred" | "blocked";
export type WorkStatus = "none" | "generating" | "ready" | "grading" | "error";

export interface ExamAttempt {
  n: number;
  questions: Question[];
  source: string;
  note?: string;
  graded?: GradedAnswer[];
  score?: number;
  passed?: boolean;
  shortConcepts?: string[];
  remedial?: string;
  remedialError?: string;
  /** Set when the author presses Begin; questions are hidden until then. */
  startedAt?: string;
  /** startedAt + the level's time limit; the attempt auto-submits here. */
  deadline?: string;
  /** Answers saved as the author goes, graded if time runs out. */
  draft?: Record<string, unknown>;
  submittedAt?: string;
  autoSubmitted?: boolean;
}

export interface Gate {
  id: string;
  repo: string;
  installationId: number;
  pr: number;
  title: string;
  author: string;
  headSha: string;
  headRef: string;
  baseSha: string;
  labels: string[];
  level: Level;
  levelReason: string;
  policy: Policy;
  diff: string;
  files: string[];
  /** Changed files left out of the exam by the base policy's paths/ignorePaths. */
  skipped?: string[];
  checkRunId?: number;
  status: GateStatus;
  reason?: string;
  /** Why the gate is not_applicable; exempt and paths can change on re-sync, bot and owner can't. */
  notApplicableBy?: "exempt" | "paths" | "bot" | "owner";
  error?: string;
  concepts: ExtractedConcept[];
  known: ConceptStatus[];
  /**
   * The level's key concepts: the extractor's top N by importance (light 2, medium 3, comprehensive 4).
   * Fixed by the code, not by what you know, so identical code always demands the same concepts.
   */
  required: string[];
  /** Required concepts not yet proven: what the exam covers (empty when satisfied). */
  owed: string[];
  /** Level of the exam passed on this head (a later label raise re-opens the gate). */
  passedLevel?: AssessedLevel;
  course: { status: WorkStatus; lessons: Lesson[]; error?: string };
  exam: { status: WorkStatus; attempts: ExamAttempt[]; activity?: string; error?: string; practice?: boolean };
  dt?: DeepTutorState;
  /** The PR was closed or merged when last fetched (weekly re-checks skip it). */
  prClosed?: boolean;
  /** Weekly mode: the learning project this PR feeds. */
  project?: string;
  /** Weekly mode: what this PR added to the project's debt, and why it may merge while the project is blocked. */
  debt?: { project: string; added: string[]; allowedBy?: string;
    /** This repo's weekly settings differ from the ones last seen for the project (from another repo's policy, or an older one). */
    settingsChanged?: { from?: string; changes: string[] } };
  /** Set on weekly review records only (stored apart from PR gates). */
  review?: { project: string; learner: string; rechecks: string[] };
  createdAt: string;
  updatedAt: string;
}

export const assessedLevel = (g: Gate): AssessedLevel => (g.level === "exempt" ? "light" : g.level);

export class GateStore {
  private gates = new Map<string, Gate>();
  constructor(readonly dir: string) {
    mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      try { const g = JSON.parse(readFileSync(join(dir, f), "utf8")) as Gate; this.gates.set(g.id, g); } catch { /* skip corrupt */ }
    }
  }
  static newId() { return randomBytes(12).toString("hex"); }
  get(id: string) { return this.gates.get(id); }
  all() { return [...this.gates.values()]; }
  find(repo: string, pr: number, headSha: string) { return this.all().find((g) => g.repo === repo && g.pr === pr && g.headSha === headSha); }
  forPr(repo: string, pr: number) { return this.all().filter((g) => g.repo === repo && g.pr === pr); }
  save(g: Gate) {
    g.updatedAt = new Date().toISOString();
    this.gates.set(g.id, g);
    const file = join(this.dir, `${g.id}.json`);
    writeFileSync(`${file}.tmp`, JSON.stringify(g, null, 2));
    renameSync(`${file}.tmp`, file);
  }
}

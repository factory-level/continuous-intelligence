import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GradedAnswer } from "../core/assessment.js";
import type { AssessmentRecord, Evidence } from "../core/record.js";
import type { SessionPayload } from "../core/session.js";
import type { Concept, Lesson, Question } from "../providers/types.js";

export interface Attempt {
  n: number;
  questions: Question[];
  graded?: GradedAnswer[];
  score?: number;
  passed?: boolean;
  shortConcepts?: string[];
  /** Remedial course written after a failed attempt (Markdown). */
  remedial?: string;
  remedialPath?: string;
}

export type SessionStatus = "generating" | "ready" | "grading" | "passed" | "error";

export interface PushResult { ok: boolean; message: string; commit?: string; recordJson?: string }

/** Where this PR's lessons and learning record live in the shared DeepTutor instance. */
export interface DeepTutorState {
  workspace: string;
  sessionId: string;
  link: string;
}

export interface Session {
  id: string;
  payload: SessionPayload;
  status: SessionStatus;
  /** What the tutor is doing right now, shown while generating/grading. */
  activity?: string;
  error?: string;
  concepts: Concept[];
  toAssess: Concept[];
  priorKnowledge: string[];
  priorEvidence: Evidence[];
  lessons: Lesson[];
  attempts: Attempt[];
  record?: AssessmentRecord;
  push?: PushResult;
  provider: string;
  /** Present when DeepTutor is the tutor backend. */
  dt?: DeepTutorState;
  createdAt: string;
  updatedAt: string;
}

export class SessionStore {
  private cache = new Map<string, Session>();
  constructor(readonly dir: string) {
    mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      try {
        const s = JSON.parse(readFileSync(join(dir, f), "utf8")) as Session;
        // A restart interrupts in-flight work; surface it instead of spinning forever.
        if (s.status === "generating" || s.status === "grading") { s.status = "error"; s.error = "The tutor restarted during this step. Re-run the PR checks to regenerate."; }
        this.cache.set(s.id, s);
      } catch { /* ignore corrupt files */ }
    }
  }
  get(id: string) { return this.cache.get(id); }
  list() { return [...this.cache.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }
  save(s: Session) {
    s.updatedAt = new Date().toISOString();
    this.cache.set(s.id, s);
    const file = join(this.dir, `${s.id}.json`);
    writeFileSync(`${file}.tmp`, JSON.stringify(s, null, 2));
    renameSync(`${file}.tmp`, file);
  }
  has(id: string) { return this.cache.has(id) || existsSync(join(this.dir, `${id}.json`)); }
}

/**
 * The knowledge ledger: what each learner has already proven, across every repo.
 *
 * Rule (b), "proven, then refresh" (docs/designs/github-app-gate.md):
 *   - A concept is KNOWN once it was passed at the required level or higher.
 *   - Past its DeepTutor review date it stays known, but a REFRESHER is offered.
 *   - A recorded lapse (rated "again" in DeepTutor Practice and not recovered since) makes it OWED again.
 *
 * DeepTutorLedger keeps this in ONE learner workspace in DeepTutor (spikes 1-2):
 *   - each pass is a question-bank entry with knowledge_point_id = concept, difficulty = level, material_id = repo
 *   - a "good" Practice review on each pass entry starts DeepTutor's spaced-repetition schedule
 *   - every exam answer is also recorded, so mistakes land in DeepTutor's Practice queue
 */
import { createHash } from "node:crypto";
import type { GradedAnswer } from "../core/assessment.js";
import { rank, type AssessedLevel } from "../core/levels.js";
import type { DeepTutor, NotebookItem, PracticeState } from "../tutor/deeptutor.js";

export interface ConceptStatus {
  conceptId: string;
  known: boolean;
  /** Highest level proven. */
  level?: AssessedLevel;
  passedAt?: string;
  /** Where it was proven, e.g. "example/demo-app#7". */
  where?: string;
  /** Unix seconds when DeepTutor next wants it reviewed. */
  dueAt?: number;
  refresher: boolean;
  lapsed: boolean;
}

/** Everything known about one proven concept, enough to re-check it. */
export interface ProvenConcept extends ConceptStatus { title: string; summary: string; repo: string; pr: number; headSha: string; lastEventAt: number }

export interface PassContext { repo: string; pr: number; headSha: string }

export interface Ledger {
  name: string;
  lookup(learner: string, conceptIds: string[], level: AssessedLevel): Promise<Map<string, ConceptStatus>>;
  recordPass(learner: string, ctx: PassContext, concepts: Array<{ id: string; title: string; summary: string }>, level: AssessedLevel, score: number): Promise<void>;
  recordAnswers(learner: string, ctx: PassContext, attempt: number, graded: GradedAnswer[], level: AssessedLevel): Promise<void>;
  /** A missed re-check: the concept is owed again until it is next passed. */
  recordLapse(learner: string, conceptId: string): Promise<void>;
  /** Where the learner can browse their record. */
  link?(learner: string): Promise<string | undefined>;
}

const LEVELS: AssessedLevel[] = ["light", "medium", "comprehensive"];
const asLevel = (s: string): AssessedLevel | undefined => (LEVELS as string[]).includes(s) ? (s as AssessedLevel) : undefined;
const PASS_PREFIX = "ci-pass:";

interface PassRecord {
  conceptId: string; level: AssessedLevel; at: number; where: string; dueAt?: number; lapsed: boolean;
  /** Last activity on this pass (its latest Practice review, else when it was passed). */
  lastEventAt?: number;
}

/** Applies rule (b) to a concept's pass records. */
export function statusFrom(conceptId: string, passes: PassRecord[], level: AssessedLevel, now = Date.now() / 1000): ConceptStatus {
  const qualifying = passes.filter((p) => rank(p.level) >= rank(level));
  const live = qualifying.filter((p) => !p.lapsed);
  // The most recent event decides: a lapse after the latest pass or good review means it's owed again.
  const latest = qualifying.reduce<PassRecord | undefined>((a, b) => (!a || (b.lastEventAt ?? b.at) > (a.lastEventAt ?? a.at) ? b : a), undefined);
  if (!live.length || latest?.lapsed) {
    return { conceptId, known: false, refresher: false, lapsed: qualifying.length > 0 };
  }
  const best = live.reduce((a, b) => (rank(b.level) > rank(a.level) || (b.level === a.level && b.at > a.at) ? b : a));
  const dueAt = Math.max(...live.map((p) => p.dueAt ?? p.at + 3 * 86400));
  return { conceptId, known: true, level: best.level, passedAt: new Date(best.at * 1000).toISOString(), where: best.where,
    dueAt, refresher: dueAt <= now, lapsed: false };
}

/** In-memory ledger for tests and offline runs. */
export class MemoryLedger implements Ledger {
  name = "memory";
  passes = new Map<string, PassRecord[]>();
  answers: Array<{ learner: string; ctx: PassContext; attempt: number; graded: GradedAnswer[] }> = [];
  private key = (learner: string, c: string) => `${learner.toLowerCase()}|${c}`;
  async lookup(learner: string, ids: string[], level: AssessedLevel) {
    return new Map(ids.map((id) => [id, statusFrom(id, this.passes.get(this.key(learner, id)) ?? [], level)]));
  }
  async recordPass(learner: string, ctx: PassContext, concepts: Array<{ id: string }>, level: AssessedLevel) {
    const at = Date.now() / 1000;
    for (const c of concepts) {
      const k = this.key(learner, c.id);
      // Like DeepTutor, passing in the same place again updates that record.
      const others = (this.passes.get(k) ?? []).filter((p) => p.where !== `${ctx.repo}#${ctx.pr}` || p.level !== level);
      this.passes.set(k, [...others, { conceptId: c.id, level, at, where: `${ctx.repo}#${ctx.pr}`, dueAt: at + 3 * 86400, lapsed: false }]);
    }
  }
  async recordLapse(learner: string, conceptId: string) { this.tweak(learner, conceptId, (p) => { p.lapsed = true; p.lastEventAt = Date.now() / 1000; }); }
  async recordAnswers(learner: string, ctx: PassContext, attempt: number, graded: GradedAnswer[]) { this.answers.push({ learner, ctx, attempt, graded }); }
  /** Test hook: simulate a lapse or an overdue review. */
  tweak(learner: string, conceptId: string, fn: (p: PassRecord) => void) { for (const p of this.passes.get(this.key(learner, conceptId)) ?? []) fn(p); }
}

const lapsedState = (s?: PracticeState | null) => !!s && (s.lapses ?? 0) > 0 && (s.streak ?? 0) === 0 && s.review_count > 0;

const passRecord = (id: string, i: NotebookItem): PassRecord => ({ conceptId: id, level: asLevel(i.difficulty) ?? "light", at: i.created_at, where: i.material_title,
  dueAt: i.practice?.due_at ?? undefined, lapsed: lapsedState(i.practice), lastEventAt: i.practice?.last_review_at ?? i.created_at });

export class DeepTutorLedger implements Ledger {
  name = "deeptutor";
  constructor(readonly dt: DeepTutor) {}

  workspace(learner: string) {
    const login = learner.toLowerCase();
    return this.dt.ensureNamedWorkspace(`ci: learner @${login}`, `_learner__${login.replace(/[^\w.-]+/g, "_")}`,
      `What @${login} has proven they understand, across every repository. Passed concepts are reviewed on DeepTutor's spaced-repetition schedule.`);
  }

  async link(learner: string) {
    return `${this.dt.o.uiUrl.replace(/\/+$/, "")}/?dt_workspace=${await this.workspace(learner)}`;
  }

  /** Every concept the learner has ever proven. Creates nothing. */
  async all(learner: string): Promise<ProvenConcept[]> {
    const { workspaces } = await this.dt.api<{ workspaces: Array<{ display_name: string; archived?: boolean; workspace_id: string }> }>("/api/settings/workspace/registrations");
    const ws = workspaces.find((w) => w.display_name === `ci: learner @${learner.toLowerCase()}` && !w.archived)?.workspace_id;
    if (!ws) return [];
    const byConcept = new Map<string, NotebookItem[]>();
    for (let offset = 0; ; offset += 200) {
      const page = await this.dt.listEntries(ws, { offset: String(offset), sort: "oldest", is_correct: "true" });
      for (const i of page) if (i.question_id.startsWith(PASS_PREFIX) && asLevel(i.difficulty)) byConcept.set(i.knowledge_point_id, [...(byConcept.get(i.knowledge_point_id) ?? []), i]);
      if (page.length < 200) break;
    }
    return [...byConcept].map(([id, items]) => {
      const passes = items.map((i) => passRecord(id, i)), last = items.at(-1)!;
      const ref = /^github:(.+)#(\d+)@(.*)$/.exec(last.origin_ref);
      return { ...statusFrom(id, passes, "light"), level: asLevel(last.difficulty), passedAt: new Date(Math.min(...items.map((i) => i.created_at)) * 1000).toISOString(),
        title: /^Proved "(.*)" at /.exec(last.question)?.[1] ?? id, summary: last.correct_answer ?? "", repo: ref?.[1] ?? last.material_id, pr: Number(ref?.[2] ?? 0), headSha: ref?.[3] ?? "",
        lastEventAt: Math.max(...passes.map((p) => p.lastEventAt ?? p.at)) };
    });
  }

  async lookup(learner: string, ids: string[], level: AssessedLevel) {
    const ws = await this.workspace(learner);
    const out = new Map<string, ConceptStatus>();
    await Promise.all(ids.map(async (id) => {
      const items = await this.dt.listEntries(ws, { knowledge_point_id: id });
      const passes: PassRecord[] = items.filter((i) => i.question_id.startsWith(PASS_PREFIX) && i.is_correct)
        .map((i) => passRecord(id, i))
        .filter((p) => asLevel(p.level));
      out.set(id, statusFrom(id, passes, level));
    }));
    return out;
  }

  async recordPass(learner: string, ctx: PassContext, concepts: Array<{ id: string; title: string; summary: string }>, level: AssessedLevel, score: number) {
    const ws = await this.workspace(learner);
    for (const c of concepts) {
      const entry = await this.dt.upsertEntry(ws, {
        origin_type: "external_import", origin_ref: `github:${ctx.repo}#${ctx.pr}@${ctx.headSha}`, turn_id: "",
        question_id: `${PASS_PREFIX}${c.id}|${level}`, question: `Proved "${c.title}" at ${level} level in ${ctx.repo}#${ctx.pr} (exam score ${Math.round(score * 100)}%).`,
        question_type: "written", correct_answer: c.summary, explanation: `Passed in ${ctx.repo}#${ctx.pr} at commit ${ctx.headSha.slice(0, 7)}.`,
        user_answer: "passed", is_correct: true, result: "correct", source: "import", assessment_type: "quiz",
        difficulty: level, knowledge_point_id: c.id, material_id: ctx.repo, material_title: `${ctx.repo}#${ctx.pr}`,
      });
      // The save's response leaves out the review state, so read it back from the listing.
      const saved = (await this.dt.listEntries(ws, { knowledge_point_id: c.id })).find((i) => i.id === entry.id);
      const state = saved?.practice ?? { version: 0, review_count: 0 } as PracticeState;
      // A re-check updates the same entry, so it must count as a review too, or the concept stays due (or lapsed) forever.
      // Passing early doesn't count: intervals should only grow after a real gap. The version keeps retries idempotent.
      if (!state.review_count || lapsedState(state) || (state.due_at ?? Infinity) <= Date.now() / 1000) {
        const rid = `ci-pass-${createHash("sha256").update(`${ws}|${entry.id}|${ctx.headSha}|${state.version ?? 0}`).digest("hex").slice(0, 32)}`;
        await this.dt.practiceReview(ws, entry.id, state.version ?? 0, "good", rid);
      }
    }
  }

  /** Every pass entry is marked, because the next pass may update any one of them. */
  async recordLapse(learner: string, conceptId: string) {
    const ws = await this.workspace(learner);
    for (const i of await this.dt.listEntries(ws, { knowledge_point_id: conceptId })) {
      if (!i.question_id.startsWith(PASS_PREFIX) || !i.is_correct || lapsedState(i.practice)) continue;
      const version = i.practice?.version ?? 0;
      await this.dt.practiceReview(ws, i.id, version, "again", `ci-lapse-${createHash("sha256").update(`${ws}|${i.id}|${version}`).digest("hex").slice(0, 32)}`);
    }
  }

  async recordAnswers(learner: string, ctx: PassContext, attempt: number, graded: GradedAnswer[], level: AssessedLevel) {
    const ws = await this.workspace(learner);
    const letters = "ABCDEFGH";
    for (const g of graded) {
      const q = g.question;
      const mcq = q.kind === "mcq";
      const options = Object.fromEntries((q.choices ?? []).map((c, i) => [letters[i], c]));
      const userIdx = q.choices ? q.choices.indexOf(g.answer) : -1;
      await this.dt.upsertEntry(ws, {
        origin_type: "external_import", origin_ref: `github:${ctx.repo}#${ctx.pr}@${ctx.headSha}`, turn_id: `attempt-${attempt}`,
        question_id: q.id, question: q.prompt, question_type: mcq ? "choice" : "written", options,
        correct_answer: mcq ? letters[q.answerIndex ?? 0] : (q.rubric ?? []).join("; "), explanation: g.feedback,
        user_answer: mcq ? (userIdx >= 0 ? letters[userIdx] : g.answer) : g.answer,
        is_correct: g.score >= 0.7, result: g.score >= 0.7 ? "correct" : g.score > 0 ? "partial" : "incorrect",
        source: "import", assessment_type: "quiz", difficulty: level, knowledge_point_id: q.conceptId,
        material_id: ctx.repo, material_title: `${ctx.repo}#${ctx.pr}`,
      });
    }
  }
}

/**
 * Provider backed by ONE shared DeepTutor instance (unmodified upstream, LLM = your Claude subscription
 * through DeepTutor's `claude_code` provider).
 *
 * - Lessons and remedial lessons: DeepTutor chat turns in this repo's DeepTutor workspace, in one session
 *   per PR head. The learner can keep asking DeepTutor follow-up questions there.
 * - Written-answer grading: DeepTutor's AI judge, falling back to the base provider.
 * - Concepts and quiz questions: the base provider (`claude -p`, schema-validated). DeepTutor's own
 *   deep_question pipeline is intermittently rejected by Claude's safety classifier on this workload.
 * - Every graded attempt is written to DeepTutor's question notebook (see recordAttempt), so DeepTutor
 *   tracks what you've learned.
 */
import type { AssessedLevel } from "../core/levels.js";
import { LEVEL_SPECS } from "../core/levels.js";
import type { SessionPayload } from "../core/session.js";
import { recordQuizResults, type DeepTutor } from "../tutor/deeptutor.js";
import type { DeepTutorState } from "../tutor/store.js";
import type { Concept, DiffInput, Grade, Lesson, Provider, Question } from "./types.js";

const MAX_DIFF = 40_000;
const clip = (d: string) => (d.length > MAX_DIFF ? `${d.slice(0, MAX_DIFF)}\n[diff truncated]` : d);

/** Lessons are read as a page in this app, which renders Markdown but not maths. */
const PAGE = `Write it as a lesson page: no preamble, no first person, don't mention tools or access, don't comment on these instructions or the concept list, and don't offer to continue. ` +
  `Plain Markdown only: no LaTeX or raw HTML.`;

export function deepTutorProvider(dt: DeepTutor, base: Provider, p: Pick<SessionPayload, "repo" | "pr" | "title">, state: { dt?: DeepTutorState }, onChange: () => void): Provider {
  /** One chat turn. `fresh` starts a new DeepTutor session (the lesson's session can outgrow DeepTutor's history budget). */
  async function turn(content: string, fresh = false) {
    const workspace = state.dt?.workspace ?? (await dt.ensureWorkspace(p.repo));
    const run = (sessionId?: string) => dt.runTurn(workspace, { capability: "chat", content, sessionId });
    let r;
    try { r = await run(fresh ? undefined : state.dt?.sessionId || undefined); }
    catch (e) {
      if (fresh || !state.dt?.sessionId || !/exceeds its budget|start a new conversation/i.test((e as Error).message)) throw e;
      r = await run(undefined);
    }
    if (!state.dt?.sessionId) { state.dt = { workspace, sessionId: r.sessionId, link: dt.chatLink(workspace, r.sessionId) }; onChange(); }
    return r.text;
  }
  const linkLine = () => `\n\n---\n**Keep learning in DeepTutor:** [open this lesson and ask follow-up questions](${state.dt!.link})`;

  return {
    name: "deeptutor",
    extractConcepts: (input) => base.extractConcepts(input),
    generateQuestions: (c, level, input, exclude) => base.generateQuestions(c, level, input, exclude),

    async generateCoursework(concepts: Concept[], level: AssessedLevel, input: DiffInput): Promise<Lesson[]> {
      const text = await turn(
        `I wrote pull request #${p.pr} "${p.title ?? ""}" in ${p.repo}, largely with AI help. Before I can merge it I must pass a ` +
        `"${level}" knowledge assessment (${LEVEL_SPECS[level].description}).\n\nTeach me these concepts, grounded in the actual diff below: ` +
        `quote the relevant lines, explain what the code does and why, the design decisions, the pitfalls and failure modes, and give a small ` +
        `worked example for each. Use one "## " heading per concept, in the order given.\n` +
        // Predicting before reading, even wrongly, is remembered better than reading alone.
        `Start each concept with one question under "**Before you read on:**" that asks me to predict what this code does in a concrete case, and answer it under "**What happens:**" at the end of that section. ` +
        `${PAGE}\n\nConcepts:\n${concepts.map((c) => `- ${c.title}: ${c.summary}`).join("\n")}\n\n` +
        `\`\`\`diff\n${clip(input.diff)}\n\`\`\``);
      return [{ conceptId: "deeptutor-lesson", title: `DeepTutor lesson: ${p.title ?? `PR #${p.pr}`}`, markdown: text + linkLine() }];
    },

    async gradeFreeText(q: Question, answer: string): Promise<Grade> {
      try {
        return await dt.judge(state.dt?.workspace ?? (await dt.ensureWorkspace(p.repo)), { question_id: q.id, question: q.prompt, question_type: "written", options: null,
          correct_answer: (q.rubric ?? []).join("; ") || "A correct, complete explanation grounded in the PR's code.", explanation: "" }, answer);
      } catch {
        return base.gradeFreeText(q, answer);
      }
    },

    async generateCourse(_concepts, misses, input) {
      const text = await turn(`I wrote pull request #${p.pr} "${p.title ?? ""}" in ${p.repo} and didn't pass its knowledge assessment yet. ` +
        `These are the answers I got wrong or only partly right, with the grader's feedback:\n\n` +
        misses.map((m) => `- Q: ${m.question.prompt}\n  My answer: ${m.answer || "(blank)"}\n  Feedback: ${m.feedback}`).join("\n") +
        `\n\nTeach me what I misunderstood, with examples from this PR's code (the diff is below). Don't quiz me. ${PAGE}` +
        (input?.diff ? `\n\n\`\`\`diff\n${clip(input.diff)}\n\`\`\`` : ""), true);
      return text + linkLine();
    },
  };
}

/** Writes one graded attempt into DeepTutor's question notebook for this PR's session. */
export async function recordAttempt(dt: DeepTutor, state: DeepTutorState, attemptN: number,
  graded: Array<{ question: Question; answer: string; score: number }>) {
  const letters = "ABCDEFGH";
  return recordQuizResults(dt, state.workspace, state.sessionId, `ci-attempt-${attemptN}`, graded.map((g) => {
    const q = g.question;
    const options = Object.fromEntries((q.choices ?? []).map((c, i) => [letters[i], c]));
    const userIdx = q.choices ? q.choices.indexOf(g.answer) : -1;
    return {
      question_id: `${q.id}#${attemptN}`, question: q.prompt, question_type: q.kind === "mcq" ? "choice" : "written", options,
      user_answer: q.kind === "mcq" ? (userIdx >= 0 ? letters[userIdx] : g.answer) : g.answer,
      correct_answer: q.kind === "mcq" ? letters[q.answerIndex ?? 0] : (q.rubric ?? []).join("; "),
      explanation: "", difficulty: "", is_correct: g.score >= 0.7,
    };
  }));
}

import { spawn } from "node:child_process";
import { LEVEL_SPECS, type AssessedLevel } from "../core/levels.js";
import type { Concept, DiffInput, Grade, Lesson, Provider, Question } from "./types.js";

/**
 * Uses the local `claude` CLI in headless mode, so generation runs on the developer's own
 * logged-in Claude subscription. No API key is needed. Tools and MCP servers are disabled:
 * the model only reads the prompt.
 */
const MAX_DIFF_CHARS = 60_000;
/** A hung CLI would otherwise hold one of the App's job slots forever. */
const TIMEOUT_MS = Number(process.env.CI_CLAUDE_TIMEOUT_MS) || 5 * 60_000;
const bin = () => process.env.CI_CLAUDE_BIN || "claude";

export function runClaude(prompt: string, schema: object): Promise<unknown> {
  const args = ["-p", "--output-format", "json", "--json-schema", JSON.stringify(schema),
    "--tools", "", "--strict-mcp-config", "--no-session-persistence"];
  if (process.env.CI_CLAUDE_MODEL) args.push("--model", process.env.CI_CLAUDE_MODEL);
  return new Promise((resolve, reject) => {
    const child = spawn(bin(), args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error(`claude did not answer within ${TIMEOUT_MS / 1000}s`)); }, TIMEOUT_MS);
    child.on("error", (e) => { clearTimeout(timer); reject(new Error(`could not start '${bin()}': ${e.message}`)); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`claude exited ${code}: ${(err || out).slice(0, 500)}`));
      try {
        const env = JSON.parse(out) as { is_error?: boolean; result?: string; structured_output?: unknown };
        if (env.is_error) return reject(new Error(`claude error: ${env.result}`));
        if (env.structured_output !== undefined) return resolve(env.structured_output);
        const text = env.result ?? "";
        resolve(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
      } catch (e) {
        reject(new Error(`could not parse claude output: ${(e as Error).message}`));
      }
    });
    child.stdin.end(prompt);
  });
}

/** Without these, the correct option gives itself away: it was the longest in 21 of 24 measured questions. */
export const CHOICE_RULES =
  `Rules for multiple-choice questions:\n` +
  `- Ask what THIS code does in a concrete scenario, where another plausible implementation would behave differently. Make the wrong options the behaviour of those other implementations.\n` +
  `- Don't restate in the question the code that decides the answer.\n` +
  `- All four options have the same grammatical form, level of detail and hedging, and are within 15% of each other in length. Never give a reason ("because ...") in only some of them. The correct option must not be the longest.\n` +
  `- No option may be absurd or generally known to be false.\n`;

/** True when picking the clearly longest option would answer most of the multiple-choice questions. */
export function optionsGiveAway(questions: Array<Pick<Question, "kind" | "choices" | "answerIndex">>): boolean {
  const mcq = questions.filter((q) => q.kind === "mcq" && q.choices && q.answerIndex !== undefined);
  const longest = mcq.filter((q) => q.choices!.every((c, i) => i === q.answerIndex || q.choices![q.answerIndex!].length > c.length * 1.15));
  return longest.length > mcq.length / 2;
}

export const clip = (diff: string) => (diff.length > MAX_DIFF_CHARS ? diff.slice(0, MAX_DIFF_CHARS) + "\n[diff truncated]" : diff);

const conceptSchema = {
  type: "object", required: ["concepts"],
  properties: { concepts: { type: "array", items: { type: "object", required: ["id", "title", "summary", "files"],
    properties: { id: { type: "string", description: "kebab-case slug" }, title: { type: "string" }, summary: { type: "string" }, files: { type: "array", items: { type: "string" } } } } } },
};

const questionSchema = {
  type: "object", required: ["questions"],
  properties: { questions: { type: "array", items: { type: "object", required: ["conceptId", "kind", "prompt"],
    properties: { conceptId: { type: "string" }, kind: { enum: ["mcq", "explain", "debug"] }, prompt: { type: "string" },
      choices: { type: "array", items: { type: "string" } }, answerIndex: { type: "integer" }, rubric: { type: "array", items: { type: "string" } } } } } },
};

const gradeSchema = { type: "object", required: ["score", "feedback"], properties: { score: { type: "number", minimum: 0, maximum: 1 }, feedback: { type: "string" } } };
const courseworkSchema = {
  type: "object", required: ["lessons"],
  properties: { lessons: { type: "array", items: { type: "object", required: ["conceptId", "title", "markdown"],
    properties: { conceptId: { type: "string" }, title: { type: "string" }, markdown: { type: "string" } } } } },
};
const courseSchema = { type: "object", required: ["markdown"], properties: { markdown: { type: "string" } } };

export const claudeCliProvider: Provider = {
  name: "claude-cli",

  async extractConcepts({ diff }: DiffInput) {
    const res = (await runClaude(
      `You review a pull request to decide what its author must understand before merging it.\n` +
      `List the 1-6 most important technical concepts the change depends on (protocols, security properties, algorithms, framework semantics, architectural decisions). ` +
      `Skip trivia such as formatting or naming. Use stable kebab-case ids (for example "oauth2", "jwt", "react-hooks").\n\nDIFF:\n${clip(diff)}`,
      conceptSchema)) as { concepts: Concept[] };
    return res.concepts;
  },

  async generateCoursework(concepts: Concept[], level: AssessedLevel, { diff }: DiffInput) {
    const res = (await runClaude(
      `You are a patient senior engineer tutoring the author of this pull request before they are assessed at level "${level}" (${LEVEL_SPECS[level].description}).\n` +
      `Write one lesson per concept (Markdown, 250-500 words each). Ground each lesson in THIS diff: quote the relevant lines, explain what the code does and why, ` +
      `name the pitfalls and failure modes, and include one small worked example. Teach understanding; do not write quiz questions or answers. ` +
      `Use the given concept ids exactly.\n\nCONCEPTS:\n${JSON.stringify(concepts, null, 2)}\n\nDIFF:\n${clip(diff)}`,
      courseworkSchema)) as { lessons: Lesson[] };
    return res.lessons;
  },

  async generateQuestions(concepts: Concept[], level: AssessedLevel, { diff }: DiffInput, exclude: string[] = []) {
    const s = LEVEL_SPECS[level];
    const res = (await runClaude(
      `Write a personalized assessment for the author of this pull request. Level: ${level} (${s.description}).\n` +
      `For EACH concept write exactly ${s.mcq} "mcq" question(s) (4 choices, one correct, answerIndex 0-based), ${s.explain} "explain" question(s)` +
      `${s.debug ? ` and ${s.debug} "debug" question(s) (a realistic failure in THIS code to diagnose)` : ""}. ` +
      `Ground every question in the actual diff, not generic trivia. For explain/debug questions give a rubric: 3-5 points a good answer covers.\n${CHOICE_RULES}` +
      (exclude.length ? `This is a retake: do NOT reuse or lightly reword any of these earlier questions:\n${exclude.map((p) => `- ${p}`).join("\n")}\n` : "") + `\n` +
      `CONCEPTS:\n${JSON.stringify(concepts, null, 2)}\n\nDIFF:\n${clip(diff)}`,
      questionSchema)) as { questions: Omit<Question, "id">[] };
    const counters = new Map<string, number>();
    return res.questions.map((q) => {
      const key = `${q.conceptId}:${q.kind}`;
      const n = (counters.get(key) ?? 0) + 1;
      counters.set(key, n);
      return { ...q, id: `${key}${n}` };
    });
  },

  async gradeFreeText(q: Question, answer: string): Promise<Grade> {
    return (await runClaude(
      `Grade a developer's answer strictly but fairly. Score 0-1 for how well it demonstrates real understanding (not keyword matching). ` +
      `Give one or two sentences of feedback naming anything important that is missing or wrong.\n\n` +
      `QUESTION: ${q.prompt}\nRUBRIC: ${(q.rubric ?? []).join("; ")}\nANSWER: ${answer}`,
      gradeSchema)) as Grade;
  },

  async generateCourse(concepts, misses) {
    const res = (await runClaude(
      `Write a short, targeted course (Markdown, under 900 words) that closes this developer's knowledge gaps before they retake the assessment. ` +
      `Teach the underlying concepts with small examples; do not give away the exact quiz answers.\n\n` +
      `CONCEPTS:\n${JSON.stringify(concepts)}\n\nMISSED:\n${JSON.stringify(misses.map((m) => ({ q: m.question.prompt, answer: m.answer, feedback: m.feedback })))}`,
      courseSchema)) as { markdown: string };
    return res.markdown;
  },
};

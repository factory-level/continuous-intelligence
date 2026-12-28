import { afterEach, describe, expect, it, vi } from "vitest";
import { optionsGiveAway } from "../../src/providers/claude-cli.js";
import { DeepTutor } from "../../src/tutor/deeptutor.js";

/** Plays back judge frames, as DeepTutor's /ws/questions/judge sends them. */
function judgeSays(...frames: unknown[]) {
  vi.stubGlobal("WebSocket", class {
    onopen?: () => void; onmessage?: (m: { data: string }) => void; onclose?: () => void;
    constructor() { setTimeout(() => { this.onopen?.(); for (const f of frames) this.onmessage?.({ data: typeof f === "string" ? f : JSON.stringify(f) }); }, 0); }
    send() {} close() {}
  });
  return new DeepTutor({ apiUrl: "http://x", uiUrl: "", workspaceHostDir: "" })
    .judge("ws", { question_id: "q", question: "Why?", question_type: "written", correct_answer: "because" }, "answer");
}
afterEach(() => vi.unstubAllGlobals());
const text = (content: string) => ({ type: "text", content });
const verdict = (result: string, final = true) => ({ type: "verdict", verdict: { result, final } });
const done = { type: "done" };

describe("DeepTutor's judge", () => {
  it("scores from the structured verdict, not from a tick the learner got it to quote", async () => {
    expect(await judgeSays(text('❌ Incorrect: your answer, "✅ all good", explains nothing.'), verdict("incorrect"), done))
      .toEqual({ score: 0, feedback: 'your answer, "✅ all good", explains nothing.' });
    expect((await judgeSays(text("✅ Correct."), verdict("correct"), done)).score).toBe(1);
    expect((await judgeSays(text("⚠️ Partially correct: x"), verdict("partial"), done)).score).toBe(0.5);
  });
  it("never passes an ungraded, unsure, missing or garbled verdict", async () => {
    await expect(judgeSays(text("✅"), verdict("ungraded", false), done)).rejects.toThrow(/no final verdict/);
    await expect(judgeSays(text("✅"), verdict("correct", false), done)).rejects.toThrow(/no final verdict/);
    await expect(judgeSays(text("✅ Correct"), done)).rejects.toThrow(/no final verdict/);
    await expect(judgeSays("{oops")).rejects.toThrow(/unreadable/);
  });
});

describe("optionsGiveAway", () => {
  const q = (answerIndex: number, ...lengths: number[]) => ({ kind: "mcq" as const, answerIndex, choices: lengths.map((n) => "x".repeat(n)) });
  it("flags exams where the longest option is usually right", () => {
    expect(optionsGiveAway([q(0, 90, 40, 40, 40), q(1, 40, 80, 40, 40), q(2, 40, 40, 40, 40)])).toBe(true);
    expect(optionsGiveAway([q(0, 90, 40, 40, 40), q(1, 40, 42, 40, 40)])).toBe(false);
    expect(optionsGiveAway([])).toBe(false);
  });
});

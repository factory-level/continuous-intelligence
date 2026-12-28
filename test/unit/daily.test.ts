import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ProvenConcept } from "../../src/app/ledger.js";
import { heldOut, inHoldout, pickForCheck, type RetentionFile } from "../../src/app/retention.js";
import { parseEnv } from "../../src/learn/home.js";
import { addToInbox, dropFromInbox, inbox, inboxItem } from "../../src/learn/inbox.js";
import { conversation, redact, suggestFromSessions } from "../../src/learn/sessions.js";
import { units } from "../../src/learn/setup.js";
import { DeepTutor } from "../../src/tutor/deeptutor.js";
import { dueRechecks, reminder, type Today } from "../../src/learn/today.js";

const DAY = 86_400_000, now = Date.parse("2026-12-28T12:00:00Z");
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "daily-")); process.env.CI_LEARN_HOME = join(dir, "learn"); });
afterEach(() => { delete process.env.CI_LEARN_HOME; rmSync(dir, { recursive: true, force: true }); });

const ids = Array.from({ length: 400 }, (_, i) => `concept-${i}`);
const held = ids.find((i) => inHoldout("me", i))!, free = ids.find((i) => !inHoldout("me", i))!;
const concept = (id: string, over: Partial<ProvenConcept> = {}): ProvenConcept => ({ conceptId: id, title: id, summary: "", repo: "a/b", pr: 1, headSha: "x", known: true, refresher: true, lapsed: false,
  passedAt: new Date(now - 30 * DAY).toISOString(), dueAt: (now - DAY) / 1000, lastEventAt: (now - 30 * DAY) / 1000, ...over });
const study: RetentionFile = { startedAt: new Date(now - 60 * DAY).toISOString(), learner: "me", checks: [] };

describe("memory check", () => {
  it("holds out about one concept in four, whatever the login's case", () => {
    const n = ids.filter((i) => inHoldout("me", i)).length;
    expect(n).toBeGreaterThan(70); expect(n).toBeLessThan(130);
    expect(ids.every((i) => inHoldout("ME", i) === inHoldout("me", i))).toBe(true);
  });
  it("holds a concept out only while the check is on, for eight weeks, until tested", () => {
    const passed = new Date(now - 30 * DAY).toISOString();
    expect(heldOut(study, "me", held, passed, now)).toBe(true);
    expect(heldOut(undefined, "me", held, passed, now)).toBe(false);
    expect(heldOut(study, "someone-else", held, passed, now)).toBe(false);
    expect(heldOut(study, "me", free, passed, now)).toBe(false);
    expect(heldOut(study, "me", held, new Date(now - 57 * DAY).toISOString(), now)).toBe(false);
    expect(heldOut({ ...study, startedAt: new Date(now).toISOString() }, "me", held, passed, now)).toBe(false); // proven before it began
    expect(heldOut({ ...study, checks: [{ concept: held, heldOut: true, passedAt: passed, at: passed, score: 1, remembered: true }] }, "me", held, passed, now)).toBe(false);
  });
  it("tests both groups, but nothing recent", () => {
    const got = pickForCheck(study, [concept(held), concept(free), concept("new", { passedAt: new Date(now - 5 * DAY).toISOString() }), concept("just-seen", { lastEventAt: (now - DAY) / 1000 })], now);
    expect(got.map((c) => [c.conceptId, c.held])).toEqual([[held, true], [free, false]]);
  });
});

describe("what is due", () => {
  it("puts forgotten concepts first, and leaves out held-out and early ones", () => {
    mkdirSync(join(dir, "app")); writeFileSync(join(dir, "app", "retention.json"), JSON.stringify(study));
    const got = dueRechecks([concept(free), concept(held), concept("early", { dueAt: (now + DAY) / 1000 }), concept("forgotten", { known: false, lapsed: true, dueAt: undefined })], "me", now, join(dir, "app"));
    expect(got.map((c) => c.conceptId)).toEqual(["forgotten", free]);
  });
  it("reminds only when something needs doing, and never names a topic or repo", () => {
    const none: Today = { topics: [], rechecks: [], debts: [], inbox: 3, suggested: 1, check: 0, problems: [] };
    expect(reminder(none, now)).toBeUndefined();
    const text = reminder({ ...none, rechecks: [concept("private-thing")] }, now)!;
    expect(text).toContain("1 review due"); expect(text).not.toContain("private-thing"); expect(text).not.toContain("a/b");
  });
});

describe("inbox", () => {
  it("keeps items once, and drops the one you meant", () => {
    expect(addToInbox([{ text: "How DNS works", from: "you" }, { text: "how  dns works", from: "session" }])).toHaveLength(1);
    addToInbox([{ text: "Raft", from: "you" }]);
    const first = inboxItem("1"); addToInbox([{ text: "TLS", from: "you" }]); dropFromInbox(first);
    expect(inbox().map((i) => i.text)).toEqual(["Raft", "TLS"]);
    expect(() => inboxItem("9")).toThrow("1 to 2"); expect(() => inboxItem("0")).toThrow(); 
  });
});

describe("coding sessions", () => {
  const line = (type: string, text: unknown, over = {}) => JSON.stringify({ type, entrypoint: "cli", timestamp: new Date(now).toISOString(), message: { content: text }, ...over });
  it("reads what was said, and skips tool output, agents and programs", () => {
    const text = conversation([line("user", "why does this deadlock?"), line("assistant", [{ type: "text", text: "Lock ordering." }, { type: "tool_use", input: "x" }]),
      line("user", [{ type: "tool_result", content: "SECRET FILE" }]), line("user", "from an agent", { isSidechain: true }), "not json"].join("\n"));
    expect(text).toBe("DEVELOPER: why does this deadlock?\nAI: Lock ordering.");
    expect(conversation(line("user", "run by a script", { entrypoint: "sdk-py" }))).toBe("");
  });
  it("removes secrets", () => {
    for (const s of ["ghp_abcdefghijklmnopqrstuvwxyz0123", "sk-ant-REDACTED", "password: hunter2hunter2", "API_KEY=abcdef123456", "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----"]) {
      const out = redact(`x ${s} y`); expect(out).toContain("[removed]"); expect(out).not.toMatch(/hunter2|abcdef|\nabc/);
    }
  });
  it("suggests once, and tries again after a failure", async () => {
    mkdirSync(join(dir, "p", "proj"), { recursive: true }); writeFileSync(join(dir, "p", "proj", "s.jsonl"), line("user", "why does this deadlock?"));
    const o = { now, dir: join(dir, "p") }; let calls = 0;
    await expect(suggestFromSessions({ ...o, ask: async () => { throw new Error("down"); } })).rejects.toThrow("down");
    const ask = async () => { calls++; return { concepts: [{ topic: "Lock ordering", why: "It came up." }] }; };
    expect(await suggestFromSessions({ ...o, ask })).toHaveLength(1);
    await suggestFromSessions({ ...o, now: Date.now() + DAY, ask });
    expect(calls).toBe(1); expect(inbox()[0]).toMatchObject({ text: "Lock ordering", from: "session" });
  });
});

describe("background jobs", () => {
  const base = { node: "/n/node", cli: "/my apps/cli.js", path: "/a%b", remindAt: "09:00" };
  it("quotes paths, and leaves the App out until it is registered", () => {
    const u = units(base);
    expect(Object.keys(u).some((k) => /app|smee/.test(k))).toBe(false);
    expect(u["continuous-intelligence-remind.service"]).toContain('ExecStart="/n/node" "/my apps/cli.js" "learn" "remind"');
    expect(u["continuous-intelligence-remind.service"]).toContain("PATH=/a%%b");
    expect(units({ ...base, app: { webhookUrl: "https://smee.io/x", port: 7430 } })["continuous-intelligence-app.service"]).toContain("EnvironmentFile=");
  });
  it("reads an env file", () => { expect(parseEnv('A=1\n# c\nB="x y"\n')).toEqual({ A: "1", B: "x y" }); });
});

describe("a tutor turn", () => {
  class FakeSocket {
    static script: object[][] = []; static opened = 0;
    onopen?: () => void; onmessage?: (m: { data: string }) => void; onclose?: () => void; onerror?: () => void;
    constructor() { FakeSocket.opened++; setTimeout(() => this.onopen?.()); }
    send() { for (const e of FakeSocket.script.shift() ?? []) setTimeout(() => this.onmessage?.({ data: JSON.stringify(e) })); }
    close() {}
  }
  const real = globalThis.WebSocket;
  beforeEach(() => { FakeSocket.opened = 0; globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket; });
  afterEach(() => { globalThis.WebSocket = real; });
  const dt = new DeepTutor({ apiUrl: "http://x", uiUrl: "", workspaceHostDir: "" });
  const busy = { type: "protocol_error", error_code: "start_turn_rejected", message: "Session already has an active turn", retryable: true };
  it("asks again while the last turn is still closing, and reads the question card and verdict", async () => {
    FakeSocket.script = [[busy], [{ type: "tool_result", metadata: { tool_metadata: { mastery_question: { question_id: "q1", prompt: "Why?", options: [] } } } },
      { type: "tool_result", metadata: { mastery_grade: { question_id: "q0", is_correct: true } } }, { type: "result", metadata: { response: "Hi" } }, { type: "done", metadata: { status: "completed" } }]];
    const r = await dt.runTurn(undefined, { capability: "mastery_path", content: "a" });
    expect(FakeSocket.opened).toBe(2); expect(r.text).toBe("Hi"); expect(r.card?.question_id).toBe("q1"); expect(r.grade?.is_correct).toBe(true);
  });
  it("fails at once on any other refusal", async () => {
    FakeSocket.script = [[{ type: "protocol_error", error_code: "bad_request", message: "no such topic" }]];
    await expect(dt.runTurn(undefined, { capability: "mastery_path", content: "a" })).rejects.toThrow("no such topic");
    expect(FakeSocket.opened).toBe(1);
  });
});

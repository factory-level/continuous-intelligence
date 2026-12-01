// Simulated learner. It answers through the tutor's HTTP API, exactly like the browser UI does.
// To stand in for "a learner who studied the DeepTutor lesson", it reads the answer key and rubric from
// the tutor's local session file (test-only; the browser API never exposes them).
// Usage: node learner.mjs <tutor-url> <session-id> <tutor-home> <plan: comma list of fail|pass per attempt>
import { readFileSync } from "node:fs";
import { join } from "node:path";
const [tutor, id, home, planArg] = process.argv.slice(2);
const plan = (planArg || "pass").split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const view = async () => (await fetch(`${tutor}/api/s/${id}`)).json();
const log = (...a) => console.log(`[learner ${id.slice(0, 6)}]`, ...a);
async function until(pred, what, ms = 20 * 60_000) {
  const end = Date.now() + ms;
  for (;;) { const v = await view(); if (v.status === "error") throw new Error(`tutor error: ${v.error}`); if (pred(v)) return v; if (Date.now() > end) throw new Error(`timeout: ${what}`); await sleep(2000); }
}
for (const [i, mode] of plan.entries()) {
  const v = await until((x) => x.status === "ready" && x.attempt?.n === i + 1, `attempt ${i + 1}`);
  if (i === 0) log(`lesson from DeepTutor: ${v.deeptutor?.link}  (${v.lessons.map((l) => l.title).join("; ")})`);
  const secret = JSON.parse(readFileSync(join(home, "sessions", `${id}.json`), "utf8"));
  const qs = secret.attempts.at(-1).questions;
  const answers = {};
  for (const q of qs) {
    if (q.kind === "mcq") answers[q.id] = mode === "pass" ? q.answerIndex : (q.answerIndex + 1) % q.choices.length;
    else answers[q.id] = mode === "pass"
      ? `In this PR: ${(q.rubric ?? []).join(". ")}. That is why the code is written this way, and why getting it wrong would break the behaviour the change relies on.`
      : "Not sure, the AI wrote this part.";
  }
  const res = await fetch(`${tutor}/api/s/${id}/submit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ attempt: i + 1, answers }) });
  if (res.status !== 202) throw new Error(`submit → ${res.status} ${await res.text()}`);
  log(`attempt ${i + 1} (${mode}): submitted ${qs.length} answers`);
}
const done = await until((x) => x.status === "passed", "pass");
log(`scores: ${done.history.map((h) => `${Math.round(h.score * 100)}%${h.passed ? " pass" : " fail"}`).join(" → ")}; push: ${done.push.ok ? "ok" : "FAILED"} — ${done.push.message}`);
if (!done.push.ok) process.exit(1);

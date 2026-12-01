// Plays the learner in the browser tutor through its HTTP API: fail once, study, retake, pass.
// Usage: node drive-tutor.mjs <tutor-base-url> <session-id> <fail-answers.json> <pass-answers.json>
import { readFileSync } from "node:fs";

const [base, id, failFile, passFile] = process.argv.slice(2);
const get = async () => (await fetch(`${base}/api/s/${id}`)).json();
const until = async (pred, what) => {
  for (let i = 0; i < 200; i++) { const s = await get(); if (s.status === "error") throw new Error(s.error); if (pred(s)) return s; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`timed out waiting for ${what}`);
};
const submit = async (attempt, file) => {
  const res = await fetch(`${base}/api/s/${id}/submit`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ attempt, answers: JSON.parse(readFileSync(file, "utf8")) }) });
  if (res.status !== 202) throw new Error(`submit ${attempt} → ${res.status} ${await res.text()}`);
};

const page = await (await fetch(`${base}/s/${id}`)).text();
if (!page.includes("Continuous Intelligence Tutor")) throw new Error("tutor page did not render");
let s = await until((x) => x.status === "ready", "coursework");
console.log(`coursework: ${s.lessons.map((l) => l.conceptId).join(", ")}; ${s.attempt.questions.length} questions`);
await submit(1, failFile);
s = await until((x) => x.status === "ready" && x.attempt?.n === 2, "retake");
console.log(`attempt 1: ${Math.round(s.history[0].score * 100)}% failed; remedial course ${s.history[0].remedialHtml ? "written" : "MISSING"}`);
await submit(2, passFile);
s = await until((x) => x.status === "passed", "pass");
console.log(`attempt 2: ${Math.round(s.history.at(-1).score * 100)}% passed; push: ${s.push.ok ? "ok" : "FAILED"} — ${s.push.message}`);
if (!s.push.ok) process.exit(1);

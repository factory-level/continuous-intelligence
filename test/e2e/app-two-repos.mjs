#!/usr/bin/env node
/**
 * LIVE proof of the GitHub App: fake GitHub ⇄ continuous-intelligence App ⇄ ONE DeepTutor, on your Claude subscription.
 *
 *   1. example/demo-app      OAuth PR      → blocked; course + mimic exam; fail → remedial → retake → pass → mergeable
 *   2. example/admin-portal  SSO PR        → only the concepts not proven in demo-app are owed; pass → mergeable
 *   3. example/ops-console   same OAuth    → every concept already known → green at once, no exam
 *   4. lapse                 "again" in DeepTutor Practice on a proven concept → re-evaluate → owed again (rule b)
 *   5. teammate's PR         personal mode → neutral, not gated
 *
 * Needs: deploy/deeptutor running, `claude` logged in, `npm run build`. Usage: node test/e2e/app-two-repos.mjs
 * The simulated learner reads answer keys from the App's gate files (the browser never sees them).
 */
import { spawn } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const DT_API = process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001";
const WORKSPACES = process.env.CI_DEEPTUTOR_WORKSPACES ?? join(ROOT, "deploy/deeptutor/data/user/workspace");
const APP_PORT = 7430, GH_PORT = 7431, APP_ID = "777", SECRET = `whsec-${Date.now()}`;
const OWNER = process.env.CI_E2E_LEARNER ?? `e2e-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
const APP = `http://127.0.0.1:${APP_PORT}`, GH = `http://127.0.0.1:${GH_PORT}`;
const home = mkdtempSync(join(tmpdir(), "ci-app-e2e-"));
const results = [];
const t0 = Date.now();
const log = (m) => console.log(`[e2e ${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s] ${m}`);
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`  ${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

const asDiff = (path, file) => `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n` +
  readFileSync(join(ROOT, file), "utf8").split("\n").map((l) => `+${l}`).join("\n") + "\n";
const OAUTH = asDiff("src/auth/oauth.ts", "test/act/fixtures/demo-app/src/auth/oauth.ts");
const SSO = asDiff("src/auth/sso.ts", "test/e2e/fixtures/admin-portal/src/auth/sso.ts");
// This script proves the per-PR gate (an exam before each merge); weekly mode is covered offline in test/unit/app-weekly.test.ts.
const PER_PR = { ".continuous-intelligence/policy.yml": "gate: per-pr\n" };

// ---------- processes ----------
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
writeFileSync(join(home, "app.pem"), privateKey); writeFileSync(join(home, "app.pub.pem"), publicKey);
const procs = [];
function start(name, args) {
  const p = spawn(process.execPath, [join(ROOT, "dist/cli.js"), ...args], { stdio: ["ignore", "pipe", "pipe"] });
  const out = [];
  p.stdout.on("data", (d) => { out.push(String(d)); if (process.env.CI_E2E_VERBOSE) process.stdout.write(`  [${name}] ${d}`); });
  p.stderr.on("data", (d) => { out.push(String(d)); process.stdout.write(`  [${name}!] ${d}`); });
  procs.push(p);
  return out;
}
const stopAll = () => procs.forEach((p) => p.kill("SIGTERM"));
process.on("exit", stopAll);
async function waitHttp(url) { for (let i = 0; i < 100; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await sleep(100); } throw new Error(`${url} did not start`); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- helpers ----------
const ctl = async (path, body) => (await fetch(`${GH}/_fake/${path}`, body === undefined ? {} : { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } })).json();
const dt = async (path, ws, init = {}) => (await fetch(`${DT_API}${path}`, { ...init, headers: { "content-type": "application/json", ...(ws ? { "x-deeptutor-workspace": ws } : {}) } })).json();
const gateFile = (id) => JSON.parse(readFileSync(join(home, "gates", `${id}.json`), "utf8"));
const view = async (id) => (await fetch(`${APP}/api/g/${id}`)).json();
const post = (id, what, body = {}) => fetch(`${APP}/api/g/${id}/${what}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
async function until(what, fn, timeoutMs = 12 * 60_000) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) { last = await fn(); if (last) return last; await sleep(2000); }
  throw new Error(`timed out waiting for ${what}`);
}
const idFromState = (ms) => ms.required[0]?.details_url?.split("/g/")[1];
async function waitCheck(repo, n, pred, what) {
  return until(`${repo}#${n} ${what}`, async () => { const ms = await ctl(`repos/${repo}/pulls/${n}/merge-state`); return ms.required[0] && pred(ms.required[0]) ? ms : null; });
}
const settled = (r) => r.status === "completed";

function answersFor(gate, correct) {
  const a = gate.exam.attempts.at(-1);
  return Object.fromEntries(a.questions.map((q) => [q.id, q.kind === "mcq"
    ? (correct ? q.answerIndex : (q.answerIndex + 1) % q.choices.length)
    : (correct ? (q.rubric ?? []).join("\n\n") : "I'm not sure.")]));
}
async function sitExam(id, correct, label) {
  await until(`${label}: exam ready`, async () => { const g = await view(id); return g.exam.status === "ready" && g.exam.open ? g : g.exam.status === "error" ? (() => { throw new Error(g.exam.error); })() : null; });
  const g = gateFile(id);
  const att = g.exam.attempts.at(-1);
  log(`${label}: attempt ${att.n} from ${att.source}${att.note ? ` (${att.note})` : ""}: ${att.questions.map((q) => q.kind).join(", ")}`);
  await post(id, "begin", { attempt: att.n });
  const r = await post(id, "submit", { attempt: att.n, answers: answersFor(g, correct) });
  if (r.status !== 202) throw new Error(`submit failed: ${await r.text()}`);
  return until(`${label}: graded`, async () => { const v = await view(id); const h = v.exam.history.find((x) => x.n === att.n);
    return h && (h.passed || (v.exam.status === "ready" && v.exam.open)) ? { v, h, source: att.source } : v.exam.status === "error" ? (() => { throw new Error(v.exam.error); })() : null; });
}
const forgeSessions = async () => {
  const regs = await dt("/api/settings/workspace/registrations");
  const ws = regs.workspaces.find((w) => w.display_name === "ci: exam-forge")?.workspace_id;
  return ws ? (await dt("/api/sessions?limit=200", ws)).sessions.length : 0;
};

// ---------- run ----------
try {
  if (!(await fetch(`${DT_API}/health/ready`).then((r) => r.ok).catch(() => false))) throw new Error(`DeepTutor is not running at ${DT_API} (cd deploy/deeptutor && docker compose up -d)`);
  log(`learner @${OWNER}; app data ${home}`);
  start("fake-github", ["fake-github", "--port", String(GH_PORT), "--app-id", APP_ID, "--public-key", join(home, "app.pub.pem"), "--webhook-url", `${APP}/webhook`, "--webhook-secret", SECRET]);
  start("app", ["app", "--port", String(APP_PORT), "--app-id", APP_ID, "--private-key", join(home, "app.pem"), "--webhook-secret", SECRET, "--github-api", GH,
    "--owner", OWNER, "--home", home, "--deeptutor-workspaces", WORKSPACES]);
  await waitHttp(`${GH}/_fake/deliveries`); await waitHttp(`${APP}/healthz`);
  const forgeBefore = await forgeSessions();

  // 1. demo-app: blocked → course → fail → remedial → retake → pass → mergeable
  console.log("\n== 1. example/demo-app: OAuth PR");
  await ctl("repos", { fullName: "example/demo-app", requireCheck: "continuous-intelligence", files: PER_PR });
  await ctl("repos/example/demo-app/pulls", { title: "Implement OAuth authentication", author: OWNER, diff: OAUTH, labels: ["learning:medium"] });
  let ms = await waitCheck("example/demo-app", 1, settled, "analysis");
  const A = idFromState(ms);
  let g = await view(A);
  log(`concepts: ${g.concepts.map((c) => `${c.id}${c.owed ? "*" : ""}`).join(", ")} (* owed)`);
  check("demo-app: check blocks the merge (action_required)", !ms.mergeable && ms.required[0].conclusion === "action_required", ms.required[0].title);
  check("demo-app: Details link opens the course + exam page", (await fetch(`${APP}/g/${A}`)).ok && ms.required[0].details_url.startsWith(APP));
  await post(A, "course");
  g = await until("demo-app course", async () => { const v = await view(A); return v.course.status === "ready" || v.course.status === "error" ? v : null; });
  check("demo-app: DeepTutor wrote the course from the diff", g.course.status === "ready" && /loginRedirect|callback|state/i.test(g.course.lessons.map((l) => l.html).join("")), g.deeptutor ?? g.course.error);
  await post(A, "exam");
  let r = await sitExam(A, false, "demo-app");
  check("demo-app: generated by DeepTutor mimic", r.source === "deeptutor-mimic", r.source);
  check("demo-app: wrong answers fail, with a remedial lesson and a fresh attempt", !r.h.passed && !!r.h.remedialHtml && r.v.exam.open?.n === 2, `score ${Math.round(r.h.score * 100)}%`);
  check("demo-app: still blocked after failing", !(await ctl("repos/example/demo-app/pulls/1/merge-state")).mergeable);
  r = await sitExam(A, true, "demo-app retake");
  check("demo-app: retake passes", r.h.passed, `score ${Math.round(r.h.score * 100)}%, from ${r.source}`);
  ms = await waitCheck("example/demo-app", 1, (x) => x.conclusion === "success", "success");
  check("demo-app: check success → PR mergeable", ms.mergeable, ms.required[0].title);
  // After the pass the page marks these passedHere (no longer owed).
  const passedA = (await view(A)).concepts.filter((c) => c.owed || c.passedHere).map((c) => c.id);

  // Ledger: one DeepTutor learner workspace, concept-tagged passes on DeepTutor's review schedule.
  const regs = await dt("/api/settings/workspace/registrations");
  const learnerWs = regs.workspaces.find((w) => w.display_name === `ci: learner @${OWNER.toLowerCase()}`)?.workspace_id;
  const entries = learnerWs ? (await dt("/api/question-notebook/entries?limit=200", learnerWs)).items : [];
  const passes = entries.filter((e) => e.question_id.startsWith("ci-pass:"));
  check("ledger: passes recorded in ONE DeepTutor learner workspace, tagged by concept", passedA.every((c) => passes.some((p) => p.knowledge_point_id === c)), `${passes.length} passes, ${entries.length} entries`);
  check("ledger: each pass is on DeepTutor's spaced-repetition schedule", passes.every((p) => p.practice?.review_count >= 1 && p.practice?.due_at > Date.now() / 1000),
    passes.map((p) => `${p.knowledge_point_id} due in ${((p.practice?.due_at - Date.now() / 1000) / 86400).toFixed(1)}d`).join(", "));

  // 2. admin-portal: only new concepts owed
  console.log("\n== 2. example/admin-portal: SSO PR (overlaps OAuth)");
  await ctl("repos", { fullName: "example/admin-portal", requireCheck: "continuous-intelligence", files: PER_PR });
  await ctl("repos/example/admin-portal/pulls", { title: "Add SSO login to the admin portal", author: OWNER, diff: SSO, labels: ["learning:medium"] });
  ms = await waitCheck("example/admin-portal", 1, settled, "analysis");
  const B = idFromState(ms);
  g = await view(B);
  log(`concepts: ${g.concepts.map((c) => `${c.id}${c.owed ? "*" : c.known ? ` (known from ${c.where})` : ""}`).join(", ")}`);
  const reused = g.concepts.filter((c) => c.known && c.where === "example/demo-app#1");
  check("admin-portal: concepts proven in demo-app count here (not re-examined)", reused.length > 0 && reused.every((c) => !c.owed), reused.map((c) => c.id).join(", "));
  if (g.status === "owed") {
    check("admin-portal: blocked only on what's new", !ms.mergeable && g.concepts.filter((c) => c.owed).every((c) => !passedA.includes(c.id)), g.concepts.filter((c) => c.owed).map((c) => c.id).join(", "));
    await post(B, "exam");
    r = await sitExam(B, true, "admin-portal");
    check("admin-portal: exam covers only the owed concepts", gateFile(B).exam.attempts[0].questions.every((q) => gateFile(B).owed.includes(q.conceptId)));
    check("admin-portal: pass", r.h.passed, `score ${Math.round(r.h.score * 100)}%, from ${r.source}`);
    ms = await waitCheck("example/admin-portal", 1, (x) => x.conclusion === "success", "success");
  }
  check("admin-portal: PR mergeable", ms.mergeable, ms.required[0].title);

  // 3. ops-console: identical OAuth code → everything known → green at once
  console.log("\n== 3. example/ops-console: same OAuth code, third repo");
  await ctl("repos", { fullName: "example/ops-console", requireCheck: "continuous-intelligence", files: PER_PR });
  await ctl("repos/example/ops-console/pulls", { title: "Reuse the OAuth login", author: OWNER, diff: OAUTH, labels: ["learning:medium"] });
  ms = await waitCheck("example/ops-console", 1, settled, "analysis");
  const C = idFromState(ms);
  g = await view(C);
  check("ops-console: already known → check success with no exam", ms.mergeable && g.status === "satisfied" && g.exam.history.length === 0, ms.required[0].title);

  // 4. lapse in DeepTutor Practice → owed again (rule b)
  console.log("\n== 4. lapse: rate a proven concept 'again' in DeepTutor Practice");
  const lapseConcept = passedA[0];
  const entry = passes.find((p) => p.knowledge_point_id === lapseConcept);
  const state = await dt(`/api/question-notebook/practice/questions/${entry.id}`, learnerWs);
  await dt(`/api/question-notebook/practice/questions/${entry.id}/review`, learnerWs, { method: "POST",
    body: JSON.stringify({ answer: "", self_report: true, request_id: `e2e-lapse-${Date.now()}`, version: state.state.version, rating: "again" }) });
  await ctl("repos/example/ops-console/pulls/1/rerun", { kind: "requested_action" });
  ms = await waitCheck("example/ops-console", 1, (x) => settled(x) && x.conclusion !== "success", "re-evaluation");
  g = await view(C);
  check(`lapse: "${lapseConcept}" is owed again and the PR is blocked`, !ms.mergeable && g.concepts.find((c) => c.id === lapseConcept)?.owed === true, ms.required[0].title);

  // 5. personal mode: someone else's PR
  console.log("\n== 5. a teammate's PR (personal mode)");
  await ctl("repos/example/demo-app/pulls", { title: "Teammate change", author: "teammate", diff: OAUTH });
  ms = await waitCheck("example/demo-app", 2, settled, "analysis");
  check("teammate PR: neutral, not gated", ms.required[0].conclusion === "neutral" && ms.mergeable, ms.required[0].title);

  const forgeAfter = await forgeSessions();
  check("exam-forge: generation sessions (which hold answer keys) were deleted", forgeAfter === forgeBefore, `${forgeBefore} → ${forgeAfter}`);
} catch (e) {
  check(`run completed (${e.message})`, false);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed in ${((Date.now() - t0) / 60000).toFixed(1)} min. App data: ${home}`);
stopAll();
process.exit(failed ? 1 : 0);

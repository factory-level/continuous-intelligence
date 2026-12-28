#!/usr/bin/env node
/**
 * LIVE proof of weekly mode (the default): fake GitHub ⇄ continuous-intelligence App ⇄ the real local DeepTutor,
 * on your Claude subscription.
 *
 *   1. two repos whose policy names the same learning project
 *   2. a PR in repo A records debt; its check is green with a debt summary
 *   3. a PR in repo B adds to the same project's debt; `debt status` shows both
 *      … DeepTutor writes each concept's questions ahead (timed per concept)
 *   4. time moves past due + grace: a new PR in the project gets action_required; a docs-only PR still merges
 *   5. a freeze pushes every due date back a week and the blocked PR goes green; time moves on and it blocks again
 *   6. /review/<project>: the session is built from the banked questions and answered; passing pays the debt,
 *      unblocks the project, and the blocked PR's check turns success
 *
 * TIME TRAVEL (tests only): the App is started with `--test-clock-file <file>`. The file holds a number of days
 * added to the real time for learning-debt dates (src/dev/test-clock.ts), re-read on every call, so this script
 * moves time by rewriting it. Production never passes the flag; the App prints a warning when it is set.
 * Exam deadlines always use the real clock.
 *
 * Needs: deploy/deeptutor running (the pinned image), `claude` logged in, `npm run build`.
 * Usage: npm run test:e2e:app:weekly   (CI_DEEPTUTOR_WORKSPACES=<host dir mounted at /workspace> if DeepTutor's
 * data isn't in this checkout's deploy/deeptutor/data). The simulated learner reads answer keys from the App's files.
 */
import { spawn, spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const DT_API = process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001";
const WORKSPACES = process.env.CI_DEEPTUTOR_WORKSPACES ?? join(ROOT, "deploy/deeptutor/data/user/workspace");
const APP_PORT = 7440, GH_PORT = 7441, APP_ID = "778", SECRET = `whsec-${Date.now()}`;
const OWNER = process.env.CI_E2E_LEARNER ?? `e2e-weekly-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
const PROJECT = "e2e-platform";
const APP = `http://127.0.0.1:${APP_PORT}`, GH = `http://127.0.0.1:${GH_PORT}`;
const DAY = 86_400_000;
const home = mkdtempSync(join(tmpdir(), "ci-app-weekly-e2e-"));
const clockFile = join(home, "clock-offset-days");
const results = [];
const t0 = Date.now();
const log = (m) => console.log(`[e2e ${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s] ${m}`);
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`  ${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

const asDiff = (path, file) => `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n` +
  readFileSync(join(ROOT, file), "utf8").split("\n").map((l) => `+${l}`).join("\n") + "\n";
const OAUTH = asDiff("src/auth/oauth.ts", "test/act/fixtures/demo-app/src/auth/oauth.ts");
const SSO = asDiff("src/auth/sso.ts", "test/e2e/fixtures/admin-portal/src/auth/sso.ts");
const README = "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-old\n+Explain how to sign in.\n";
const POLICY = { ".continuous-intelligence/policy.yml": `project: ${PROJECT}\n` };

// ---------- processes ----------
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
writeFileSync(join(home, "app.pem"), privateKey); writeFileSync(join(home, "app.pub.pem"), publicKey);
writeFileSync(clockFile, "0\n");
const procs = [];
const appLog = [];
function start(name, args, sink) {
  const p = spawn(process.execPath, [join(ROOT, "dist/cli.js"), ...args], { stdio: ["ignore", "pipe", "pipe"] });
  p.stdout.on("data", (d) => { sink?.push(String(d)); if (process.env.CI_E2E_VERBOSE) process.stdout.write(`  [${name}] ${d}`); });
  p.stderr.on("data", (d) => { sink?.push(String(d)); process.stdout.write(`  [${name}!] ${d}`); });
  procs.push(p);
}
const stopAll = () => procs.forEach((p) => p.kill("SIGTERM"));
process.on("exit", stopAll);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitHttp(url) { for (let i = 0; i < 100; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await sleep(100); } throw new Error(`${url} did not start`); }

// ---------- helpers ----------
const ctl = async (path, body) => (await fetch(`${GH}/_fake/${path}`, body === undefined ? {} : { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } })).json();
async function until(what, fn, timeoutMs = 15 * 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(2000); }
  throw new Error(`timed out waiting for ${what}`);
}
/** The latest check run on the PR head, once it satisfies pred. */
async function waitCheck(repo, n, pred, what) {
  return until(`${repo}#${n} ${what}`, async () => {
    const runs = await ctl(`repos/${repo}/pulls/${n}/checks`);
    const run = runs.at(-1);
    if (!run || !pred(run)) return null;
    const ms = await ctl(`repos/${repo}/pulls/${n}/merge-state`);
    return { ...run, mergeable: ms.mergeable };
  });
}
const settled = (r) => r.status === "completed";
const pr = async (repo, body) => (await ctl(`repos/${repo}/pulls`, { author: OWNER, ...body })).number;
const debtFile = () => {
  const f = join(home, "debt", PROJECT.replace(/[^\w.-]+/g, "_"), `${OWNER.toLowerCase()}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : undefined;
};
const reviewFile = (id) => JSON.parse(readFileSync(join(home, "reviews", `${id}.json`), "utf8"));
const api = (what = "", body) => fetch(`${APP}/api/review/${encodeURIComponent(PROJECT)}${what ? `/${what}` : ""}`,
  what ? { method: "POST", body: JSON.stringify(body ?? {}), headers: { "content-type": "application/json" } } : {});
function debtStatus() {
  const r = spawnSync(process.execPath, [join(ROOT, "dist/cli.js"), "debt", "status", "--home", home, "--json", "--test-clock-file", clockFile], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`debt status failed: ${r.stderr}`);
  return JSON.parse(r.stdout);
}
const setOffsetDays = (days) => { writeFileSync(clockFile, `${days}\n`); log(`clock: +${days.toFixed(2)} days → ${new Date(Date.now() + days * DAY).toISOString()}`); };
const offsetDays = () => Number(readFileSync(clockFile, "utf8"));
function answersFor(attempt) {
  return Object.fromEntries(attempt.questions.map((q) => [q.id, q.kind === "mcq" ? q.answerIndex : (q.rubric ?? []).join("\n\n")]));
}
const forgeSessions = async () => {
  const regs = await (await fetch(`${DT_API}/api/settings/workspace/registrations`)).json();
  const ws = regs.workspaces.find((w) => w.display_name === "ci: exam-forge")?.workspace_id;
  return ws ? (await (await fetch(`${DT_API}/api/sessions?limit=200`, { headers: { "x-deeptutor-workspace": ws } })).json()).sessions.map((x) => x.session_id ?? x.id) : [];
};

// ---------- run ----------
try {
  if (!(await fetch(`${DT_API}/health/ready`).then((r) => r.ok).catch(() => false))) throw new Error(`DeepTutor is not running at ${DT_API} (cd deploy/deeptutor && docker compose up -d)`);
  log(`learner @${OWNER}; project ${PROJECT}; app data ${home}`);
  start("fake-github", ["fake-github", "--port", String(GH_PORT), "--app-id", APP_ID, "--public-key", join(home, "app.pub.pem"), "--webhook-url", `${APP}/webhook`, "--webhook-secret", SECRET]);
  start("app", ["app", "--port", String(APP_PORT), "--app-id", APP_ID, "--private-key", join(home, "app.pem"), "--webhook-secret", SECRET, "--github-api", GH,
    "--owner", OWNER, "--home", home, "--deeptutor-workspaces", WORKSPACES, "--test-clock-file", clockFile], appLog);
  await waitHttp(`${GH}/_fake/deliveries`); await waitHttp(`${APP}/healthz`);
  const forgeBefore = await forgeSessions();

  console.log("\n== 1. two repos in one learning project");
  await ctl("repos", { fullName: "example/web-api", requireCheck: "continuous-intelligence", files: POLICY });
  await ctl("repos", { fullName: "example/web-worker", requireCheck: "continuous-intelligence", files: POLICY });
  check("repos created with project: e2e-platform", true);

  console.log("\n== 2. a PR in repo A records debt, and its check is green");
  const a1 = await pr("example/web-api", { title: "Implement OAuth", diff: OAUTH });
  let run = await waitCheck("example/web-api", a1, settled, "analysis");
  check("web-api#1: check success, mergeable", run.conclusion === "success" && run.mergeable, run.output.title);
  check("web-api#1: summary names the debt", /added to this week's review for \*\*e2e-platform\*\* \(due \w{3} \d+ \w{3}\)\. Open debt: \d+\./.test(run.output.summary),
    run.output.summary.split("\n")[0]);
  check("web-api#1: Details link opens the project's review", run.details_url === `${APP}/review/${PROJECT}`, run.details_url);

  console.log("\n== 3. a PR in repo B adds to the same project's debt");
  const b1 = await pr("example/web-worker", { title: "Single sign-on", diff: SSO });
  run = await waitCheck("example/web-worker", b1, settled, "analysis");
  check("web-worker#1: check success", run.conclusion === "success" && run.mergeable, run.output.summary.split("\n")[0]);
  let f = debtFile();
  const repos = new Set(f.items.map((i) => i.repo));
  check("one debt pool holds items from both repos", repos.has("example/web-api") && repos.has("example/web-worker"),
    f.items.map((i) => `${i.concept}@${i.repo}`).join(", "));
  check("dedupe: one open item per concept", new Set(f.items.map((i) => i.concept)).size === f.items.length);
  let status = debtStatus().find((r) => r.project === PROJECT);
  check("debt status shows both repos' debt", status?.open === f.items.length && !status.blocked, `open ${status?.open}/${status?.maxDebt}, next due ${status?.nextDue}`);

  console.log("\n   … DeepTutor writes each concept's questions ahead");
  f = await until("questions written ahead", async () => { const d = debtFile(); return d.items.every((i) => i.questions?.length || i.questionsError) ? d : null; }, 30 * 60_000);
  const timings = f.items.map((i) => ({ concept: i.concept, questions: i.questions?.length ?? 0, seconds: (i.questionsMs ?? 0) / 1000, source: i.questionsSource, error: i.questionsError }));
  for (const t of timings) log(`  ${t.concept}: ${t.questions} questions in ${t.seconds.toFixed(1)}s from ${t.source ?? "-"}${t.error ? ` (error: ${t.error.slice(0, 120)})` : ""}`);
  const secs = timings.filter((t) => t.questions).map((t) => t.seconds).sort((x, y) => x - y);
  if (secs.length) log(`  per concept: min ${secs[0].toFixed(1)}s, median ${secs[Math.floor(secs.length / 2)].toFixed(1)}s, max ${secs.at(-1).toFixed(1)}s over ${secs.length} concepts`);
  writeFileSync(join(home, "timings.json"), JSON.stringify(timings, null, 2));
  check("every concept has questions banked", timings.every((t) => t.questions >= 3), timings.map((t) => `${t.concept}:${t.questions}`).join(", "));
  check("banked by DeepTutor mimic (no safety refusal)", timings.every((t) => t.source === "deeptutor-mimic"), [...new Set(timings.map((t) => t.source))].join(", "));

  console.log("\n== 4. past due + grace: the project blocks, docs-only still merges");
  status = debtStatus().find((r) => r.project === PROJECT);
  setOffsetDays((Date.parse(status.blocksAt) - Date.now()) / DAY + 0.25);
  const b2 = await pr("example/web-worker", { title: "More OAuth", diff: OAUTH });
  run = await waitCheck("example/web-worker", b2, settled, "analysis");
  check("web-worker#2: action_required, not mergeable", run.conclusion === "action_required" && !run.mergeable, run.output.title);
  check("web-worker#2: summary says the review is overdue", /^Weekly review overdue for \*\*e2e-platform\*\*: \d+ concepts?, oldest from /.test(run.output.summary), run.output.summary.split("\n")[0]);
  run = await waitCheck("example/web-api", a1, (r) => settled(r) && r.conclusion === "action_required", "re-checked as blocked");
  check("web-api#1 (opened before the block) is re-checked and blocked too", !run.mergeable);
  const docs = await pr("example/web-api", { title: "Docs: sign-in", diff: README });
  run = await waitCheck("example/web-api", docs, settled, "analysis");
  check("docs-only PR still merges while blocked, by the docs rule", run.conclusion === "success" && run.mergeable && /merges anyway because it only changes docs/.test(run.output.summary),
    run.output.summary.split("\n").find((l) => /docs/.test(l)) ?? run.output.title);
  status = debtStatus().find((r) => r.project === PROJECT);
  check("debt status: blocked", status.blocked && status.overdue > 0, `overdue ${status.overdue}`);

  console.log("\n== 5. a freeze pushes due dates back a week");
  const dueBefore = Object.fromEntries(debtFile().items.filter((i) => i.status === "open").map((i) => [i.concept, i.dueDate]));
  let r = await api("freeze");
  check("freeze accepted", r.status === 200, r.status === 200 ? `freezes left ${(await r.json()).review.freezes}` : await r.text());
  const dueAfter = Object.fromEntries(debtFile().items.filter((i) => i.status === "open").map((i) => [i.concept, i.dueDate]));
  check("every open item is due 7 days later", Object.keys(dueBefore).every((c) => Date.parse(dueAfter[c]) - Date.parse(dueBefore[c]) === 7 * DAY),
    Object.keys(dueBefore).map((c) => `${dueBefore[c]}→${dueAfter[c]}`).join(", "));
  run = await waitCheck("example/web-worker", b2, (x) => settled(x) && x.conclusion === "success", "unblocked by the freeze");
  check("the blocked PR turns success after the freeze", run.mergeable);
  setOffsetDays(offsetDays() + 7.5);
  await ctl(`repos/example/web-worker/pulls/${b2}/rerun`, { kind: "requested_action" });
  run = await waitCheck("example/web-worker", b2, (x) => settled(x) && x.conclusion === "action_required", "blocked again");
  check("a week later it blocks again (Re-evaluate)", !run.mergeable, run.output.title);

  console.log("\n== 6. the weekly review, from the banked questions");
  let session = 0;
  while (session < 3) {
    session++;
    r = await api();
    if (r.status !== 200) throw new Error(`review page: ${r.status} ${await r.text()}`);
    const reviewId = debtFile().reviewId;
    const g = await until(`session ${session} ready`, async () => {
      const x = reviewFile(reviewId);
      if (x.exam.status === "error") throw new Error(x.exam.error);
      return x.exam.status === "ready" && x.exam.attempts.at(-1) && !x.exam.attempts.at(-1).graded ? x : null;
    });
    const att = g.exam.attempts.at(-1);
    log(`session ${session}: ${g.owed.length} concepts, ${att.questions.length} questions from ${att.source}${att.note ? ` (${att.note})` : ""}`);
    if (session === 1) check("session built from questions DeepTutor wrote ahead", /written ahead/.test(att.source), att.source);
    await api("begin", { attempt: att.n });
    const s = await api("submit", { attempt: att.n, answers: answersFor(att) });
    if (s.status !== 202) throw new Error(`submit failed: ${await s.text()}`);
    const graded = await until(`session ${session} graded`, async () => {
      const x = reviewFile(reviewId);
      const a = x.exam.attempts.find((y) => y.n === att.n);
      if (x.exam.status === "error") throw new Error(x.exam.error);
      return a.graded && x.exam.status !== "grading" ? a : null;
    });
    log(`session ${session}: score ${Math.round(graded.score * 100)}%, ${graded.passed ? "all concepts paid" : `short: ${graded.shortConcepts?.join(", ") || "-"}`}`);
    status = debtStatus().find((x) => x.project === PROJECT);
    if (!status.blocked) break;
  }
  f = debtFile();
  check("review pays the debt", f.items.filter((i) => i.status === "paid").length > 0 && !status.blocked, `paid ${f.items.filter((i) => i.status === "paid").length}, open ${status.open}, sessions ${session}`);
  run = await waitCheck("example/web-worker", b2, (x) => settled(x) && x.conclusion === "success", "unblocked by the review");
  check("the blocked PR's check turns success", run.mergeable, run.output.title);
  const passes = await (async () => {
    const regs = await (await fetch(`${DT_API}/api/settings/workspace/registrations`)).json();
    const ws = regs.workspaces.find((w) => w.display_name === `ci: learner @${OWNER.toLowerCase()}`)?.workspace_id;
    if (!ws) return [];
    const j = await (await fetch(`${DT_API}/api/question-notebook/entries?limit=200`, { headers: { "x-deeptutor-workspace": ws } })).json();
    return (j.items ?? j.entries ?? []).filter((e) => String(e.question_id).startsWith("ci-pass:"));
  })();
  const paid = f.items.filter((i) => i.status === "paid").map((i) => i.concept);
  check("passes recorded in the DeepTutor learner workspace", paid.every((c) => passes.some((p) => p.knowledge_point_id === c)), `${passes.length} pass entries for ${paid.length} paid concepts`);

  // Compare ids, not counts, and wait: another DeepTutor user may be generating (and later deleting) an exam right now.
  let leftover = [];
  for (let i = 0; i < 60; i++) { leftover = (await forgeSessions()).filter((id) => !forgeBefore.includes(id)); if (!leftover.length) break; await sleep(2000); }
  check("exam-forge: generation sessions (which hold answer keys) were deleted", !leftover.length, `${leftover.length} left over`);
} catch (e) {
  check(`run completed (${e.message})`, false);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed in ${((Date.now() - t0) / 60000).toFixed(1)} min. App data: ${home}`);
stopAll();
process.exit(failed ? 1 : 0);

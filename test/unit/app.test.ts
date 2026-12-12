/**
 * The GitHub App end to end, offline: fake GitHub ⇄ App, in-process. Deterministic catalog concepts,
 * an in-memory ledger, offline exams and grading. The live version (DeepTutor + claude) is test/e2e/app-two-repos.mjs.
 */
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { composeApp } from "../../src/app/compose.js";
import { MemoryLedger } from "../../src/app/ledger.js";
import type { Gate } from "../../src/app/store.js";
import { createFakeGitHub } from "../../src/dev/fake-github.js";

const ROOT = join(import.meta.dirname, "../..");
const APP_ID = "4242", SECRET = "whsec-test", OWNER = "dev";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const asDiff = (path: string, file: string) =>
  `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n` + readFileSync(join(ROOT, file), "utf8").split("\n").map((l) => `+${l}`).join("\n") + "\n";
const OAUTH = asDiff("src/auth/oauth.ts", "test/act/fixtures/demo-app/src/auth/oauth.ts");
const ACCOUNTS = asDiff("src/db/accounts.ts", "test/e2e/fixtures/billing-service/src/db/accounts.ts");

let gh: string, appUrl: string, app: ReturnType<typeof composeApp>, ledger: MemoryLedger;
const servers: Array<{ close: () => void }> = [];
const listen = (s: import("node:http").Server) => new Promise<string>((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));

beforeAll(async () => {
  // The App needs the fake's API URL and the fake needs the App's webhook URL: start the fake, then point it at the App.
  ledger = new MemoryLedger();
  const fake = createFakeGitHub({ appId: APP_ID, publicKey, webhookUrl: "http://placeholder", webhookSecret: SECRET, log: () => {} });
  gh = await listen(fake.server); servers.push(fake.server);
  app = composeApp({ githubApi: gh, appId: APP_ID, privateKey, webhookSecret: SECRET, publicUrl: "http://127.0.0.1:7430", home: mkdtempSync(join(tmpdir(), "ci-app-")),
    owner: OWNER, mode: "offline", ledger, log: () => {} });
  appUrl = await listen(app.server); servers.push(app.server);
  fake.setWebhookUrl(`${appUrl}/webhook`);
});
afterAll(() => servers.forEach((s) => s.close()));

const POLICY = ".continuous-intelligence/policy.yml";
/** These tests cover per-PR mode (the weekly default is in app-weekly.test.ts): every repo's base policy says so. */
const perPr = (body: any) => ({ ...body, files: { ...body.files, [POLICY]: `gate: per-pr\n${body.files?.[POLICY] ?? ""}` } });
const ctl = async (path: string, body?: unknown) => {
  if (path === "repos") body = perPr(body);
  const r = await fetch(`${gh}/_fake/${path}`, body === undefined ? {} : { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
  return r.json() as Promise<any>;
};
const mergeState = (repo: string, n: number) => ctl(`repos/${repo}/pulls/${n}/merge-state`);
const gateFor = (repo: string, pr: number) => app.store.all().filter((g) => g.repo === repo && g.pr === pr).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)!;
const view = async (g: Gate) => (await fetch(`${appUrl}/api/g/${g.id}`)).json() as Promise<any>;
const post = (g: Gate, what: string, body: unknown = {}) => fetch(`${appUrl}/api/g/${g.id}/${what}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });

/** A learner who knows the answers (reads the keys the browser never sees). */
function answers(g: Gate, correct: boolean) {
  const q = g.exam.attempts.at(-1)!.questions;
  return Object.fromEntries(q.map((x) => [x.id, x.kind === "mcq" ? (correct ? x.answerIndex : (x.answerIndex! + 1) % x.choices!.length)
    : correct ? `${(x.rubric ?? []).map((r) => r.split(" / ")[0]).join(", ")}. ${"I traced this through the code in the diff and the reasoning holds. ".repeat(5)}` : "not sure"]));
}
async function takeExam(g: Gate, correct: boolean) {
  expect((await post(g, "exam")).status).toBe(202);
  await app.idle();
  g = app.store.get(g.id)!;
  expect((await post(g, "begin", { attempt: g.exam.attempts.at(-1)!.n })).status).toBe(200);
  expect((await post(g, "submit", { attempt: g.exam.attempts.at(-1)!.n, answers: answers(g, correct) })).status).toBe(202);
  await app.idle();
  return app.store.get(g.id)!;
}

describe("GitHub App (offline, against fake GitHub)", () => {
  it("rejects webhooks with a bad signature", async () => {
    const r = await fetch(`${appUrl}/webhook`, { method: "POST", body: "{}", headers: { "x-github-event": "ping", "x-hub-signature-256": "sha256=00" } });
    expect(r.status).toBe(401);
  });

  it("blocks a PR until the author passes the exam, then makes it mergeable", async () => {
    await ctl("repos", { fullName: "example/demo-app", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/demo-app/pulls", { title: "Implement OAuth authentication", author: OWNER, diff: OAUTH, labels: ["learning:medium"] });
    await app.idle();
    let g = gateFor("example/demo-app", 1);
    expect(g.status).toBe("owed");
    expect(g.owed).toContain("oauth2");
    let ms = await mergeState("example/demo-app", 1);
    expect(ms.mergeable).toBe(false);
    expect(ms.required[0].conclusion).toBe("action_required");
    expect(ms.required[0].details_url).toBe(`http://127.0.0.1:7430/g/${g.id}`);

    // The page never exposes answer keys.
    const v = await view(g);
    expect(v.status).toBe("owed");
    expect(v.localhost).toBe(true);

    // Course is optional and on demand.
    expect((await post(g, "course")).status).toBe(202);
    await app.idle();
    expect(app.store.get(g.id)!.course.lessons.length).toBeGreaterThan(0);

    // Fail first: a remedial lesson and a fresh attempt; still blocked.
    g = await takeExam(g, false);
    expect(g.exam.attempts).toHaveLength(2);
    expect(g.exam.attempts[0].passed).toBe(false);
    expect(g.exam.attempts[0].remedial).toBeTruthy();
    expect((await mergeState("example/demo-app", 1)).mergeable).toBe(false);
    const open = (await view(g)).exam.open;
    expect(JSON.stringify(open)).not.toMatch(/answerIndex|rubric/);

    // Then pass on the retake.
    await post(g, "begin", { attempt: 2 });
    await post(g, "submit", { attempt: 2, answers: answers(g, true) });
    await app.idle();
    g = app.store.get(g.id)!;
    expect(g.status).toBe("passed");
    ms = await mergeState("example/demo-app", 1);
    expect(ms.mergeable).toBe(true);
    expect(ms.required[0].conclusion).toBe("success");
    expect(ledger.answers.length).toBe(2);
  });

  it("goes green at once in another repo when every concept is already known", async () => {
    await ctl("repos", { fullName: "example/ops-console", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/ops-console/pulls", { title: "Reuse the OAuth login", author: OWNER, diff: OAUTH, labels: ["learning:medium"] });
    await app.idle();
    const g = gateFor("example/ops-console", 1);
    expect(g.status).toBe("satisfied");
    expect(g.known.every((k) => k.known && k.where === "example/demo-app#1")).toBe(true);
    expect((await mergeState("example/ops-console", 1)).mergeable).toBe(true);
    // Practice is still available and doesn't change the check.
    const after = await takeExam(g, true);
    expect(after.exam.practice).toBe(true);
    expect(after.status).toBe("satisfied");
  });

  it("only owes the new concepts when a PR mixes known and new ones", async () => {
    await ctl("repos", { fullName: "example/billing-service", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/billing-service/pulls", { title: "Accounts plus OAuth", author: OWNER, diff: OAUTH + ACCOUNTS, labels: ["learning:medium"] });
    await app.idle();
    const g = gateFor("example/billing-service", 1);
    expect(g.status).toBe("owed");
    expect(g.owed).not.toContain("oauth2");
    expect(g.owed.length).toBeGreaterThan(0);
    const passed = await takeExam(g, true);
    expect(passed.exam.attempts[0].questions.every((q) => passed.owed.includes(q.conceptId))).toBe(true);
    expect(passed.status).toBe("passed");
  });

  it("re-opens a concept after a lapse in DeepTutor practice (rule b)", async () => {
    ledger.tweak(OWNER, "oauth2", (p) => { p.lapsed = true; p.lastEventAt = Date.now() / 1000 + 1; });
    await ctl("repos/example/ops-console/pulls/1/rerun", { kind: "requested_action" });
    await app.idle();
    const g = gateFor("example/ops-console", 1);
    expect(g.status).toBe("owed");
    expect(g.known.find((k) => k.conceptId === "oauth2")?.lapsed).toBe(true);
    expect((await mergeState("example/ops-console", 1)).mergeable).toBe(false);
    ledger.tweak(OWNER, "oauth2", (p) => { p.lapsed = false; });
  });

  it("offers a refresher but stays green when a known concept is past its review date", async () => {
    ledger.tweak(OWNER, "oauth2", (p) => { p.dueAt = Date.now() / 1000 - 60; });
    await ctl("repos/example/ops-console/pulls/1/rerun", { kind: "rerequested" });
    await app.idle();
    const g = gateFor("example/ops-console", 1);
    expect(g.status).toBe("satisfied");
    expect(g.known.find((k) => k.conceptId === "oauth2")?.refresher).toBe(true);
  });

  it("supersedes the old commit's gate on push and checks the new head", async () => {
    await ctl("repos/example/demo-app/pulls/1/push", { diff: `${OAUTH}+// review fix: clearer error message\n` });
    await app.idle();
    const gates = app.store.forPr("example/demo-app", 1);
    expect(gates.filter((x) => x.status === "superseded")).toHaveLength(1);
    const g = gateFor("example/demo-app", 1);
    expect(g.status).toBe("satisfied"); // passed on the previous commit, so the new head goes green at once
    expect((await mergeState("example/demo-app", 1)).mergeable).toBe(true);
  });

  it("re-opens known concepts when a label raises the level above what was proven", async () => {
    await ctl("repos/example/demo-app/pulls/1/labels", { add: ["learning:comprehensive"] });
    await app.idle();
    const g = gateFor("example/demo-app", 1);
    expect(g.level).toBe("comprehensive");
    expect(g.status).toBe("owed"); // proven at medium, required at comprehensive
    expect((await mergeState("example/demo-app", 1)).mergeable).toBe(false);
  });

  it("reads policy from the base branch, so a PR cannot exempt itself", async () => {
    await ctl("repos", { fullName: "example/strict", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/strict/pulls", { title: "Exempt me", author: OWNER, diff: OAUTH, labels: ["learning:exempt"],
      files: { ".continuous-intelligence/policy.yml": "allowExempt: true\n" } });
    await app.idle();
    expect(gateFor("example/strict", 1).status).not.toBe("not_applicable");

    await ctl("repos", { fullName: "example/relaxed", requireCheck: "continuous-intelligence", files: { ".continuous-intelligence/policy.yml": "allowExempt: true\n" } });
    await ctl("repos/example/relaxed/pulls", { title: "Docs tweak", author: OWNER, diff: OAUTH, labels: ["learning:exempt"] });
    await app.idle();
    const g = gateFor("example/relaxed", 1);
    expect(g.status).toBe("not_applicable");
    expect((await mergeState("example/relaxed", 1)).mergeable).toBe(true);
  });

  it("re-examines a pull request once learning:exempt is removed", async () => {
    await ctl("repos", { fullName: "example/relabel", requireCheck: "continuous-intelligence", files: { ".continuous-intelligence/policy.yml": "allowExempt: true\n" } });
    await ctl("repos/example/relabel/pulls", { title: "Exempt for now", author: OWNER, diff: OAUTH, labels: ["learning:exempt"] });
    await app.idle();
    expect(gateFor("example/relabel", 1).status).toBe("not_applicable");
    await ctl("repos/example/relabel/pulls/1/labels", { remove: ["learning:exempt"] });
    await app.idle();
    const g = gateFor("example/relabel", 1);
    expect(g.status).not.toBe("not_applicable");
    expect(g.concepts.length).toBeGreaterThan(0);
  });

  it("examines only the paths the base branch policy names", async () => {
    const README = "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-old\n+new\n";
    const policy = { ".continuous-intelligence/policy.yml": "paths: [\"src/**\", \"notes/**/*.md\"]\n" };
    await ctl("repos", { fullName: "example/scoped", requireCheck: "continuous-intelligence", files: policy });
    await ctl("repos/example/scoped/pulls", { title: "Readme only", author: OWNER, diff: README });
    await ctl("repos/example/scoped/pulls", { title: "Code and readme", author: OWNER, diff: OAUTH + README });
    await app.idle();

    const skipped = gateFor("example/scoped", 1);
    expect(skipped.status).toBe("not_applicable");
    expect(skipped.reason).toMatch(/outside the examined paths \(README\.md\)/);
    const ms = await mergeState("example/scoped", 1);
    expect(ms.required[0].conclusion).toBe("neutral");
    expect(ms.mergeable).toBe(true);

    const mixed = gateFor("example/scoped", 2);
    expect(mixed.status).not.toBe("not_applicable"); // owed or satisfied, depending on what earlier tests proved
    expect(mixed.files).toEqual(["src/auth/oauth.ts"]);
    expect(mixed.skipped).toEqual(["README.md"]);
    expect(mixed.diff).not.toContain("README.md");
    expect((await view(mixed)).scope).toMatchObject({ paths: ["src/**", "notes/**/*.md"], skipped: ["README.md"] });
  });

  it("gives other authors and bots a neutral check in personal mode", async () => {
    await ctl("repos", { fullName: "example/shared", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/shared/pulls", { title: "Someone else", author: "teammate", diff: OAUTH });
    await ctl("repos/example/shared/pulls", { title: "Bump deps", author: "dependabot[bot]", authorType: "Bot", diff: OAUTH });
    await app.idle();
    expect(gateFor("example/shared", 1).status).toBe("not_applicable");
    expect(gateFor("example/shared", 2).status).toBe("not_applicable");
    expect((await mergeState("example/shared", 1)).required[0].conclusion).toBe("neutral");
  });

  it("hides the questions until Begin, then auto-submits the saved answers when time runs out", async () => {
    await ctl("repos", { fullName: "example/timed", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/timed/pulls", { title: "Timed OAuth", author: OWNER, diff: OAUTH, labels: ["learning:light"] });
    await app.idle();
    let g = gateFor("example/timed", 1);
    expect((await post(g, "exam")).status).toBe(202);
    await app.idle();
    g = app.store.get(g.id)!;
    let open = (await view(g)).exam.open;
    expect(open.questions).toEqual([]);
    expect(open.count).toBeGreaterThan(0);
    expect((await post(g, "submit", { attempt: open.n, answers: {} })).status).toBe(409); // not begun
    expect((await post(g, "answers", { attempt: open.n, answers: {} })).status).toBe(409);

    app.options.timeLimitMs = 400;
    try {
      expect((await post(g, "begin", { attempt: open.n })).status).toBe(200);
      open = (await view(g)).exam.open;
      expect(open.questions.length).toBe(open.count);
      expect(Date.parse(open.deadline) - Date.parse(open.startedAt)).toBe(400);
      // Save correct answers as a draft, never press Submit.
      expect((await post(g, "answers", { attempt: open.n, answers: answers(app.store.get(g.id)!, true) })).status).toBe(200);
      await new Promise((r) => setTimeout(r, 600));
      await app.idle();
    } finally { app.options.timeLimitMs = undefined; }
    g = app.store.get(g.id)!;
    const a = g.exam.attempts[0];
    expect(a.autoSubmitted).toBe(true);
    expect(a.passed).toBe(true);
    expect((await view(g)).exam.history[0].autoSubmitted).toBe(true);
  });

  it("rejects a submit after the deadline and grace period", async () => {
    await ctl("repos", { fullName: "example/late", requireCheck: "continuous-intelligence" });
    await ctl("repos/example/late/pulls", { title: "Late OAuth", author: OWNER, diff: OAUTH, labels: ["learning:light"] });
    await app.idle();
    let g = gateFor("example/late", 1);
    await post(g, "exam"); await app.idle();
    g = app.store.get(g.id)!;
    const a = g.exam.attempts[0];
    await post(g, "begin", { attempt: a.n });
    a.deadline = new Date(Date.now() - 60_000).toISOString(); // pretend the clock ran out a minute ago
    expect((await post(g, "submit", { attempt: a.n, answers: answers(g, true) })).status).toBe(409);
  });
});

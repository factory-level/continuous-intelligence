/**
 * Weekly mode (the default) end to end, offline: fake GitHub ⇄ App, with a clock the test moves.
 * PRs merge freely and accrue learning debt; only an overdue weekly review blocks, and taking it unblocks.
 */
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { composeApp } from "../../src/app/compose.js";
import { MemoryLedger } from "../../src/app/ledger.js";
import type { Gate } from "../../src/app/store.js";
import { createFakeGitHub } from "../../src/dev/fake-github.js";

const ROOT = join(import.meta.dirname, "../..");
const APP_ID = "4243", SECRET = "whsec-weekly", OWNER = "dev", POLICY = ".continuous-intelligence/policy.yml";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const asDiff = (path: string, file: string) =>
  `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n` + readFileSync(join(ROOT, file), "utf8").split("\n").map((l) => `+${l}`).join("\n") + "\n";
const OAUTH = asDiff("src/auth/oauth.ts", "test/act/fixtures/demo-app/src/auth/oauth.ts");
const ACCOUNTS = asDiff("src/db/accounts.ts", "test/e2e/fixtures/billing-service/src/db/accounts.ts");
const README = "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-old\n+new\n";
const at = (iso: string) => Date.parse(iso);

const listen = (s: import("node:http").Server) => new Promise<string>((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));
const open: Array<{ close: () => void }> = [];
afterEach(() => { open.splice(0).forEach((s) => s.close()); });

/** A fresh fake GitHub, App and ledger. `clock.now` is the App's learning-debt clock. */
async function world(start = "2026-12-07T10:00:00Z") {
  const clock = { now: at(start) };
  const ledger = new MemoryLedger();
  const fake = createFakeGitHub({ appId: APP_ID, publicKey, webhookUrl: "http://placeholder", webhookSecret: SECRET, log: () => {} });
  const gh = await listen(fake.server); open.push(fake.server);
  const app = composeApp({ githubApi: gh, appId: APP_ID, privateKey, webhookSecret: SECRET, publicUrl: "http://127.0.0.1:7430", home: mkdtempSync(join(tmpdir(), "ci-weekly-")),
    owner: OWNER, mode: "offline", ledger, log: () => {}, now: () => clock.now, sweepMs: 0 });
  const appUrl = await listen(app.server); open.push(app.server);
  fake.setWebhookUrl(`${appUrl}/webhook`);

  const ctl = async (path: string, body?: unknown) =>
    (await fetch(`${gh}/_fake/${path}`, body === undefined ? {} : { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } })).json() as Promise<any>;
  const repo = (fullName: string, policy?: string) => ctl("repos", { fullName, requireCheck: "continuous-intelligence", files: policy ? { [POLICY]: policy } : {} });
  const pr = async (fullName: string, body: Record<string, unknown>) => { const r = await ctl(`repos/${fullName}/pulls`, { author: OWNER, labels: ["learning:medium"], ...body }); await app.idle(); return r.number as number; };
  /** The latest check run on the PR head, with its output. */
  const check = async (fullName: string, n: number) => {
    const ms = await ctl(`repos/${fullName}/pulls/${n}/merge-state`);
    const run = (await ctl(`repos/${fullName}/pulls/${n}/checks`) as any[]).at(-1);
    return { mergeable: ms.mergeable as boolean, conclusion: run.conclusion as string, title: run.output.title as string, summary: run.output.summary as string, details_url: run.details_url as string };
  };
  const gateFor = (fullName: string, n: number) => app.store.forPr(fullName, n).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)!;
  const debt = (project: string) => app.debts.find(project, OWNER)!;
  const api = (project: string, what = "", body?: unknown) => fetch(`${appUrl}/api/review/${encodeURIComponent(project)}${what ? `/${what}` : ""}`,
    body === undefined && !what ? {} : { method: "POST", body: JSON.stringify(body ?? {}), headers: { "content-type": "application/json" } });
  const reviewGate = (project: string) => app.reviews.get(debt(project).reviewId!)!;

  /** Opens the review page (which starts the exam), begins and submits. */
  async function takeReview(project: string, correct: boolean | ((conceptId: string) => boolean)) {
    expect((await api(project)).status).toBe(200);
    await app.idle();
    let g = reviewGate(project);
    expect(g.exam.status).toBe("ready");
    const n = g.exam.attempts.at(-1)!.n;
    expect((await api(project, "begin", { attempt: n })).status).toBe(200);
    expect((await api(project, "submit", { attempt: n, answers: answers(g, correct) })).status).toBe(202);
    await app.idle();
    g = reviewGate(project);
    return { g, attempt: g.exam.attempts.find((a) => a.n === n)! };
  }
  return { clock, ledger, app, appUrl, ctl, repo, pr, check, gateFor, debt, api, reviewGate, takeReview };
}

/** A learner who knows (or doesn't) the answers, reading the keys the browser never sees. */
function answers(g: Gate, correct: boolean | ((conceptId: string) => boolean)) {
  const q = g.exam.attempts.at(-1)!.questions;
  const ok = (c: string) => typeof correct === "function" ? correct(c) : correct;
  return Object.fromEntries(q.map((x) => [x.id, x.kind === "mcq" ? (ok(x.conceptId) ? x.answerIndex : (x.answerIndex! + 1) % x.choices!.length)
    : ok(x.conceptId) ? `${(x.rubric ?? []).map((r) => r.split(" / ")[0]).join(", ")}. ${"I traced this through the code in the diff and the reasoning holds. ".repeat(5)}` : "not sure"]));
}

describe("weekly learning debt (default mode)", () => {
  it("lets a PR merge, records its owed concepts as debt, and writes their questions ahead", async () => {
    const w = await world();
    await w.repo("example/web");
    const n = await w.pr("example/web", { title: "Implement OAuth", diff: OAUTH });
    const c = await w.check("example/web", n);
    expect(c.conclusion).toBe("success");
    expect(c.mergeable).toBe(true);
    expect(c.title).toBe("Added to your weekly review. Ready to merge");
    // Mon 7 Dec + 2 days → Fri 11 Dec.
    expect(c.summary).toMatch(/^\d+ concepts? added to this week's review for \*\*example\/web\*\* \(due Fri 11 Dec\)\. Open debt: \d+\./);
    expect(c.details_url).toBe("http://127.0.0.1:7430/review/example%2Fweb");
    const g = w.gateFor("example/web", n);
    expect(g.status).toBe("deferred");
    const f = w.debt("example/web");
    expect(f.items.map((i) => i.concept)).toEqual(g.owed);
    expect(f.items.every((i) => i.status === "open" && i.dueDate === "2026-12-11" && i.repo === "example/web" && i.pr === n)).toBe(true);
    // Questions were generated in the background, after the check, for each new item.
    expect(f.items.every((i) => i.questions!.length >= 3 && i.questionsLevel === "medium")).toBe(true);
    // How long it took, for tuning questionsPerConcept.
    expect(f.items.every((i) => typeof i.questionsMs === "number" && i.questionsMs >= 0)).toBe(true);
  });

  it("dedupes: a concept already in the review is not added again", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    const before = w.debt("example/web").items.length;
    const n = await w.pr("example/web", { title: "OAuth again", diff: OAUTH });
    expect(w.debt("example/web").items).toHaveLength(before);
    const c = await w.check("example/web", n);
    expect(c.conclusion).toBe("success");
    expect(c.title).toBe("Already in your weekly review. Ready to merge");
  });

  it("warns in the success summary when items are due within two days", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    w.clock.now = at("2026-12-10T09:00:00Z"); // Thu: the first items are due Fri 11 Dec, within warnDays
    const n = await w.pr("example/web", { title: "Accounts", diff: ACCOUNTS });
    const c = await w.check("example/web", n);
    expect(c.conclusion).toBe("success");
    expect(c.summary).toMatch(/Open debt \d+\/30; \d+ due Fri 11 Dec: blocks after Fri 18 Dec if unpaid/);
  });

  it("shares one debt pool between repos that name the same project", async () => {
    const w = await world();
    await w.repo("example/api", "project: platform\n");
    await w.repo("example/worker", "project: platform\n");
    await w.repo("example/solo");
    await w.pr("example/api", { title: "OAuth", diff: OAUTH });
    const n = await w.pr("example/worker", { title: "OAuth and accounts", diff: OAUTH + ACCOUNTS });
    await w.pr("example/solo", { title: "OAuth", diff: OAUTH });
    const f = w.debt("platform");
    expect(f.items.filter((i) => i.concept === "oauth2")).toHaveLength(1); // once, from the api repo
    expect(f.items.find((i) => i.concept === "oauth2")!.repo).toBe("example/api");
    expect(f.items.some((i) => i.repo === "example/worker")).toBe(true);
    expect(w.debt("example/solo").items.map((i) => i.concept)).toContain("oauth2"); // a different project has its own pool
    expect((await w.check("example/worker", n)).details_url).toBe("http://127.0.0.1:7430/review/platform");
  });

  it("blocks the project's PRs once debt is past due + grace, but lets hotfixes, reverts and docs through", async () => {
    const w = await world();
    await w.repo("example/api", "project: platform\n");
    await w.repo("example/worker", "project: platform\n");
    await w.repo("example/other");
    const first = await w.pr("example/api", { title: "OAuth", diff: OAUTH });
    // Due Fri 11 Dec; 7 days' grace → blocks from Sat 19 Dec 00:00 UTC.
    w.clock.now = at("2026-12-18T23:00:00Z");
    await w.pr("example/other", { title: "Accounts", diff: ACCOUNTS }); // another project, whose debt is not yet due
    expect((await w.check("example/worker", await w.pr("example/worker", { title: "Accounts", diff: ACCOUNTS }))).conclusion).toBe("success");
    w.clock.now = at("2026-12-19T00:00:00Z");
    const n = await w.pr("example/worker", { title: "More accounts", diff: ACCOUNTS + "+// more\n" });
    const c = await w.check("example/worker", n);
    expect(c.conclusion).toBe("action_required");
    expect(c.mergeable).toBe(false);
    expect(c.summary).toMatch(/^Weekly review overdue for \*\*platform\*\*: \d+ concepts?, oldest from Mon 7 Dec\. \*\*\[Take the review\]\(http:\/\/127\.0\.0\.1:7430\/review\/platform\)\*\*/);
    expect(w.gateFor("example/worker", n).status).toBe("blocked");
    // The sweep re-checks the project's earlier PRs, which were green.
    await w.app.sweep(); await w.app.idle();
    expect((await w.check("example/api", first)).conclusion).toBe("action_required");
    // Still allowed while blocked (and they still accrue debt).
    const hot = await w.pr("example/worker", { title: "Fix prod", diff: OAUTH, labels: ["hotfix"] });
    expect((await w.check("example/worker", hot)).conclusion).toBe("success");
    expect((await w.check("example/worker", hot)).summary).toMatch(/merges anyway because it is labelled hotfix/);
    const rev = await w.pr("example/worker", { title: 'Revert "OAuth"', diff: OAUTH });
    expect((await w.check("example/worker", rev)).conclusion).toBe("success");
    const docs = await w.pr("example/worker", { title: "Docs", diff: README });
    expect((await w.check("example/worker", docs)).conclusion).toBe("success");
    // Another project is not blocked by this one.
    expect((await w.check("example/other", 1)).conclusion).toBe("success");
  });

  it("also blocks when open debt is over maxDebt, and not because of the PR's own new concepts", async () => {
    const w = await world();
    await w.repo("example/capped", "weekly:\n  maxDebt: 1\n");
    const first = await w.pr("example/capped", { title: "OAuth and accounts", diff: OAUTH + ACCOUNTS });
    expect(w.debt("example/capped").items.length).toBeGreaterThan(1);
    expect((await w.check("example/capped", first)).conclusion).toBe("success"); // its own debt never blocks it
    const n = await w.pr("example/capped", { title: "Small change", diff: OAUTH });
    const c = await w.check("example/capped", n);
    expect(c.conclusion).toBe("action_required");
    expect(c.summary).toMatch(/is over its cap: \d+ of at most 1 concepts open/);
  });

  it("a passed review pays the debt, records it in the ledger, and turns blocked checks green", async () => {
    const w = await world();
    await w.repo("example/api", "project: platform\n");
    await w.repo("example/worker", "project: platform\n");
    await w.pr("example/api", { title: "OAuth", diff: OAUTH });
    await w.pr("example/worker", { title: "Accounts", diff: ACCOUNTS });
    w.clock.now = at("2026-12-21T09:00:00Z");
    const n = await w.pr("example/worker", { title: "Blocked", diff: OAUTH + ACCOUNTS });
    expect((await w.check("example/worker", n)).conclusion).toBe("action_required");

    const view = await (await w.api("platform")).json() as any;
    expect(view.review).toMatchObject({ project: "platform", learner: OWNER, blocked: true });
    expect(view.review.items.every((i: any) => i.overdue)).toBe(true);
    const owed = w.debt("platform").items.map((i) => i.concept);
    const { g, attempt } = await w.takeReview("platform", true);
    // Concepts from both repos in one session, from questions written ahead (no wait on generation).
    expect(new Set(attempt.questions.map((q) => q.conceptId))).toEqual(new Set(owed));
    expect(attempt.source).toMatch(/written ahead/);
    expect(attempt.passed).toBe(true);
    const f = w.debt("platform");
    expect(f.items.every((i) => i.status === "paid" && i.paidAt && i.attempts === 1)).toBe(true);
    // Recorded exactly like a passed per-PR exam: future PRs know these concepts.
    const known = await w.ledger.lookup(OWNER, owed, "medium");
    expect([...known.values()].every((k) => k.known)).toBe(true);
    expect(known.get("oauth2")!.where).toBe("example/api#1");
    expect(g.status).toBe("satisfied"); // nothing left to review
    // The blocked PR re-evaluated by itself.
    const c = await w.check("example/worker", n);
    expect(c.conclusion).toBe("success");
    expect(c.mergeable).toBe(true);
  });

  it("a missed concept stays open and in rotation; a freeze pushes due dates back a week and unblocks", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth and accounts", diff: OAUTH + ACCOUNTS });
    w.clock.now = at("2026-12-21T09:00:00Z");
    const n = await w.pr("example/web", { title: "Blocked", diff: OAUTH });
    expect((await w.check("example/web", n)).conclusion).toBe("action_required");
    const concepts = w.debt("example/web").items.map((i) => i.concept);
    const miss = concepts[0];
    const { g, attempt } = await w.takeReview("example/web", (c) => c !== miss);
    expect(attempt.passed).toBe(false);
    const f = w.debt("example/web");
    expect(f.items.find((i) => i.concept === miss)).toMatchObject({ status: "open", attempts: 1 });
    expect(f.items.filter((i) => i.concept !== miss).every((i) => i.status === "paid")).toBe(true);
    // The next session is ready at once, with the missed concept in it.
    expect(g.owed).toEqual([miss]);
    expect(g.exam.attempts.at(-1)!.graded).toBeUndefined();
    expect((await w.check("example/web", n)).conclusion).toBe("action_required");

    const r = await w.api("example/web", "freeze");
    expect(r.status).toBe(200);
    expect(((await r.json()) as any).review.freezes).toBe(0);
    expect(w.debt("example/web").freezes.used).toHaveLength(1);
    expect(w.debt("example/web").items.find((i) => i.concept === miss)!.dueDate).toBe("2026-12-18");
    await w.app.idle();
    expect((await w.check("example/web", n)).conclusion).toBe("success");
    expect((await w.api("example/web", "freeze")).status).toBe(409); // one per four weeks
  });

  it("uses the evaluated repo's weekly settings, and says when they differ from the project's last ones", async () => {
    const w = await world();
    await w.repo("example/api", "project: platform\nweekly:\n  reviewDay: monday\n");
    await w.repo("example/worker", "project: platform\n");
    await w.pr("example/api", { title: "OAuth", diff: OAUTH }); // Mon 7 Dec + 2 → due Mon 14 Dec
    expect(w.debt("platform").items[0].dueDate).toBe("2026-12-14");
    const n = await w.pr("example/worker", { title: "Accounts", diff: ACCOUNTS }); // worker's settings: Friday
    expect(w.debt("platform").items.find((i) => i.repo === "example/worker")!.dueDate).toBe("2026-12-11");
    const c = await w.check("example/worker", n);
    expect(c.summary).toContain("This repo's weekly settings differ from those last seen for **platform** (from example/api): reviewDay monday → friday.");
    expect(w.debt("platform").cadenceFrom).toBe("example/worker");
  });

  it("settles when two repos in a project disagree about blocking, instead of re-checking each other forever", async () => {
    const w = await world();
    await w.repo("example/api", "project: platform\nweekly:\n  graceDays: 0\n");
    await w.repo("example/worker", "project: platform\n");
    const a = await w.pr("example/api", { title: "OAuth", diff: OAUTH });
    const b = await w.pr("example/worker", { title: "OAuth too", diff: OAUTH });
    w.clock.now = at("2026-12-13T10:00:00Z"); // two days past due: blocks under api's settings, not under worker's
    const settled = await Promise.race([w.pr("example/api", { title: "Docs", diff: ACCOUNTS }).then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 3000))]);
    expect(settled).toBe(true);
    expect((await w.check("example/api", a)).conclusion).toBe("action_required");
    expect((await w.check("example/worker", b)).conclusion).toBe("success");
  });

  it("a session prepared earlier but not begun picks up newer debt, so passing it unblocks", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    const miss = w.debt("example/web").items[0].concept;
    await w.takeReview("example/web", (c) => c !== miss);
    expect(w.reviewGate("example/web").owed).toEqual([miss]);
    const n = await w.pr("example/web", { title: "Accounts", diff: ACCOUNTS });
    w.clock.now = at("2026-12-28T10:00:00Z");
    await w.app.sweep(); await w.app.idle();
    expect((await w.check("example/web", n)).conclusion).toBe("action_required");
    await w.takeReview("example/web", true);
    expect(w.debt("example/web").items.every((i) => i.status === "paid")).toBe(true);
    expect((await w.check("example/web", n)).conclusion).toBe("success");
  });

  it("never swaps the questions of a session that has begun", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    await w.api("example/web"); await w.app.idle();
    const before = w.reviewGate("example/web").exam.attempts.at(-1)!;
    await w.api("example/web", "begin", { attempt: before.n });
    await w.pr("example/web", { title: "Accounts", diff: ACCOUNTS });
    await w.api("example/web"); await w.app.idle();
    expect(w.reviewGate("example/web").exam.attempts.at(-1)!.questions).toEqual(before.questions);
  });

  it("missing a re-check makes the concept owed again; passing it later clears it", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    await w.takeReview("example/web", true);
    const id = w.debt("example/web").items[0].concept;
    const known = async () => (await w.ledger.lookup(OWNER, [id], "light")).get(id)!;
    w.ledger.tweak(OWNER, id, (p) => { p.dueAt = 0; });
    const { g } = await w.takeReview("example/web", false);
    expect(g.exam.attempts.at(-1)!.n).toBeGreaterThan(1);
    expect(await known()).toMatchObject({ known: false, lapsed: true });
    await w.takeReview("example/web", true);
    expect(await known()).toMatchObject({ known: true, lapsed: false });
  });

  it("a grading error keeps the submitted answers, and trying again grades them", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    const real = w.ledger.recordPass.bind(w.ledger);
    w.ledger.recordPass = async () => { throw new Error("DeepTutor is down"); };
    const failed = await w.takeReview("example/web", true);
    expect(failed.g.exam).toMatchObject({ status: "error", error: "DeepTutor is down" });
    const attempts = failed.g.exam.attempts.length;
    w.ledger.recordPass = real;
    expect((await w.api("example/web", "exam", {})).status).toBe(202);
    await w.app.idle();
    expect(w.debt("example/web").items.every((x) => x.status === "paid")).toBe(true);
    expect(w.reviewGate("example/web").exam.attempts).toHaveLength(attempts);
  });

  it("reports a bad weekly setting on the check and carries on with the default", async () => {
    const w = await world();
    await w.repo("example/typo", "weekly:\n  graceDays: soon\n  colour: blue\n");
    const n = await w.pr("example/typo", { title: "OAuth", diff: OAUTH });
    const c = await w.check("example/typo", n);
    expect(c.conclusion).toBe("success");
    expect(c.summary).toContain("weekly.graceDays: must be a whole number of at least 0, not \"soon\"; using the default (7)");
    expect(c.summary).toContain("weekly.colour: unknown setting, ignored");
  });

  it("has the review's exam ready before the learner opens it, once items come due", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    await w.app.sweep(); await w.app.idle();
    expect(w.debt("example/web").reviewId).toBeUndefined(); // not due for days: nothing prepared
    w.clock.now = at("2026-12-10T09:00:00Z"); // due Fri 11 Dec, within warnWithinDays
    await w.app.sweep(); await w.app.idle();
    const g = w.reviewGate("example/web");
    expect(g.exam.status).toBe("ready");
    expect(g.exam.attempts.at(-1)!.source).toMatch(/written ahead/);
    expect(g.exam.attempts.at(-1)!.startedAt).toBeUndefined();
  });

  it("never blocks on an analysis error in weekly mode, unless the project is already blocked; per-pr still blocks", async () => {
    const w = await world();
    const real = w.app.options.extractor;
    const failing = { name: "broken", extract: async () => { throw new Error("extractor exploded"); } };
    await w.repo("example/web");
    await w.repo("example/strict", "gate: per-pr\n");

    w.app.options.extractor = failing;
    const n = await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    let c = await w.check("example/web", n);
    expect(c.conclusion).toBe("success");
    expect(c.mergeable).toBe(true);
    expect(c.title).toBe("Analysis failed. Ready to merge");
    expect(c.summary).toContain("No learning debt was recorded for this push");
    expect(c.summary).toContain("extractor exploded");
    expect(w.gateFor("example/web", n).status).toBe("error");
    expect(w.app.debts.find("example/web", OWNER)?.items ?? []).toHaveLength(0);

    // per-pr is unchanged: an error still needs a re-evaluate.
    const strict = await w.pr("example/strict", { title: "OAuth", diff: OAUTH });
    expect((await w.check("example/strict", strict)).conclusion).toBe("action_required");

    // Re-evaluate retries the analysis, and debt is recorded this time.
    w.app.options.extractor = real;
    await w.ctl(`repos/example/web/pulls/${n}/rerun`, { kind: "requested_action" }); await w.app.idle();
    expect((await w.check("example/web", n)).conclusion).toBe("success");
    expect(w.gateFor("example/web", n).status).toBe("deferred");
    expect(w.debt("example/web").items.length).toBeGreaterThan(0);

    // In a blocked project an error still blocks, like any other PR there.
    w.clock.now = at("2026-12-21T09:00:00Z");
    w.app.options.extractor = failing;
    const late = await w.pr("example/web", { title: "Accounts", diff: ACCOUNTS });
    c = await w.check("example/web", late);
    expect(c.conclusion).toBe("action_required");
    expect(c.summary).toMatch(/^Weekly review overdue for \*\*example\/web\*\*/);
    expect(c.summary).toContain("extractor exploded");
    w.app.options.extractor = real;
  });

  it("treats a diff with no concepts as nothing to learn in weekly mode, not as a failed analysis", async () => {
    const w = await world();
    const real = w.app.options.extractor;
    await w.repo("example/web");
    await w.repo("example/strict", "gate: per-pr\n");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    w.app.options.extractor = { name: "empty", extract: async () => [] };
    const n = await w.pr("example/web", { title: "Typo", diff: README });
    let c = await w.check("example/web", n);
    expect(c.conclusion).toBe("success");
    expect(c.title).toBe("Nothing new to learn. Ready to merge");
    expect(w.gateFor("example/web", n).status).toBe("satisfied");
    expect(c.summary).toMatch(/^This pull request doesn't use any ideas to learn\. Open debt for \*\*example\/web\*\*: \d+\./);
    // per-pr is unchanged: no concepts is still an error there.
    const strict = await w.pr("example/strict", { title: "Typo", diff: README });
    expect(w.gateFor("example/strict", strict).status).toBe("error");
    // While the project is blocked, a docs-only PR merges by the docs rule and says so.
    w.clock.now = at("2026-12-21T09:00:00Z");
    const docs = await w.pr("example/web", { title: "More docs", diff: README.replace("+new", "+newer") });
    c = await w.check("example/web", docs);
    expect(c.conclusion).toBe("success");
    expect(c.summary).toContain("merges anyway because it only changes docs");
    const code = await w.pr("example/web", { title: "Code", diff: OAUTH.replace("oauth.ts", "oauth2.ts") });
    expect((await w.check("example/web", code)).conclusion).toBe("action_required"); // no concepts, but not docs: the block holds
    w.app.options.extractor = real;
  });

  it("keeps the review owner-only", async () => {
    const w = await world();
    await w.repo("example/web");
    await w.pr("example/web", { title: "OAuth", diff: OAUTH });
    expect((await fetch(`${w.appUrl}/api/review/example%2Fweb?learner=someone`)).status).toBe(403);
    expect((await fetch(`${w.appUrl}/api/review/nothing-here`)).status).toBe(404);
  });

  it("leaves gate: per-pr unchanged: the exam blocks the PR", async () => {
    const w = await world();
    await w.repo("example/strict", "gate: per-pr\n");
    await w.repo("example/web");
    const strict = await w.pr("example/strict", { title: "OAuth", diff: OAUTH });
    const c = await w.check("example/strict", strict);
    expect(c.conclusion).toBe("action_required");
    expect(c.title).toBe("Take a short exam to merge");
    expect(c.details_url).toMatch(/\/g\/[0-9a-f]{24}$/);
    expect(w.gateFor("example/strict", strict).status).toBe("owed");
    expect(w.app.debts.find("example/strict", OWNER)).toBeUndefined();
    expect((await w.check("example/web", await w.pr("example/web", { title: "OAuth", diff: OAUTH }))).conclusion).toBe("success");
  });
});

import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { git } from "../../src/core/git.js";
import { DEFAULT_POLICY } from "../../src/core/policy.js";
import { verifySignature } from "../../src/core/record.js";
import { SIGNATURE_HEADER, sessionId, signBody, type SessionPayload } from "../../src/core/session.js";
import { checkBinding } from "../../src/core/binding.js";
import { offlineProvider } from "../../src/providers/offline.js";
import { createTutor } from "../../src/tutor/server.js";

const SECRET = "tutor-secret";
const ROOT = join(import.meta.dirname, "../..");
const answers = (f: string) => JSON.parse(readFileSync(join(ROOT, "test/act/fixtures", f), "utf8"));
const tmp = (p: string) => mkdtempSync(join(tmpdir(), p));
const commitAll = (dir: string, msg: string) => { git(dir, ["add", "-A"]); git(dir, ["-c", "user.name=Dev", "-c", "user.email=d@x", "commit", "-qm", msg]); };

let base: string, origin: string, work: string, vault: string, close: () => void;
let payload: SessionPayload;

beforeAll(async () => {
  origin = tmp("ci-origin-"); git(origin, ["init", "-q", "--bare", "-b", "main"]);
  work = tmp("ci-work-");
  git(work, ["init", "-q", "-b", "main"]); git(work, ["remote", "add", "origin", origin]);
  writeFileSync(join(work, "README.md"), "demo\n"); commitAll(work, "init");
  const baseSha = git(work, ["rev-parse", "HEAD"]);
  git(work, ["checkout", "-q", "-b", "feature/oauth"]);
  mkdirSync(join(work, "src/auth"), { recursive: true });
  writeFileSync(join(work, "src/auth/oauth.ts"), readFileSync(join(ROOT, "test/act/fixtures/demo-app/src/auth/oauth.ts")));
  commitAll(work, "Implement OAuth authentication");
  git(work, ["push", "-q", "origin", "main", "feature/oauth"]);
  const headSha = git(work, ["rev-parse", "HEAD"]);
  const range = [baseSha, headSha];
  payload = { repo: "example/demo-app", pr: 42, title: "Implement OAuth authentication", learner: "dev", headRef: "feature/oauth", headSha, baseSha,
    cloneUrl: origin, level: "medium", policy: DEFAULT_POLICY, diff: git(work, ["diff", ...range]), files: git(work, ["diff", "--name-only", ...range]).split("\n") };

  vault = tmp("ci-vault-");
  const { server } = createTutor({ provider: offlineProvider, vault, secret: SECRET, home: tmp("ci-home-"), publicUrl: "http://tutor.test", log: () => {} });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(() => close());

const register = (body: string, sig = signBody(body, SECRET)) =>
  fetch(`${base}/api/sessions`, { method: "POST", body, headers: { [SIGNATURE_HEADER]: sig, "content-type": "application/json" } });
async function until(id: string, pred: (s: any) => boolean) {
  for (let i = 0; i < 100; i++) { const s = await (await fetch(`${base}/api/s/${id}`)).json(); if (pred(s)) return s; await new Promise((r) => setTimeout(r, 30)); }
  throw new Error("timeout");
}

describe("tutor", () => {
  it("rejects unsigned registrations", async () => {
    expect((await register(JSON.stringify(payload), "0".repeat(64))).status).toBe(401);
  });

  it("runs the full learn → fail → remedial → retake → pass → push loop", async () => {
    const res = await register(JSON.stringify(payload));
    expect(res.status).toBe(201);
    const { id, url } = await res.json();
    expect(id).toBe(sessionId(payload.repo, payload.pr, payload.headSha));
    expect(url).toBe(`http://tutor.test/s/${id}`);
    expect((await register(JSON.stringify(payload))).status).toBe(200); // idempotent

    let s = await until(id, (x) => x.status === "ready");
    expect(s.lessons.map((l: any) => l.conceptId)).toEqual(["oauth2", "jwt"]);
    expect(s.lessons[0].html).toContain("<p>");
    expect(JSON.stringify(s.attempt)).not.toContain("answerIndex"); // answer keys never reach the browser
    expect(await (await fetch(`${base}/s/${id}`)).text()).toContain("Continuous Intelligence Tutor");

    expect((await fetch(`${base}/api/s/${id}/submit`, { method: "POST", body: JSON.stringify({ attempt: 9, answers: {} }) })).status).toBe(409);
    expect((await fetch(`${base}/api/s/${id}/submit`, { method: "POST", body: JSON.stringify({ attempt: 1, answers: answers("answers-fail.json") }) })).status).toBe(202);
    s = await until(id, (x) => x.status === "ready" && x.attempt?.n === 2);
    expect(s.history[0].passed).toBe(false);
    expect(s.history[0].remedialHtml).toContain("Remedial course");
    expect(existsSync(s.history[0].remedialPath)).toBe(true);

    await fetch(`${base}/api/s/${id}/submit`, { method: "POST", body: JSON.stringify({ attempt: 2, answers: answers("answers-pass.json") }) });
    s = await until(id, (x) => x.status === "passed");
    expect(s.push.ok).toBe(true);
    expect(existsSync(join(vault, "ContinuousIntelligence/oauth2.md"))).toBe(true);

    // The pushed commit carries a valid signed record and only touches the state dir.
    git(work, ["fetch", "-q", "origin"]);
    const pushed = git(work, ["rev-parse", "origin/feature/oauth"]);
    expect(pushed).toBe(s.push.commit);
    const record = JSON.parse(git(work, ["show", `${pushed}:.continuous-intelligence/records/pr-42.json`]));
    expect(verifySignature(record, SECRET)).toBe(true);
    expect(record.codeCommit).toBe(payload.headSha);
    expect(checkBinding(work, record.codeCommit, pushed)).toEqual({ ok: true });
  });

  it("refuses to push when the PR gained code after the session was created", async () => {
    git(work, ["checkout", "-q", "feature/oauth"]); git(work, ["reset", "-q", "--hard", payload.headSha]);
    const p2: SessionPayload = { ...payload, pr: 43, level: "comprehensive" }; // medium notes in the vault do not cover comprehensive
    const { id } = await (await register(JSON.stringify(p2))).json();
    await until(id, (x) => x.status === "ready");
    writeFileSync(join(work, "src/auth/oauth.ts"), "// changed\n"); commitAll(work, "more code");
    git(work, ["push", "-q", "-f", "origin", "HEAD:feature/oauth"]);
    await fetch(`${base}/api/s/${id}/submit`, { method: "POST", body: JSON.stringify({ attempt: 1, answers: answers("answers-pass.json") }) });
    const s = await until(id, (x) => x.status === "passed");
    expect(s.push.ok).toBe(false);
    expect(s.push.message).toMatch(/changed after this assessment/);
    expect(s.push.recordJson).toContain('"pr": 43');
  });
});

import { cleanVerdict } from "../../src/tutor/deeptutor.js";
describe("judge feedback", () => {
  it("drops the emoji verdict and its label, keeping the explanation", () => {
    expect(cleanVerdict("❌ **Incorrect** (not yet attempted): The answer misses QoS.")).toBe("The answer misses QoS.");
    expect(cleanVerdict("⚠️ Partially correct — names retain but not QoS.")).toBe("names retain but not QoS.");
    expect(cleanVerdict("✅ Correct. Good.")).toBe("Good.");
  });
});

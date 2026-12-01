import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { checkBinding } from "../../src/core/binding.js";
import { git } from "../../src/core/git.js";

let repo: string;
const commit = (file: string, text: string) => {
  mkdirSync(join(repo, file, ".."), { recursive: true });
  writeFileSync(join(repo, file), text);
  git(repo, ["add", "-A"]);
  git(repo, ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", file]);
  return git(repo, ["rev-parse", "HEAD"]);
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "ci-binding-"));
  git(repo, ["init", "-q", "-b", "main"]);
});

describe("checkBinding", () => {
  it("accepts later commits that only touch the state dir", () => {
    const code = commit("src/a.ts", "1");
    commit(".continuous-intelligence/records/pr-1.json", "{}");
    expect(checkBinding(repo, code)).toEqual({ ok: true });
  });
  it("rejects code changes after the assessment", () => {
    const code = commit("src/a.ts", "1");
    commit("src/a.ts", "2");
    const r = checkBinding(repo, code);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/src\/a.ts/);
  });
  it("rejects unknown or malformed commits", () => {
    commit("src/a.ts", "1");
    expect(checkBinding(repo, "b".repeat(40)).ok).toBe(false);
    expect(checkBinding(repo, "abc").ok).toBe(false);
  });
});

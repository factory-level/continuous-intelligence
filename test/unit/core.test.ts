import { describe, expect, it } from "vitest";
import { levelFromLabels } from "../../src/core/levels.js";
import { parsePolicy, DEFAULT_POLICY, filterDiff, inScope } from "../../src/core/policy.js";
import { canonicalJson, sha256, signRecord, verifySignature, type AssessmentRecord } from "../../src/core/record.js";
import { checkAssessment, checkEvidence, type CheckInput } from "../../src/core/verify.js";

const SECRET = "s3cret";
const base: AssessmentRecord = {
  version: 1, pr: 42, level: "medium", learner: "dev", codeCommit: "a".repeat(40),
  concepts: ["oauth2"], priorKnowledge: [], score: 0.9, passed: true,
  evidence: [{ concept: "oauth2", source: "assessment", notePath: "ContinuousIntelligence/oauth2.md", sha256: sha256("x"), chars: 200 }],
  provider: "offline", ts: "2026-11-30T00:00:00Z",
};
const input = (over: Partial<CheckInput> = {}): CheckInput => ({
  pr: 42, labelLevel: "medium", policy: DEFAULT_POLICY, record: signRecord(base, SECRET), secret: SECRET,
  binding: () => ({ ok: true }), ...over,
});

describe("labels", () => {
  it("picks the strictest assessed level", () => {
    expect(levelFromLabels(["bug", "learning:light", "learning:comprehensive"])).toBe("comprehensive");
    expect(levelFromLabels(["learning:exempt", "learning:light"])).toBe("light");
    expect(levelFromLabels(["learning:exempt"])).toBe("exempt");
    expect(levelFromLabels(["learning:bogus"])).toBeUndefined();
  });
});

describe("policy", () => {
  it("parses and validates", () => {
    expect(parsePolicy("allowExempt: true\ndefaultLevel: light\nminExplanationChars: { medium: 10 }"))
      .toEqual({ allowExempt: true, defaultLevel: "light", minExplanationChars: { medium: 10 } });
    expect(() => parsePolicy("defaultLevel: huge")).toThrow();
  });
});

describe("signing", () => {
  it("is key-order independent and detects tampering", () => {
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: 3 }] })).toBe('{"a":[{"c":3,"d":2}],"b":1}');
    const signed = signRecord(base, SECRET);
    expect(verifySignature(signed, SECRET)).toBe(true);
    expect(verifySignature({ ...signed, score: 1 }, SECRET)).toBe(false);
    expect(verifySignature(signed, "other")).toBe(false);
    expect(verifySignature(base, SECRET)).toBe(false);
  });
});

describe("assessment check", () => {
  it("passes a valid record", () => expect(checkAssessment(input()).ok).toBe(true));
  it("fails without a label or default", () => expect(checkAssessment(input({ labelLevel: undefined })).summary).toBe("No learning level"));
  it("uses the policy default level", () => expect(checkAssessment(input({ labelLevel: undefined, policy: { ...DEFAULT_POLICY, defaultLevel: "light" } })).ok).toBe(true));
  it("fails without a record", () => expect(checkAssessment(input({ record: null })).summary).toBe("Awaiting assessment"));
  it("fails a tampered record", () => expect(checkAssessment(input({ record: { ...signRecord(base, SECRET), score: 1 } })).summary).toBe("Record signature invalid"));
  it("fails when the level is too low", () => expect(checkAssessment(input({ labelLevel: "comprehensive" })).failures.join()).toMatch(/requires comprehensive/));
  it("fails a failed attempt", () => expect(checkAssessment(input({ record: signRecord({ ...base, score: 0.5, passed: false }, SECRET) })).ok).toBe(false));
  it("fails a record for another PR", () => expect(checkAssessment(input({ pr: 7 })).ok).toBe(false));
  it("fails a stale binding", () => expect(checkAssessment(input({ binding: () => ({ ok: false, reason: "code changed" }) })).failures.join()).toMatch(/Stale/));
  it("honours exemption policy", () => {
    expect(checkAssessment(input({ labelLevel: "exempt", record: null })).ok).toBe(false);
    expect(checkAssessment(input({ labelLevel: "exempt", record: null, policy: { ...DEFAULT_POLICY, allowExempt: true } })).ok).toBe(true);
  });
});

describe("evidence check", () => {
  it("passes complete evidence", () => expect(checkEvidence(input()).ok).toBe(true));
  it("fails short explanations", () => {
    const r = signRecord({ ...base, evidence: [{ ...base.evidence[0], chars: 20 }] }, SECRET);
    expect(checkEvidence(input({ record: r })).ok).toBe(false);
  });
  it("fails missing evidence", () => expect(checkEvidence(input({ record: signRecord({ ...base, evidence: [] }, SECRET) })).ok).toBe(false));
});

describe("path filters", () => {
  const block = (a: string, b = a, body = "@@ -1 +1 @@\n-x\n+y\n") => `diff --git a/${a} b/${b}\n--- a/${a}\n+++ b/${b}\n${body}`;
  it("parses a glob or a list and rejects anything else", () => {
    expect(parsePolicy("paths: src/**").paths).toEqual(["src/**"]);
    expect(parsePolicy("paths: [src/**, ./notes/**]\nignorePaths: ['**/*.lock']")).toMatchObject({ paths: ["src/**", "notes/**"], ignorePaths: ["**/*.lock"] });
    expect(parsePolicy("allowExempt: true").paths).toBeUndefined();
    expect(() => parsePolicy("paths: 3")).toThrow();
    expect(() => parsePolicy("ignorePaths: [src, 4]")).toThrow();
  });
  it("includes, ignores, and matches dotfiles with **", () => {
    const p = { paths: ["src/**", "**/*.md"], ignorePaths: ["src/gen/**"] };
    expect(inScope(p, "src/a/b.py")).toBe(true);
    expect(inScope(p, "notes/day1.md")).toBe(true);
    expect(inScope(p, "src/gen/x.py")).toBe(false);
    expect(inScope(p, ".gitignore")).toBe(false);
    expect(inScope({ paths: ["**/*.md"] }, ".github/notes.md")).toBe(true);
    expect(inScope({}, "anything")).toBe(true);
    expect(inScope({}, ".continuous-intelligence/policy.yml")).toBe(false);
  });
  it("keeps only in-scope blocks, counting deletions and either side of a rename", () => {
    const del = "diff --git a/src/old.py b/src/old.py\ndeleted file mode 100644\n--- a/src/old.py\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n";
    const ren = "diff --git a/src/m.py b/lib/m.py\nsimilarity index 100%\nrename from src/m.py\nrename to lib/m.py\n";
    const r = filterDiff(block("src/a.py") + block(".gitignore") + del + ren, { paths: ["src/**"] });
    expect(r.files).toEqual(["src/a.py", "src/old.py", "lib/m.py"]);
    expect(r.skipped).toEqual([".gitignore"]);
    expect(r.diff).not.toContain(".gitignore");
    expect(filterDiff(block("a"), {}).files).toEqual(["a"]);
  });
});

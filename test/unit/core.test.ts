import { describe, expect, it } from "vitest";
import { levelFromLabels } from "../../src/core/levels.js";
import { parsePolicy, DEFAULT_POLICY } from "../../src/core/policy.js";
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

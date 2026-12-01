import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import type { AssessedLevel } from "./levels.js";
import { STATE_DIR } from "./policy.js";

export interface Evidence {
  concept: string;
  /** "assessment" = written in this sitting; "prior" = an earlier vault note reused. */
  source: "assessment" | "prior";
  /** Vault-relative path of the Obsidian note. */
  notePath: string;
  /** sha256 of the learner's explanation text. */
  sha256: string;
  chars: number;
}

export interface AssessmentRecord {
  version: 1;
  pr: number;
  level: AssessedLevel;
  learner: string;
  /** HEAD when the assessment ran; only state-dir changes may follow it. */
  codeCommit: string;
  /** Concepts assessed in this sitting. */
  concepts: string[];
  /** Concepts skipped because the vault already shows them demonstrated at this level or higher. */
  priorKnowledge: string[];
  score: number;
  passed: boolean;
  evidence: Evidence[];
  provider: string;
  ts: string;
  sig?: string;
}

export const recordPath = (pr: number) => join(STATE_DIR, "records", `pr-${pr}.json`);

export const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/** Deterministic JSON: object keys sorted recursively. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function mac(record: AssessmentRecord, secret: string): string {
  const { sig: _sig, ...body } = record;
  return createHmac("sha256", secret).update(canonicalJson(body)).digest("hex");
}

export function signRecord(record: AssessmentRecord, secret: string): AssessmentRecord {
  if (!secret) throw new Error("A signing secret is required (CI_SECRET).");
  return { ...record, sig: mac(record, secret) };
}

export function verifySignature(record: AssessmentRecord, secret: string): boolean {
  if (!secret || typeof record.sig !== "string" || !/^[0-9a-f]{64}$/.test(record.sig)) return false;
  return timingSafeEqual(Buffer.from(record.sig, "hex"), Buffer.from(mac(record, secret), "hex"));
}

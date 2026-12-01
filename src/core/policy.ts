import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { isLevel, type AssessedLevel, type Level } from "./levels.js";

export const STATE_DIR = ".continuous-intelligence";
export const POLICY_FILE = join(STATE_DIR, "policy.yml");

export interface Policy {
  allowExempt: boolean;
  defaultLevel?: Level;
  minExplanationChars: Partial<Record<AssessedLevel, number>>;
}

export const DEFAULT_POLICY: Policy = { allowExempt: false, minExplanationChars: {} };

export function parsePolicy(text: string): Policy {
  const raw = (parse(text) ?? {}) as Record<string, unknown>;
  const policy: Policy = { ...DEFAULT_POLICY, minExplanationChars: {} };
  if (typeof raw.allowExempt === "boolean") policy.allowExempt = raw.allowExempt;
  if (raw.defaultLevel !== undefined) {
    if (!isLevel(raw.defaultLevel)) throw new Error(`policy.defaultLevel is not a level: ${String(raw.defaultLevel)}`);
    policy.defaultLevel = raw.defaultLevel;
  }
  const min = raw.minExplanationChars;
  if (min && typeof min === "object") {
    for (const [k, v] of Object.entries(min)) {
      if (isLevel(k) && k !== "exempt" && typeof v === "number") policy.minExplanationChars[k] = v;
    }
  }
  return policy;
}

export function loadPolicy(repoRoot: string): Policy {
  const path = join(repoRoot, POLICY_FILE);
  return existsSync(path) ? parsePolicy(readFileSync(path, "utf8")) : { ...DEFAULT_POLICY, minExplanationChars: {} };
}

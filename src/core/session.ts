/** Protocol shared by the GitHub Action (runner side) and the tutor server. */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { AssessedLevel } from "./levels.js";
import type { Policy } from "./policy.js";
import { sha256 } from "./record.js";

export const SIGNATURE_HEADER = "x-ci-signature";

export interface SessionPayload {
  repo: string;          // owner/name
  pr: number;
  title?: string;
  learner: string;
  headRef: string;
  headSha: string;
  baseSha: string;
  cloneUrl: string;
  level: AssessedLevel;
  policy: Policy;
  diff: string;
  files: string[];
}

export const sessionId = (repo: string, pr: number, headSha: string) => sha256(`${repo}|${pr}|${headSha}`).slice(0, 16);

export const tutorLink = (baseUrl: string, id: string) => `${baseUrl.replace(/\/+$/, "")}/s/${id}`;

export const signBody = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("hex");

export function verifyBody(body: string, signature: string | undefined, secret: string): boolean {
  if (!secret || !signature || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(signBody(body, secret), "hex"));
}

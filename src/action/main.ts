import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as core from "@actions/core";
import { checkBinding } from "../core/binding.js";
import { levelFromLabels } from "../core/levels.js";
import { loadPolicy } from "../core/policy.js";
import { recordPath, type AssessmentRecord } from "../core/record.js";
import { CHECKS, type CheckName } from "../core/verify.js";

interface PullRequestEvent { pull_request?: { number: number; labels?: Array<{ name: string }> }; number?: number }

function run() {
  const check = core.getInput("check", { required: true }) as CheckName;
  if (!CHECKS[check]) throw new Error(`input 'check' must be 'assessment' or 'evidence', got '${check}'`);
  const secret = core.getInput("secret");
  if (!secret) core.warning("No signing secret provided; every record will fail verification. Set the CI_SECRET repository secret.");
  const repo = process.env.GITHUB_WORKSPACE || process.cwd();

  const eventPath = process.env.GITHUB_EVENT_PATH;
  const event: PullRequestEvent = eventPath && existsSync(eventPath) ? JSON.parse(readFileSync(eventPath, "utf8")) : {};
  const pr = event.pull_request?.number ?? event.number;
  if (!pr) throw new Error("This check only runs on pull_request events.");
  const labels = (event.pull_request?.labels ?? []).map((l) => l.name);

  const file = join(repo, recordPath(pr));
  let record: AssessmentRecord | null = null;
  let recordError: string | undefined;
  if (existsSync(file)) {
    try { record = JSON.parse(readFileSync(file, "utf8")); } catch (e) { recordError = `${recordPath(pr)} is not valid JSON: ${(e as Error).message}`; }
  }

  const result = CHECKS[check]({ pr, labelLevel: levelFromLabels(labels), policy: loadPolicy(repo), record, recordError, secret,
    binding: (c) => checkBinding(repo, c) });

  const title = check === "assessment" ? "Human assessment" : "Knowledge evidence";
  core.info(`continuous-intelligence / ${title} — PR #${pr} — labels: ${labels.join(", ") || "(none)"}`);
  for (const n of result.notes) core.info(`  ${n}`);
  for (const f of result.failures) core.error(f, { title });
  core.setOutput("passed", String(result.ok));
  core.setOutput("summary", result.summary);
  if (result.ok) core.info(`✓ ${result.summary}`);
  else core.setFailed(`✗ ${result.summary}`);
}

try { run(); } catch (e) { core.setFailed((e as Error).message); }

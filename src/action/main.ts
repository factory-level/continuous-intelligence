import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as core from "@actions/core";
import { checkBinding } from "../core/binding.js";
import { tryGit } from "../core/git.js";
import { levelFromLabels, type AssessedLevel } from "../core/levels.js";
import { loadPolicy, STATE_DIR } from "../core/policy.js";
import { recordPath, type AssessmentRecord } from "../core/record.js";
import { SIGNATURE_HEADER, sessionId, signBody, tutorLink, type SessionPayload } from "../core/session.js";
import { CHECKS, checkAssessment, type CheckInput } from "../core/verify.js";

interface PullRequestEvent {
  number?: number;
  pull_request?: {
    number: number; title?: string; labels?: Array<{ name: string }>; user?: { login: string };
    head?: { ref: string; sha: string }; base?: { ref: string; sha: string };
  };
  repository?: { full_name?: string; clone_url?: string };
  sender?: { login: string };
}

type Mode = "assessment" | "evidence" | "tutor";
const TITLES: Record<Mode, string> = { assessment: "Human assessment", evidence: "Knowledge evidence", tutor: "Tutor" };

function context() {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const event: PullRequestEvent = eventPath && existsSync(eventPath) ? JSON.parse(readFileSync(eventPath, "utf8")) : {};
  const pr = event.pull_request?.number ?? event.number;
  if (!pr) throw new Error("This action only runs on pull_request events.");
  const repo = process.env.GITHUB_WORKSPACE || process.cwd();
  // GitHub checks out a merge commit for pull_request; the record is bound to the PR head.
  const head = tryGit(repo, ["rev-parse", "HEAD"]);
  const headSha = event.pull_request?.head?.sha ?? (head.ok ? head.out : "");
  const repoName = event.repository?.full_name ?? process.env.GITHUB_REPOSITORY ?? "local/repo";
  return { event, pr, repo, headSha, repoName, labels: (event.pull_request?.labels ?? []).map((l) => l.name) };
}

function checkInput(ctx: ReturnType<typeof context>, secret: string): CheckInput {
  const file = join(ctx.repo, recordPath(ctx.pr));
  let record: AssessmentRecord | null = null;
  let recordError: string | undefined;
  if (existsSync(file)) {
    try { record = JSON.parse(readFileSync(file, "utf8")); } catch (e) { recordError = `${recordPath(ctx.pr)} is not valid JSON: ${(e as Error).message}`; }
  }
  return { pr: ctx.pr, labelLevel: levelFromLabels(ctx.labels), policy: loadPolicy(ctx.repo), record, recordError, secret,
    binding: (c) => checkBinding(ctx.repo, c, ctx.headSha || "HEAD") };
}

async function summary(lines: string[]) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  try { await core.summary.addRaw(lines.join("\n")).write(); } catch { /* summaries are best-effort */ }
}

/** Registers a tutor session for this PR head. Never fails the job. */
async function registerTutor(ctx: ReturnType<typeof context>, secret: string, tutorUrl: string) {
  const input = checkInput(ctx, secret);
  const level = input.labelLevel ?? input.policy.defaultLevel;
  if (!level || level === "exempt") return core.info(`No tutor needed (level: ${level ?? "none"}).`);
  if (checkAssessment(input).ok) return core.info("A valid passing assessment is already recorded; no tutor session needed.");
  if (!tutorUrl) return core.warning("No tutor-url configured; set the CI_TUTOR_URL repository variable.");
  if (!secret) return core.warning("No secret; cannot register a tutor session.");

  const pr = ctx.event.pull_request;
  const baseSha = pr?.base?.sha;
  const baseRef = pr?.base?.ref ?? "main";
  let base = baseSha && tryGit(ctx.repo, ["cat-file", "-e", `${baseSha}^{commit}`]).ok ? baseSha : "";
  if (!base) {
    const mb = tryGit(ctx.repo, ["merge-base", `origin/${baseRef}`, ctx.headSha]);
    if (!mb.ok) return core.warning(`Cannot compute the PR diff (no base commit). Use actions/checkout with fetch-depth: 0. ${mb.err}`);
    base = mb.out;
  }
  const range = [base, ctx.headSha, "--", ".", `:(exclude)${STATE_DIR}`];
  const diff = tryGit(ctx.repo, ["diff", ...range]);
  const files = tryGit(ctx.repo, ["diff", "--name-only", ...range]);
  if (!diff.ok || !files.ok) return core.warning(`git diff failed: ${!diff.ok ? diff.err : ""}`);

  const payload: SessionPayload = {
    repo: ctx.repoName, pr: ctx.pr, title: pr?.title, learner: pr?.user?.login ?? ctx.event.sender?.login ?? "unknown",
    headRef: pr?.head?.ref ?? "", headSha: ctx.headSha, baseSha: base,
    cloneUrl: ctx.event.repository?.clone_url ?? `https://github.com/${ctx.repoName}.git`,
    level: level as AssessedLevel, policy: input.policy, diff: diff.out, files: files.out.split("\n").filter(Boolean),
  };
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(`${tutorUrl.replace(/\/+$/, "")}/api/sessions`, {
      method: "POST", body, signal: AbortSignal.timeout(10_000),
      headers: { "content-type": "application/json", [SIGNATURE_HEADER]: signBody(body, secret) },
    });
    const out = (await res.json().catch(() => ({}))) as { url?: string; status?: string; created?: boolean; error?: string };
    if (!res.ok) return core.warning(`Tutor rejected the session (${res.status}): ${out.error ?? "unknown error"}`);
    core.notice(`Learn and pass the assessment here: ${out.url}`, { title: "Open your tutor" });
    core.info(`Tutor session ${out.created ? "created" : "already exists"} (${out.status}): ${out.url}`);
    core.setOutput("tutor-url", out.url);
    await summary([`### 🎓 Open your tutor`, ``, `[${out.url}](${out.url})`, ``, `Level **${level}**. The coursework is generated on your machine with your Claude subscription.`]);
  } catch (e) {
    core.warning(`Tutor unreachable at ${tutorUrl}: ${(e as Error).message}. Start it with: continuous-intelligence tutor`, { title: "Tutor" });
  }
}

async function run() {
  const mode = core.getInput("check", { required: true }) as Mode;
  if (!TITLES[mode]) throw new Error(`input 'check' must be 'assessment', 'evidence' or 'tutor', got '${mode}'`);
  const secret = core.getInput("secret");
  const tutorUrl = core.getInput("tutor-url");
  const ctx = context();
  core.info(`continuous-intelligence / ${TITLES[mode]} — ${ctx.repoName}#${ctx.pr} @ ${ctx.headSha.slice(0, 7)} — labels: ${ctx.labels.join(", ") || "(none)"}`);

  if (mode === "tutor") return registerTutor(ctx, secret, tutorUrl);
  if (!secret) core.warning("No signing secret provided; every record will fail verification. Set the CI_SECRET repository secret.");

  const result = CHECKS[mode](checkInput(ctx, secret));
  for (const n of result.notes) core.info(`  ${n}`);
  for (const f of result.failures) core.error(f, { title: TITLES[mode] });
  core.setOutput("passed", String(result.ok));
  core.setOutput("summary", result.summary);
  if (result.ok) return core.info(`✓ ${result.summary}`);

  const exemptOrNoLevel = result.requiredLevel === undefined || result.requiredLevel === "exempt";
  if (tutorUrl && !exemptOrNoLevel) {
    const link = tutorLink(tutorUrl, sessionId(ctx.repoName, ctx.pr, ctx.headSha));
    core.error(`Learn the concepts and take your assessment at ${link}`, { title: "Open your tutor" });
    await summary([`### ✗ ${TITLES[mode]}: ${result.summary}`, ...result.failures.map((f) => `- ${f}`), ``, `**Open your tutor:** [${link}](${link})`]);
  }
  core.setFailed(`✗ ${result.summary}`);
}

run().catch((e) => core.setFailed((e as Error).message));

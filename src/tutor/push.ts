import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkBinding } from "../core/binding.js";
import { git, tryGit } from "../core/git.js";
import { recordPath, type AssessmentRecord } from "../core/record.js";
import type { SessionPayload } from "../core/session.js";
import type { PushResult } from "./store.js";

/**
 * Commits the signed record onto the PR branch from the tutor's own clone and pushes it,
 * using the git credentials of the user running the tutor. Refuses if the branch gained
 * code changes since the assessed commit.
 */
export function pushRecord(workRoot: string, p: SessionPayload, record: AssessmentRecord): PushResult {
  const recordJson = JSON.stringify(record, null, 2) + "\n";
  const dir = join(workRoot, p.repo.replace(/[^\w.-]+/g, "__"));
  try {
    if (!existsSync(join(dir, ".git"))) {
      mkdirSync(dirname(dir), { recursive: true });
      git(workRoot, ["clone", "--quiet", "--no-checkout", p.cloneUrl, dir]);
    } else {
      git(dir, ["remote", "set-url", "origin", p.cloneUrl]);
    }
    const remoteRef = `refs/remotes/origin/${p.headRef}`;
    git(dir, ["fetch", "--quiet", "origin", `+refs/heads/${p.headRef}:${remoteRef}`]);
    const remoteHead = git(dir, ["rev-parse", remoteRef]);
    if (remoteHead !== p.headSha) {
      const b = checkBinding(dir, p.headSha, remoteHead);
      if (!b.ok) return { ok: false, recordJson, message: `The PR branch changed after this assessment was generated (${b.reason}). Re-run the checks to get a new tutor session.` };
    }
    git(dir, ["checkout", "--quiet", "--force", "--detach", remoteHead]);
    const file = join(dir, recordPath(p.pr));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, recordJson);
    git(dir, ["add", recordPath(p.pr)]);
    const email = tryGit(dir, ["config", "user.email"]);
    const name = tryGit(dir, ["config", "user.name"]);
    git(dir, ["-c", `user.name=${name.ok && name.out ? name.out : record.learner}`,
      "-c", `user.email=${email.ok && email.out ? email.out : "continuous-intelligence@localhost"}`,
      "commit", "--quiet", "-m", `Record continuous-intelligence assessment for #${p.pr}`,
      "-m", `Level ${record.level}, score ${Math.round(record.score * 100)}%, assessed commit ${p.headSha.slice(0, 7)}.`]);
    const commit = git(dir, ["rev-parse", "HEAD"]);
    git(dir, ["push", "--quiet", "origin", `HEAD:refs/heads/${p.headRef}`]);
    return { ok: true, commit, message: `Pushed ${commit.slice(0, 7)} to ${p.headRef}. The PR checks will re-run and pass.` };
  } catch (e) {
    const err = e as { stderr?: string; message: string };
    return { ok: false, recordJson, message: `Could not push the record: ${(err.stderr || err.message).trim().slice(0, 400)}` };
  }
}

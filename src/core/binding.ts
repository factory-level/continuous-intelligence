import { STATE_DIR } from "./policy.js";
import { tryGit } from "./git.js";

export type BindingResult = { ok: true } | { ok: false; reason: string };

/**
 * A record is bound to the commit it assessed. It stays valid while every commit after
 * `codeCommit` only touches the state dir (the record itself, policy, notes).
 */
export function checkBinding(repo: string, codeCommit: string, head = "HEAD"): BindingResult {
  if (!/^[0-9a-f]{40}$/.test(codeCommit)) return { ok: false, reason: `record codeCommit is not a full SHA: ${codeCommit}` };
  const exists = tryGit(repo, ["cat-file", "-e", `${codeCommit}^{commit}`]);
  if (!exists.ok) return { ok: false, reason: `assessed commit ${codeCommit.slice(0, 7)} is not in this history (rebased or force-pushed?)` };
  const anc = tryGit(repo, ["merge-base", "--is-ancestor", codeCommit, head]);
  if (!anc.ok) return { ok: false, reason: `assessed commit ${codeCommit.slice(0, 7)} is not an ancestor of ${head}` };
  const diff = tryGit(repo, ["diff", "--name-only", codeCommit, head]);
  if (!diff.ok) return { ok: false, reason: `git diff failed: ${diff.err}` };
  const changed = diff.out.split("\n").filter(Boolean).filter((f) => !f.startsWith(`${STATE_DIR}/`));
  if (changed.length > 0) {
    const list = changed.slice(0, 5).join(", ") + (changed.length > 5 ? ", …" : "");
    return { ok: false, reason: `code changed after the assessment (${list}); reassess the current commit` };
  }
  return { ok: true };
}

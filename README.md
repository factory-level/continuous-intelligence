# Continuous Intelligence Continuous Development

**Short name:** `continuous-intelligence`

A human CI/CD pipeline. Unit tests verify the code is correct. Security scans verify it is safe. **continuous-intelligence verifies that the developer understands it.** You can vibe-code a whole feature, but you can't merge it until you show you understand the concepts it relies on.

```
✓ Unit tests                  Passed
✓ Type checking               Passed
✓ Security scan               Passed
✗ continuous-intelligence / Human assessment     Awaiting assessment
✗ continuous-intelligence / Knowledge evidence   Pending
  Merging is blocked
```

## Workflow

1. Open a PR and add a learning label: `learning:light`, `learning:medium`, `learning:comprehensive`, or `learning:exempt`.
2. `continuous-intelligence assess --pr 42` analyzes the diff and extracts the technical concepts. It skips any concept your Obsidian vault already shows you have demonstrated. Then it runs a personalized test.
3. If you fail, `continuous-intelligence course --pr 42` writes a targeted course into your vault. Study it, then retake the test.
4. When you pass, your own explanations are saved to Obsidian as knowledge notes, and a **signed record** is written to `.continuous-intelligence/records/pr-42.json`. Commit and push the record.
5. The GitHub Action verifies the record, marks both checks as passed, and GitHub allows the merge.

| Label | Requirement | Questions per concept | Pass mark | Min. explanation |
|---|---|---|---|---|
| `learning:light` | Basic conceptual understanding | 1 MCQ, 1 explain | 70% | 40 chars |
| `learning:medium` | Explain implementation and architectural decisions | 2 MCQ, 1 explain | 80% | 120 chars |
| `learning:comprehensive` | Deep understanding, debugging and practical exercises | 2 MCQ, 1 explain, 1 debugging | 85% | 250 chars |
| `learning:exempt` | No assessment, only if `allowExempt: true` in the policy | — | — | — |

## Three parts

| Part | Job | Where |
|---|---|---|
| Skill | Identifies what needs to be learned | `skills/continuous-intelligence/SKILL.md` |
| Local app | Teaches and tests the human, writes Obsidian notes and the signed record | `continuous-intelligence` CLI (`src/cli`) |
| GitHub Action | Enforces the requirement as two checks | `action.yml`, `dist/index.js` (`src/action`) |

### Question generation uses your local Claude subscription

The default `claude` provider runs the `claude` CLI in headless mode (`claude -p --json-schema …`, with tools and MCP disabled). It uses the Claude Code login you already have, so no API key is needed. The `offline` provider is a deterministic, rule-based concept catalog used for tests and air-gapped runs.

**The Action does no AI work.** It only verifies a signed record, so it runs on GitHub-hosted runners, self-hosted runners (`runs-on: self-hosted`), or act. Keep subscription use to your own interactive sessions. A shared team runner that generates questions automatically should use an API key.

## Setup

```bash
npm install && npm run build
npm link                                    # puts `continuous-intelligence` on PATH
continuous-intelligence secret init         # creates ~/.config/continuous-intelligence/secret
gh secret set CI_SECRET < ~/.config/continuous-intelligence/secret
export CI_OBSIDIAN_VAULT=~/Documents/Content  # your Obsidian vault
```

Add the workflow (see `.github/workflows/continuous-intelligence.yml`). In other repos, use `uses: <owner>/continuous-intelligence@v0`. Then make both checks required: **Settings → Rules → Rulesets → Require status checks to pass** (or branch protection) → add `Human assessment` and `Knowledge evidence`.

Optional policy file, `.continuous-intelligence/policy.yml`:

```yaml
allowExempt: false        # permit learning:exempt
defaultLevel: medium      # used when a PR has no learning label
minExplanationChars:      # override per-level evidence minimums
  comprehensive: 400
```

## What the checks verify

**Human assessment**
- The HMAC signature is valid. A hand-edited record fails.
- The record is for this PR.
- The assessed level is at least the label's level.
- The record shows a pass, and the score meets that level's pass mark.
- The record is **bound to the assessed commit**. Every commit after it may only touch `.continuous-intelligence/`. If you change code after the test, you must reassess.

**Knowledge evidence**
- Every assessed concept, plus any prior knowledge reused from the vault, has an Obsidian note entry with a content hash.
- Each explanation is at least the minimum length for the level.

## Testing

```bash
npm test             # vitest unit tests
npm run test:act     # end-to-end with nektos/act: 10 scenarios, including self-hosted host mode
```

The act harness builds a throwaway demo repo with an "Implement OAuth authentication" commit. It records assessments with the offline provider, runs the real workflow under act, and asserts the outcome of each check: no record, valid record, tampered score, code changed after the test, level too low, failed attempt, exempt allowed or denied, missing label, and self-hosted runner.

## Trust model and limits

Personal mode trusts whoever holds `CI_SECRET`. That is enough for personal accountability, but not for team enforcement: a developer who has the secret could sign their own record. Team mode would need authenticated learner identities and a server-side signer (for example a GitHub App that runs the assessment and posts the check itself), with results tied to the exact PR commit.

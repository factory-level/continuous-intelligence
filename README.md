# Continuous Intelligence Continuous Development

**Short name:** `continuous-intelligence`

A human CI/CD pipeline. Unit tests verify the code is correct. Security scans verify it is safe. **continuous-intelligence verifies that the developer understands it.** You can vibe-code a whole feature, but you can't merge it until you show you understand the concepts it relies on.

```
✓ Unit tests                  Passed
✓ Type checking               Passed
✓ Security scan               Passed
✓ continuous-intelligence / Tutor                Open your tutor: http://127.0.0.1:7420/s/3f9c…
✗ continuous-intelligence / Human assessment     Awaiting assessment
✗ continuous-intelligence / Knowledge evidence   Awaiting assessment
  Merging is blocked
```

## How it works: many repos, one DeepTutor, your Claude subscription

```
repo A ─┐  PR event → self-hosted runner → action (check: tutor)
repo B ─┼──────────── HMAC-signed session ────────────► tutor  (continuous-intelligence tutor --backend deeptutor)
repo … ─┘                                                  │  quiz questions + concepts: `claude -p` (your subscription)
                                                           ▼
                              ONE DeepTutor instance (unmodified upstream image, deploy/deeptutor)
                              · one workspace per repository, one chat session per PR head
                              · LLM = built-in `claude_code` provider → your Claude subscription
                              · writes the lesson (and remedial lessons) from your diff; ask it follow-ups
                              · AI judge grades your written answers
                              · question notebook records every attempt: it tracks what you've learned
                                                           │
   you: tutor link → Learn (DeepTutor lesson) → Assess → fail? remedial lesson + fresh questions → pass
   pass → signed record committed to the PR branch → checks re-run → green
```

1. Open a PR with a label: `learning:light`, `learning:medium`, `learning:comprehensive` or `learning:exempt`.
2. The **Tutor** job (on your self-hosted runner) registers the PR head with the tutor. The two checks fail and link to it.
3. Open the link and study the DeepTutor lesson, which is grounded in your diff. Its "Keep learning in DeepTutor" link opens the same lesson in DeepTutor, where you can ask follow-up questions.
4. Take the quiz. If you fail, DeepTutor teaches what you missed in the same chat, and you retake with fresh questions.
5. When you pass, the tutor signs the record and pushes it to the PR branch, and the re-run turns both checks green.

> Why aren't the quiz questions from DeepTutor's own `deep_question` pipeline? With the `claude_code` provider, Claude's safety
> classifier intermittently rejected that pipeline (false positives, even for "photosynthesis"), while DeepTutor's chat and judge
> worked reliably. So the questions come from `claude -p` with a JSON schema, and every attempt is written back into DeepTutor's
> question notebook. To revisit, check whether `deep_question` runs cleanly on your account.

| Label | Requirement | DeepTutor quiz | Pass mark | Min. written answers |
|---|---|---|---|---|
| `learning:light` | Basic conceptual understanding | 1 choice + 1 explain per concept | 70% | 40 chars |
| `learning:medium` | Explain implementation and architectural decisions | 2 choice + 1 explain per concept | 80% | 120 chars |
| `learning:comprehensive` | Deep understanding, debugging and practical exercises | 2 choice + 1 explain + 1 debugging per concept | 85% | 250 chars |
| `learning:exempt` | No assessment, only if `allowExempt: true` in the policy | — | — | — |

**Obsidian is deprecated.** DeepTutor's workspaces, sessions and question notebook are now the record of what you've learned. The record's evidence links to the DeepTutor session. The older `--backend local` tutor and the `assess` CLI still write Obsidian notes; they remain for offline use and the act tests.

## Setup (one machine: your self-hosted runner, the bridge and DeepTutor)

```bash
npm install && npm run build && npm link
continuous-intelligence secret init                       # ~/.config/continuous-intelligence/secret

# 1. One shared DeepTutor (upstream image), LLM = your Claude Code login (~/.claude is mounted)
cd deploy/deeptutor && docker compose up -d
docker cp setup.json ci-deeptutor-deeptutor-1:/tmp/setup.json
docker exec -u deeptutor -e HOME=/home/deeptutor ci-deeptutor-deeptutor-1 \
  python -m deeptutor_cli config apply /tmp/setup.json --home /app     # provider: claude_code
cd -

# 2. The tutor, shared by every repo
continuous-intelligence tutor --backend deeptutor --deeptutor-workspaces deploy/deeptutor/data/user/workspace
```

In **each repo** that installs the action:
- Add the workflow (`.github/workflows/continuous-intelligence.yml` here; use `uses: <owner>/continuous-intelligence@v0`).
- Set the secret: `gh secret set CI_SECRET < ~/.config/continuous-intelligence/secret`.
- Set the repo variable `CI_TUTOR_URL` (default `http://127.0.0.1:7420`).
- Register a self-hosted runner on this machine (`runs-on: self-hosted`).
- Make `Human assessment` and `Knowledge evidence` required checks (Settings → Rules → Rulesets).

Optional `.continuous-intelligence/policy.yml`:

```yaml
allowExempt: false        # permit learning:exempt
defaultLevel: medium      # used when a PR has no learning label
minExplanationChars:      # override the per-level written-answer minimum
  comprehensive: 400
```

## What the checks verify

**Human assessment**
- The HMAC signature is valid. A hand-edited record fails.
- The record is for this PR.
- The level is at least the label's level, and the score meets that level's pass mark.
- The record is **bound to the assessed PR head commit**. Later commits may only touch `.continuous-intelligence/`, so code changed after the quiz means reassessing. It also means a record copied from another repo fails: its commit is not in that repo's history.

**Knowledge evidence**
- Every assessed concept has evidence: the DeepTutor session link and a hash of your written answers.
- The written answers meet the level's minimum length.

## Testing

```bash
npm test                     # vitest unit tests (incl. the local tutor loop against a bare git remote)
npm run test:act             # act: 16 offline scenarios, incl. the local tutor loop on a host-mode (self-hosted) runner
npm run test:e2e             # LIVE: two repos, one DeepTutor, your Claude subscription (needs deploy/deeptutor running)
```

`two-repos.sh` builds `example/demo-app` (OAuth/OIDC) and `example/billing-service` (SQL plus password hashing). Each has its own git history, bare remote and copy of the action, and act runs them as self-hosted runner jobs. Both talk to one bridge and one DeepTutor. Simulated learners answer through the tutor's API, exactly as its browser UI does: demo-app fails once and then passes, billing-service passes first time. The script asserts:
- one DeepTutor workspace per repo, each holding only its own session, with every attempt recorded in DeepTutor's notebook;
- each signed record is pushed to its own PR branch;
- the re-runs pass;
- demo-app's record can't unlock billing-service.

## Trust model and limits

- **Personal mode.** Everything runs on your machine, as you, on your Claude subscription. It is not meant to serve a team: everyone would be using your subscription. Leave DeepTutor bound to `127.0.0.1`, since with its auth off anyone who can reach it is admin.
- **`CI_SECRET` holders can sign records.** That's fine for personal accountability. Team enforcement needs authenticated identities and a server-side signer, such as a GitHub App.
- **Written answers are graded by DeepTutor's AI judge**, with a fallback to `claude -p` grading if the judge is unavailable.

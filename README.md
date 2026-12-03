# Continuous Intelligence, Continuous Development

**`continuous-intelligence`**: a required pull-request check that you can only pass by showing you understand the code you're merging.

Unit tests check that code is correct. Security scans check that it's safe. continuous-intelligence checks that **the person merging it understands it**. You can vibe-code a whole feature, but before it merges you take a short exam on the ideas it depends on. The exam is written from your own diff. Your learning is tracked in a self-hosted [DeepTutor](https://github.com/HKUDS/DeepTutor), and the language model is your own Claude subscription.

```
✓ Unit tests                Passed
✓ Type checking             Passed
✗ continuous-intelligence   Take a short exam to merge   Details →
  Merging is blocked
```

<p align="center">
  <img src="docs/screenshots/review-1-overview-passed.png" width="32%" alt="Overview: the topics this pull request uses">
  <img src="docs/screenshots/real-1-question.png" width="32%" alt="A timed exam question">
  <img src="docs/screenshots/real-9-results-pass.png" width="32%" alt="Results: passed, ready to merge">
</p>

## Contents

- [How it works](#how-it-works)
- [What you need](#what-you-need)
- [Install and self-host](#install-and-self-host)
  - [1. Build the CLI](#1-build-the-cli)
  - [2. Run DeepTutor](#2-run-deeptutor-the-tutoring-workload)
  - [3. Forward GitHub webhooks](#3-forward-github-webhooks)
  - [4. Register the GitHub App](#4-register-the-github-app)
  - [5. Run the App](#5-run-the-app)
  - [6. Turn it on in a repository](#6-turn-it-on-in-a-repository)
  - [7. Keep it running](#7-keep-it-running-systemd)
- [Configuration](#configuration)
- [Operating DeepTutor](#operating-deeptutor)
- [Trust model and limits](#trust-model-and-limits)
- [Development](#development)
- [Alternative: GitHub Action mode](#alternative-github-action-mode)
- [License](#license)

## How it works

```
PR opened / pushed ──webhook──► continuous-intelligence App ──► one required check: "continuous-intelligence"
                                   │ 1. read the diff (only the paths your policy examines)
                                   │ 2. claude -p → the ideas it uses, mapped onto stable concept IDs
                                   │ 3. ask DeepTutor what you've already proven
                                   ▼
   check's Details link ──► Lesson (DeepTutor, written from your diff)  ·  Timed exam (DeepTutor mimic exam)
   fail ──► lesson on what you missed + a retake with fresh questions
   pass ──► recorded in DeepTutor (spaced review starts) ──► check turns green ──► PR can merge
```

- **Only new ideas are examined.** Once you've proven a concept in any repository, it counts everywhere. If a PR only uses ideas you already know, the check goes green straight away, and the exam becomes optional practice.
- **Knowledge stays current.** DeepTutor schedules reviews. When a concept is due, you get an optional refresher, not a block. If you rate it "again" in DeepTutor's practice mode, it has to be proven again.
- **A real exam.** Questions come one at a time. Multiple-choice questions are graded instantly. Written answers are graded by DeepTutor's AI judge against a rubric. The time limit is enforced on the server (10, 20 or 30 minutes by level), and whatever you've written is submitted automatically when time runs out.
- **Only the files you choose.** Glob filters in the base branch's policy decide which changes are examined. For example, examine `src/**` and your Markdown notes, and skip lockfiles. A PR that touches nothing in scope gets a neutral check and merges freely.
- **Personal mode.** With `--owner <login>`, only your own PRs are gated. Bots and other people's PRs get a neutral check.

## What you need

| | Why |
|---|---|
| A Linux machine that stays on (a home server, a VM, your workstation) | Runs the App and DeepTutor. Nothing is hosted for you. macOS should work but is untested. |
| **Node.js 22+** and npm | The CLI and the App |
| **Docker** with Compose v2 | Runs DeepTutor and Redis |
| **[Claude Code](https://docs.claude.com/en/docs/claude-code)**, logged in (`claude` on your `PATH`, credentials in `~/.claude`) | Every language-model call goes through your Claude subscription. No API keys. |
| A GitHub organization you own | The App is registered and installed there |
| A way for GitHub to reach one URL on your machine | Webhooks. [smee.io](https://smee.io) is the easiest; Tailscale Funnel or a reverse proxy also work. |

Resources: DeepTutor and Redis need roughly 1–2 GB of RAM and a few GB of disk for the image. The heavy work runs inside Claude, not on your machine.

## Install and self-host

### 1. Build the CLI

```bash
git clone https://github.com/factory-level/continuous-intelligence.git
cd continuous-intelligence
npm install
npm run build     # bundles dist/cli.js and builds the exam web app into dist/web
npm link          # optional: puts `continuous-intelligence` on your PATH
```

Check that Claude Code works non-interactively, because the App shells out to it:

```bash
claude -p "say ok"
```

### 2. Run DeepTutor (the tutoring workload)

DeepTutor writes the lessons, runs the exams (in mimic mode), grades written answers, and keeps your learning record. This repository runs the **unmodified upstream image** with the configuration in [`deploy/deeptutor/`](deploy/deeptutor):

- **`redis`** stores DeepTutor's queues and cache. Its data is in `deploy/deeptutor/data/redis`.
- **`deeptutor`** runs `ghcr.io/hkuds/deeptutor`. It has two ports, bound to `127.0.0.1` only:
  - API on `127.0.0.1:8001`
  - web UI on `127.0.0.1:3782`

  It mounts your `~/.claude` so DeepTutor's built-in `claude_code` provider (claude-agent-sdk) uses your subscription.
- **Data** lives in `deploy/deeptutor/data/`, which is gitignored. That covers settings, sessions, the question notebook and per-repo workspaces under `data/user/workspace`.

```bash
cd deploy/deeptutor
docker compose up -d

# Point DeepTutor's LLM at your Claude Code login (provider: claude_code, model: sonnet).
docker cp setup.json ci-deeptutor-deeptutor-1:/tmp/setup.json
docker exec -u deeptutor -e HOME=/home/deeptutor ci-deeptutor-deeptutor-1 \
  python -m deeptutor_cli config apply /tmp/setup.json --home /app

# Health check: prints {"status":"ready"}
curl -s http://127.0.0.1:8001/health/ready
cd -
```

Open <http://127.0.0.1:3782> to see DeepTutor's own UI. That's where lessons can be continued, and where practice and reviews happen.

> **macOS (untested).** Claude Code keeps its login in the Keychain there, so mounting `~/.claude` doesn't carry it into the container. Instead:
> 1. Create a long-lived token with `claude setup-token`.
> 2. Add `CLAUDE_CODE_OAUTH_TOKEN=<token>` to the `deeptutor` service's `environment` in `compose.yml`.

### 3. Forward GitHub webhooks

GitHub must be able to reach `/webhook` on the App, and **nothing else**. With smee:

```bash
# create a channel at https://smee.io/new, then:
npx smee-client@5 --url https://smee.io/<your-channel> --target http://127.0.0.1:7430/webhook
```

The App's other pages, and DeepTutor, stay on `127.0.0.1`. That means the check's Details link only opens on this machine. To open it from other devices, put the App behind something that adds authentication, such as Tailscale, and pass that address as `--public-url`.

### 4. Register the GitHub App

One command uses GitHub's App-manifest flow. It sets these permissions: Checks read/write, Pull requests read, Contents read, Metadata read. It subscribes to the `pull_request` and `check_run` events.

```bash
continuous-intelligence app register --org <your-org> --webhook-url https://smee.io/<your-channel>
```

1. Open the printed URL in a browser that is signed in to GitHub as an owner of the org.
2. Click **Create GitHub App**.
3. The App's id, private key and webhook secret are saved (mode 0600) in `~/.config/continuous-intelligence/app/`.
4. Install the App on the repositories you want to gate, using the install link it prints.

### 5. Run the App

```bash
export CI_WEBHOOK_SECRET="$(cat ~/.config/continuous-intelligence/app/webhook-secret)"
continuous-intelligence app \
  --app-id "$(node -p 'require(process.env.HOME + "/.config/continuous-intelligence/app/app.json").id')" \
  --private-key ~/.config/continuous-intelligence/app/private-key.pem \
  --owner <your-github-login> \
  --deeptutor-workspaces "$PWD/deploy/deeptutor/data/user/workspace"
```

It listens on `127.0.0.1:7430`. Its state (checks, exams, cached concept extractions) goes in `~/.local/share/continuous-intelligence/app/`.

| Flag | Default | |
|---|---|---|
| `--owner <login>` | none (everyone) | Personal mode: only this user's PRs are examined |
| `--port` / `--host` | `7430` / `127.0.0.1` | Where the App listens |
| `--public-url <url>` | `http://<host>:<port>` | Base of the check's Details links |
| `--deeptutor-workspaces <dir>` | (required) | The host folder mounted at `/workspace` in the DeepTutor container |
| `--deeptutor-api` / `--deeptutor-ui` | `http://127.0.0.1:8001` / `:3782` | Where DeepTutor is |
| `--github-api` | `https://api.github.com` | GitHub Enterprise Server: `https://<host>/api/v3` |
| `--offline` | off | No DeepTutor or Claude: built-in concepts and questions (for demos and tests) |

Each flag has an environment-variable equivalent: `CI_APP_ID`, `CI_APP_PRIVATE_KEY`, `CI_WEBHOOK_SECRET`, `CI_APP_OWNER`, `CI_APP_PORT`, `CI_APP_HOST`, `CI_APP_URL`, `CI_APP_HOME`, `CI_DEEPTUTOR_WORKSPACES`, `CI_DEEPTUTOR_API`, `CI_DEEPTUTOR_UI`, `CI_DEEPTUTOR_TOKEN`, `CI_GITHUB_API`.

### 6. Turn it on in a repository

1. **Install the App** on the repository (step 4).
2. **Require the check.** Go to *Settings → Rules → Rulesets → New branch ruleset*, target your default branch, enable *Require status checks to pass*, and add **`continuous-intelligence`** with the App as its source. Pinning the check to the App means no workflow can fake it.
3. **Optional:** add a level label to a PR (`learning:light`, `learning:medium`, `learning:comprehensive`), and add a policy file (see [Configuration](#configuration)).

Open a pull request. Within about a minute the check reads **"Take a short exam to merge"**, and its **Details** link opens the exam.

### 7. Keep it running (systemd)

DeepTutor's containers restart on their own (`restart: unless-stopped`). For the App and the webhook forwarder, use user services:

```ini
# ~/.config/systemd/user/continuous-intelligence-app.service
[Unit]
Description=continuous-intelligence GitHub App
After=network-online.target

[Service]
WorkingDirectory=%h/continuous-intelligence
EnvironmentFile=%h/.config/continuous-intelligence/app/env
ExecStart=/usr/bin/env node dist/cli.js app --private-key %h/.config/continuous-intelligence/app/private-key.pem \
  --deeptutor-workspaces %h/continuous-intelligence/deploy/deeptutor/data/user/workspace
Restart=on-failure

[Install]
WantedBy=default.target
```

```ini
# ~/.config/systemd/user/continuous-intelligence-smee.service
[Unit]
Description=Forward GitHub webhooks to continuous-intelligence
After=network-online.target

[Service]
ExecStart=/usr/bin/env npx smee-client@5 --url https://smee.io/<your-channel> --target http://127.0.0.1:7430/webhook
Restart=always

[Install]
WantedBy=default.target
```

The `env` file holds `CI_APP_ID=…`, `CI_WEBHOOK_SECRET=…` and `CI_APP_OWNER=…` (mode 0600). Make sure `claude` is on the service's `PATH`: add `Environment=PATH=…` if it lives in `~/.local/bin`. Then:

```bash
systemctl --user daemon-reload
systemctl --user enable --now continuous-intelligence-app continuous-intelligence-smee
loginctl enable-linger "$USER"     # keep user services running when you're logged out
```

## Configuration

### Levels

Set the level with a PR label. Without a label, the policy's `defaultLevel` applies, or `medium` if there's none.

| Label | What it asks | Questions per concept | Pass mark | Time limit | Min. written answer |
|---|---|---|---|---|---|
| `learning:light` | Basic conceptual understanding | 1 choice + 1 written | 70% | 10 min | 40 chars |
| `learning:medium` | Explain the implementation and design decisions | 2 choice + 1 written | 80% | 20 min | 120 chars |
| `learning:comprehensive` | Deep understanding, debugging, practical exercises | 2 choice + 1 written + 1 debugging | 85% | 30 min | 250 chars |
| `learning:exempt` | No exam. Only honored if the policy has `allowExempt: true` | | | | |

Raising a PR's level reopens concepts that were proven only at a lower level.

### Policy file

`.continuous-intelligence/policy.yml` is read from the **base** branch, so a PR can't loosen its own rules.

```yaml
allowExempt: false                 # honor the learning:exempt label
defaultLevel: medium               # level when a PR has no learning label
minExplanationChars:               # override the minimum written-answer length per level
  comprehensive: 400
paths: ["src/**", "**/*.md"]       # examine only changes to these files (default: every file)
ignorePaths: ["src/generated/**"]  # never examine these
```

Path filters:
- A changed file counts when it matches some `paths` glob (or `paths` is unset) and no `ignorePaths` glob. `**` also matches dotfiles.
- If no file counts, the check is neutral and the PR can merge. Otherwise the exam is written from the counted files' changes only.
- Files under `.continuous-intelligence/` never count, so changing the policy doesn't need an exam. The change still shows in the PR for review.

## Operating DeepTutor

- **Security.** DeepTutor runs with its own auth off. Anyone who can reach ports 8001 or 3782 is its admin, so **keep them bound to `127.0.0.1`**. Never expose them through your webhook tunnel. Only the App's `/webhook` should be public.
- **Who uses it.** One instance serves every repository. Each repository gets its own DeepTutor workspace and chat sessions. Your learning record lives in one learner workspace, so what you prove in one repo counts in all of them.
- **Back up** `deploy/deeptutor/data/` (your learning record) and `~/.local/share/continuous-intelligence/app/` (checks and exam history). Both are plain files; stop the containers for a consistent copy.
- **Update** with `docker compose pull && docker compose up -d` in `deploy/deeptutor/`. To keep a known-good version, pin `ghcr.io/hkuds/deeptutor:<tag>` in `compose.yml`. Re-run the `config apply` step if a new version resets settings.
- **Logs:** `docker compose logs -f deeptutor`. The App logs to stdout, one line per check transition, for example `owner/repo#12 @abc1234 → owed`.
- **If DeepTutor is down,** checks show "Something went wrong. Click Re-evaluate to try again". Exams and grading fall back to `claude -p` where they can.
- **Long chats.** Lessons, and lessons on what you missed, run in a fresh DeepTutor session whenever a chat outgrows DeepTutor's history budget.
- **Why the questions aren't from DeepTutor's `deep_question` pipeline.** With the `claude_code` provider, Claude's safety classifier intermittently rejected that pipeline, even for harmless topics. Exams instead use DeepTutor's **mimic** mode, seeded with a reference exam from `claude -p`, which ran without refusals. If mimic fails, `claude -p` questions are used directly.

## Trust model and limits

- **A commitment device, not a security boundary.** The exam is open book and runs on your machine, on your Claude subscription. It keeps you honest; it won't stop a determined cheater.
- **Built for one person.** Every model call uses the operator's Claude subscription, so serving a team means everyone is using one person's account. Personal mode (`--owner`) is the intended setup.
- **The check can't be forged by a workflow.** It comes from the App, and the ruleset pins the required check to the App's id.
- **Answer keys never reach the browser.** The time limit is enforced on the server, and anything submitted after the deadline plus a 15-second grace period is rejected.

## Development

```bash
npm install
npm run typecheck
npm test                 # unit tests, including the whole App against an in-process fake GitHub (offline)
npm run build
cd web && npm run dev    # exam UI with hot reload; proxies /api to an App on :7430
```

`continuous-intelligence fake-github` is a local stand-in for github.com. It covers App JWT auth, PRs and diffs, check runs, signed webhooks, and a ruleset with a required check. The App can be developed end to end without touching GitHub.

Live end-to-end tests need DeepTutor running and use your Claude subscription:

```bash
npm run test:e2e:app     # the App against fake GitHub, three repos, one DeepTutor
npm run test:e2e         # Action mode: two repos, one DeepTutor
npm run test:act         # Action mode under act (offline scenarios)
```

Layout:
- `src/app/` holds the GitHub App: webhook handling, gates, exams and grading.
- `src/core/` holds the levels, policy and path filters.
- `src/providers/` and `src/tutor/` hold the Claude and DeepTutor integrations.
- `web/` is the exam UI (React, Tailwind and shadcn/ui; see [DESIGN.md](DESIGN.md)).
- `deploy/deeptutor/` is the DeepTutor deployment.
- `docs/` holds the design notes, the research spikes (`docs/spikes/`) and the screenshots.
- `examples/` holds the workflow for Action mode.
- `skills/` holds an agent skill that helps a developer prepare for the exam without answering it.

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Changes to `main` go through pull requests and need the **test** workflow to pass. Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Alternative: GitHub Action mode

This mode came before the App and is still supported. It needs no App, but it does need a self-hosted runner. A browser tutor runs on your machine, and when you pass, it commits a signed record to the PR branch. Two checks verify that record: **Human assessment** and **Knowledge evidence**.

```bash
continuous-intelligence secret init      # signing secret in ~/.config/continuous-intelligence/secret
continuous-intelligence tutor --backend deeptutor --deeptutor-workspaces deploy/deeptutor/data/user/workspace
```

In each repository:
- **Workflow:** add one like [`examples/workflows/continuous-intelligence.yml`](examples/workflows/continuous-intelligence.yml), which uses `factory-level/continuous-intelligence@main`.
- **Secret:** run `gh secret set CI_SECRET < ~/.config/continuous-intelligence/secret`.
- **Tutor URL:** set the repository variable `CI_TUTOR_URL` (default `http://127.0.0.1:7420`).
- **Runner:** register a self-hosted runner on the same machine.
- **Required checks:** require `Human assessment` and `Knowledge evidence`.

What the record's checks verify:
- The record's HMAC signature is valid.
- It's for this PR.
- Its level and score meet the label's level.
- It's bound to the assessed head commit. Later commits may only touch `.continuous-intelligence/`.
- Every assessed concept has evidence: a DeepTutor session link and a hash of your written answers.

Anyone holding `CI_SECRET` can sign records, which is fine for personal accountability. Prefer the App when the check shouldn't depend on a shared secret.

## License

[MIT](LICENSE) © 2026 Calvin Edwards. DeepTutor is a separate project with its own license; this repository only runs its published image.

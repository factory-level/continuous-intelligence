# Continuous Intelligence, Continuous Development

**`continuous-intelligence`**: a required pull-request check that you can only pass by showing you understand the code you're merging.

Unit tests check that code is correct. Security scans check that it's safe. continuous-intelligence checks that **the person merging it understands it**. You can vibe-code a whole feature and merge it. The new ideas it depends on become **learning debt** on your project, and you pay that off in **one weekly review**: an exam written from your own diffs. Only when the review is overdue does the check block, and only in that project. Your learning is tracked in a self-hosted [DeepTutor](https://github.com/HKUDS/DeepTutor), and the language model is your own Claude subscription.

```
✓ Unit tests                Passed
✓ continuous-intelligence   Added to your weekly review. Ready to merge          Details →
    3 concepts added to this week's review for platform (due Fri 18 Dec). Open debt: 9.

✗ continuous-intelligence   Weekly review overdue. Take the review to merge      Details →
    Weekly review overdue for platform: 4 concepts, oldest from Mon 7 Dec.
```

Prefer the strict version, an exam before every merge? Set `gate: per-pr` in the policy (see [Gate modes](#gate-modes)).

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
- [Learn anything](#learn-anything)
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

In the default **weekly** mode, the exam moves out of the PR:

```
PR ──► concepts you haven't proven ──► learning debt on the PR's project ──► check: success ("added to this week's review")
       weekly review at /review/<project> ──► pass a concept: paid + recorded in DeepTutor · miss it: stays open
       debt past its due date + 7 days' grace, or more than 30 open ──► the project's PRs: action_required, until it isn't
```

- **PRs never wait on their own new concepts.** They go into the week's review, due on the first review day (Friday by default) at least 2 days after the merge.
- **Blocking is rare and lifts by itself.** The project blocks only when debt is a week past due or piles up past the cap. Hotfixes, reverts and docs-only PRs still merge. Pay the overdue items (or spend a freeze) and the blocked checks turn green without any other step.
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
npm run install:cli     # builds, then installs `continuous-intelligence` and `learn`
continuous-intelligence --help
```

Both commands work from any folder. They are a copy, so they keep working if you move or delete this checkout. After `git pull`, run `npm run install:cli` again to update it. To remove it: `npm uninstall -g continuous-intelligence`. (Working on the code? `npm run build && npm link` points the command at your checkout instead.)

Check that Claude Code works non-interactively, because the App shells out to it:

```bash
claude -p "say ok"
```

### 2. Run DeepTutor (the tutoring workload)

DeepTutor writes the lessons, runs the exams (in mimic mode), grades written answers, and keeps your learning record. This repository runs the **unmodified upstream image** with the configuration in [`deploy/deeptutor/`](deploy/deeptutor):

- **`redis`** stores DeepTutor's queues and cache. Its data is in `deploy/deeptutor/data/redis`.
- **`deeptutor`** runs `ghcr.io/hkuds/deeptutor`, pinned to `1.7.6` by digest: the first release whose question prompts don't trip Claude's safeguards with the `claude_code` provider ([#3305](https://github.com/HKUDS/DeepTutor/issues/3305)). It has two ports, bound to `127.0.0.1` only:
  - API on `127.0.0.1:8001`
  - web UI on `127.0.0.1:3782`

  It mounts your `~/.claude` so DeepTutor's built-in `claude_code` provider (claude-agent-sdk) uses your subscription.
- **Data** lives in `deploy/deeptutor/data/`, which is gitignored. That covers settings, sessions, the question notebook and per-repo workspaces under `data/user/workspace`.

```bash
cd deploy/deeptutor
docker compose up -d

# Point DeepTutor's LLM at your Claude Code login (provider: claude_code), then restart it: a running
# DeepTutor keeps its old model settings.
docker cp setup.json ci-deeptutor-deeptutor-1:/tmp/setup.json
docker exec -u deeptutor -e HOME=/home/deeptutor ci-deeptutor-deeptutor-1 \
  python -m deeptutor_cli config apply /tmp/setup.json --home /app
docker compose restart deeptutor

# Health check: prints {"status":"ready"}
curl -s http://127.0.0.1:8001/health/ready
cd -
```

> **Use the full model name** (`claude-sonnet-5-6`), not `sonnet`. DeepTutor doesn't recognise the short name and assumes it can hold very little, so it silently throws away everything the tutor reads, including your own material. `learn` warns you if this is the case.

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

Open a pull request. Within about a minute the check reads **"Added to your weekly review. Ready to merge"**, and its **Details** link opens your weekly review for the project. (With `gate: per-pr` it reads **"Take a short exam to merge"** and links to that PR's exam.)

### 7. Keep it running (systemd)

`learn setup` does all of this for you. By hand:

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

## Learn anything

DeepTutor isn't only for your pull requests. `learn` puts any topic into it directly, with or without your own material. It needs only steps 1 and 2 above (the CLI and DeepTutor), not the GitHub App.

```bash
# Just a goal
learn "How TCP congestion control works"

# Taught from your own material: files, folders, repos, web pages, PDFs, YouTube links
learn "Understand the Raft paper" --from https://raft.github.io/raft.pdf --from ~/notes/raft

learn add raft ~/code/my-raft/src   # more material: extends the map, keeps your progress
learn sync                          # re-read files and pages that changed
learn list                          # progress, reviews due, what's next, links
learn remove "Understand the Raft paper" --yes   # full name or id: deletes the topic and its progress
```

`learn --help` lists the rest (`--name`, `--cover`, `--no-outline`). `learn` is short for `continuous-intelligence learn`, which also works. Without installing the CLI, `npm run learn -- …` does the same from this checkout; keep the `--`, or npm takes the options for itself.

### Every day

```bash
learn today                      # what's due everywhere: topics, pull requests, weekly review
learn review                     # answer due reviews in the terminal (q stops; answers so far are saved)
learn later "how DNS TTLs work"  # save an idea or a link in a second
learn inbox                      # what you saved, plus ideas from your AI coding sessions
learn start 2                    # turn inbox item 2 into a small topic (at most 5 objectives; --full for a full map)
```

`learn setup` runs the rest in the background with systemd: the GitHub App and its webhook forwarder (if registered), a daily reminder at 09:00 (`--at 08:30` to change it), and a nightly backup. `learn setup --remove` stops them. Run it from the installed command, not from a checkout you might move.

- **Reminders** are desktop notifications, and only appear when something is due. For your phone, add `CI_NTFY_URL=https://ntfy.sh/<a long random name>` to `~/.config/continuous-intelligence/app/env`. The message holds counts only, never topic or repository names.
- **Ideas from your coding sessions.** Once a day, `learn` reads the last day or two of Claude Code sessions you typed in yourself, and suggests up to three concepts. What you and Claude said is sent to Claude again; tool output is left out, and anything that looks like a password or key is removed. Nothing becomes a topic until you `start` it.
- **On your phone.** `learn phone` opens DeepTutor and your weekly review to your own devices through [Tailscale](https://tailscale.com), never to the internet. DeepTutor has no login, so it stops if other people's devices are on your network.
- **Is it working?** `learn check --start` leaves one in four concepts you prove in pull requests out of re-checks for eight weeks, chosen at random. `learn check` then tests both groups once a month, at least four weeks after you proved them. DeepTutor topics aren't part of this. It takes months to show anything.
- **Backups** go to `~/.local/share/continuous-intelligence/backups/` (the last 14 are kept). DeepTutor pauses for a moment while files are copied, and every archive is unpacked and its databases checked. They are on the same disk: use `CI_BACKUP_DIR` or `learn backup --to <folder>` for another one. `learn restore <file> --yes` puts one back and moves the current data aside. The App's private key is not included.

### Topics

Each topic becomes a **mastery path**: a map of objectives. Open the link it prints, close the sponsor pop-up if DeepTutor shows one, choose **Begin first waypoint** and pick a card. If the tutor stops after an objective, say "next". DeepTutor probes each objective first, so you can test out of what you already know, then teaches the rest and schedules reviews.

- **What it reads.** Text and code, PDF, Word, PowerPoint, Excel, EPUB, web pages and YouTube transcripts. Folders skip git-ignored files, lockfiles, binaries and files whose names look like credentials. That check only sees names, so don't point `learn` at a folder with secrets in it. A git-ignored folder you name yourself is read.
- **How much.** Up to 16 parts of about 36,000 characters per topic, which is what DeepTutor's tutor can read. Over that, `learn` stops and says which source is too big. It never cuts your material silently.
- **Where it goes.** Your material is stored in your own DeepTutor and sent to Claude when you're taught from it. Pass `--workspace <id>` to use a workspace other than DeepTutor's default.
- **Keeping it current.** `sync` updates the text, but objectives keep their old wording; it lists the ones to check. A page saved in DeepTutor's Reading library is read from there, not downloaded again.
- **Your notes are safe.** `sync` and `remove` keep any notebook you've added your own notes to. `remove` leaves your chats and their practice questions in DeepTutor.
- **What it doesn't do.** These topics never block a merge, and they don't count as proven for your pull requests.

## Configuration

### Gate modes

| `gate:` | The check on a PR | Where you take the exam |
|---|---|---|
| `weekly` (default) | Success; owed concepts are added to the project's learning debt. Action required only while the project's review is overdue | `/review/<project>`, once a week, across all the project's repos |
| `per-pr` | Action required until you pass this PR's exam (the original behaviour) | The check's Details link, before each merge |

### Weekly learning debt

- **Learning project.** `project: <name>` in the policy (default: the repo's `owner/name`). Repos that name the same project share one debt pool and one review.
- **Debt items.** One open item per (you, project, concept), so the same idea from three PRs is reviewed once.
- **Taking the review.** Open `http://<app>/review/<project>` (every weekly check links there). The page starts preparing the session as soon as it opens, from questions written ahead in the background when each PR came in. A session covers at most 12 concepts, oldest first, at most 8 of them new, mixed across repos, with any remaining slots used for spaced re-checks of concepts you paid earlier that DeepTutor says are due. A concept you pass is paid and recorded in DeepTutor exactly as a passed per-PR exam is. A concept you miss stays open and comes back in the next session, which is prepared straight away.
- **Blocked?** The check says why and links to the review. Pay the overdue concepts, or press **Push every due date back a week** on the review page to spend a freeze (`POST /api/review/<project>/freeze`). Either way, the project's blocked PRs re-check themselves.
- **A failed analysis doesn't block.** If reading a PR fails (for example, concept extraction errors), the check still succeeds, says that no debt was recorded for that push, and shows the error. The next push or **Re-evaluate** tries again. Only a project that is already blocked keeps it blocked. With `gate: per-pr` an error still needs a Re-evaluate.
- **Owner-only.** In personal mode (`--owner`) the review belongs to the owner. Without `--owner`, add `?learner=<login>`.
- **See where you stand:** `continuous-intelligence debt status [--project <name>] [--json]` prints each project's effective settings, open and overdue counts, next due date, freezes left and whether it is blocked. It reads the App's data and changes nothing.

Every number is a setting. Put overrides under `weekly:` in the policy file; anything left out takes its default from `WEEKLY_DEFAULTS` in [`src/core/policy.ts`](src/core/policy.ts). A bad value or an unknown key never breaks the check: that setting falls back to its default, and the check summary names the key. When repos in one project disagree, each PR uses its own repo's settings, and its summary says what differs from the settings last seen for the project.

| Setting | Default | Why |
|---|---|---|
| `reviewDay` | `friday` | One fixed weekly slot; a fixed time and place is what makes a habit stick. |
| `timezone` | `UTC` | Days, due dates and deadlines are counted in this IANA timezone. |
| `minAgeDays` | `2` | The first review should come 2–4 days after learning, never at merge time; a Thursday merge is due eight days later, not the next day. |
| `graceDays` | `7` | A week past the due day before anything blocks, like an error budget: lateness costs little once an item has had its first review. |
| `maxDebt` | `30` | The project also blocks while more than this many concepts are open, so a binge of merges can't outrun the reviews. |
| `sessionSize` | `12` | Most concepts in one session: about 20 minutes. |
| `maxNewPerSession` | `8` | Most debt items in one session; the rest of the slots go to spaced re-checks, which are quick. |
| `freezesPerFourWeeks` | `1` | Slack keeps people going: one emergency reserve a month. |
| `maxFreezes` | `2` | Freezes bank up to this many, and no more. |
| `freezeDays` | `7` | A freeze pushes every open item's due date back this many days: one review slot. |
| `warnWithinDays` | `2` | Success summaries warn this many days before an item is due ("Open debt 9/30; 3 due Fri 18 Dec: blocks after Fri 25 Dec if unpaid"). |
| `questionsPerConcept` | `3` | Questions written ahead for each new concept (at least one exam's worth at its level), so the review never waits minutes on DeepTutor. |
| `allowedLabels` | `[hotfix, revert]` | PRs with these labels merge even while the project is blocked. They still add debt. |
| `allowedTitlePrefixes` | `['Revert "']` | GitHub's revert PRs merge even while blocked. |
| `docsPaths` | `["**/*.md", "*.md", "docs/**"]` | A PR whose changed files all match these globs is docs-only and merges even while blocked. |

The existing `learning:exempt` label (with `allowExempt: true`) remains the logged break-glass bypass in both modes.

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
gate: weekly                       # weekly (default) or per-pr
project: platform                  # learning project; repos with the same name share debt (default: owner/name)
weekly:                            # weekly-mode settings; see the table above for every key
  reviewDay: friday
  timezone: Europe/London
  maxDebt: 20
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
- **Back up** with `learn backup`, or nightly with `learn setup` (see [Every day](#every-day)). It covers DeepTutor's data, the App's checks and exam history, and your inbox.
- **Update** by changing the pinned `image:` in `deploy/deeptutor/compose.yml` (its comment shows how to get the digest), then `docker compose pull deeptutor && docker compose up -d deeptutor` in `deploy/deeptutor/`. That recreates only DeepTutor and keeps `./data`; never use `down -v`. Re-run the `config apply` step if a new version resets settings.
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
npm run test:e2e:app         # per-PR mode: the App against fake GitHub, three repos, one DeepTutor
npm run test:e2e:app:weekly  # weekly mode: debt across two repos, a block, a freeze, the review (about 2 minutes)
npm run test:e2e             # Action mode: two repos, one DeepTutor
npm run test:act             # Action mode under act (offline scenarios)
```

If DeepTutor's data isn't in this checkout's `deploy/deeptutor/data` (for example, in a git worktree), set `CI_DEEPTUTOR_WORKSPACES` to the host folder mounted at `/workspace`.

The weekly e2e moves time with a **test-only clock**: it starts the App with `--test-clock-file <file>`, and the App adds the number of days in that file to the real time for learning-debt dates, re-reading it on every call (`src/dev/test-clock.ts`). Exam deadlines keep the real clock. The flag isn't in `--help`, the App prints a warning whenever it's set, and production never passes it. The e2e also prints how long DeepTutor took to write each concept's questions.

Layout:
- `src/app/` holds the GitHub App: webhook handling, gates, exams and grading.
- `src/app/debt.ts` holds weekly learning debt: due dates, blocking, freezes, review sessions and the debt files (`<home>/debt/<project>/<learner>.json`).
- `src/core/` holds the levels, policy (including `WEEKLY_DEFAULTS`) and path filters.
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

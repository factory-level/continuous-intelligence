# continuous-intelligence as a GitHub App: learn-or-prove merge gate

* **Author:** Calvin Edwards
* **Date:** 2026-12-02

## Overview

continuous-intelligence (Continuous Intelligence Continuous Development) blocks a pull request until its author shows they understand the concepts the PR relies on. Today it is a GitHub Action. It needs a self-hosted runner, a `CI_SECRET`, a workflow file per repo, and a signed record committed to the PR branch. This brief moves it to a GitHub App:

- **One way in:** the App puts a required check on each PR. The check's Details link is the only entry point. It leads to a **Course** page (the lesson) and an **Exam** page. There are no PR comments. Localhost links are allowed, with a warning.
- **Who can pass:** only the PR author.
- **Difficulty:** set by a signal on the PR. Labels `learning:light|medium|comprehensive|exempt` are the default.
- **Known learning makes the exam optional.** The exam covers only concepts the author has not yet shown they know at the required level and that are not due for review. DeepTutor's schedule decides "due". Knowledge counts across repos. If nothing is owed, the check goes green right away. The exam is then optional practice, with refreshers on older topics available.
- **The author can challenge the exam directly**, without opening the course.
- **DeepTutor** teaches (the course) and grades (its judge). It is also meant to be the source of truth for what the author knows.
- **Rollout:** local first, against a fake GitHub. The real App is registered later through smee.io or Tailscale Funnel.

The target user is one developer, in personal mode on their own Claude subscription. They want proof that they understand the code they merge, including code an AI wrote.

## Analysis

Seven reviewer lenses looked at this concept: design, codebase details, scope (zoom-out), comprehension, implementation readiness, structure, and inventive. They found 6 blockers, 17 major issues and 6 nits. The main conclusion: **the risky part is the knowledge record and concept identity, not the GitHub plumbing.** The planned rollout tests the cheap part first.

### The headline problem: "already known" does not exist yet

The App's main promise is to skip what the author already knows, and to go green if everything is known. Nothing in the code does this in DeepTutor mode:

- **Nothing looks up past learning.** `planConcepts` (`src/core/assessment.ts`) only reads the deprecated Obsidian vault, and the DeepTutor backend never passes one, so prior knowledge is always empty.
- **DeepTutor is only written to.** No code reads the question notebook.
- **Notebook entries can't answer the question.** They have no concept or level field. They are split per repo, because `ensureWorkspace` creates `ci: <repo>`. They are not tied to a GitHub user.
- **Spaced repetition is unverified.** It is not known whether quiz results posted through DeepTutor's API move its review dates, or whether those dates can be read back. Even if they can, DeepTutor schedules per question, not per concept.
- **Concept names drift.** `claude -p` invents concept IDs fresh on each diff and each push. "OAuth state parameter" in one PR becomes "CSRF protection in OAuth callbacks" in the next, so matching fails. Matching that is too loose produces false greens: new logic gets credited to a broad concept the author already passed.

### Contradictions the design accepts without saying so

1. **Trust vs personal mode.** The design adds integrity features: GitHub sign-in, hidden answer keys, and a check from the App. But the person being gated also owns the repo, the App key, the server, DeepTutor (auth off, admin to anyone on localhost) and the subscription. In personal mode the gate is a **commitment device**, not a security control, and the spec should say so. The exam is effectively open book, so its questions should be about this PR's code and trade-offs, where open book still takes understanding.
2. **One source of truth vs one workspace per repo.** Cross-repo knowledge conflicts with per-repo workspaces. Today's e2e test asserts that they are isolated.
3. **Stable concepts vs concepts extracted by an LLM.** Skipping what is known needs stable IDs.
4. **Strict vs invisible.** The gate should block code the author doesn't understand, and never slow down someone who does. A record the author cannot see decides which one happens, so it has to be visible.

### Ideal Final Result

When a PR is opened or updated:

1. One cheap, deterministic lookup decides which concepts the author still owes. It reads a ledger keyed by GitHub user, canonical concept ID, level, date passed, review date and evidence link.
2. If nothing is owed, the check goes green, and its summary lists the concepts, dates and links that justify it.
3. If something is owed, the check names it. The Course and Exam are generated only when the author opens them.
4. GitHub's check run replaces signed records, PR comments and commit binding. A check run is tied to the head commit, can be pinned to the App, and carries a written summary and action buttons.
5. DeepTutor teaches and grades. Whether it also holds the ledger depends on the spikes below.

### Secondary trade-offs and fixes

- **Concept registry.** Keep a list of canonical concept IDs, starting from `src/providers/catalog.ts`. Give the extractor the existing IDs and tell it "reuse one, or propose a new one with a reason". Keep an alias table. Show the author which concept was matched, with its evidence. Test that extracting the same diff three times gives the same IDs.
- **Known concepts are filtered too late.** Today `maxConcepts` cuts the list before known concepts are removed, so owed concepts past the cut are never examined. Remove known concepts first, then apply the cap.
- **Large changes still owe something.** If a PR adds a lot of new logic, require at least one question about this PR, even when every concept is known.
- **Policy is read from the PR itself.** `loadPolicy` reads `policy.yml` from the PR's merge commit, so a PR can set `allowExempt: true` for itself. Read policy from the base branch instead. The author's labels may only raise the level. Set a minimum level from the paths a PR touches, such as auth, crypto or migrations. Exempt needs the owner. Put this behind a Policy Resolver, so "another signal on the PR" is a swap, not a refactor.
- **Exam generation.** The two-stage pipeline (`claude -p` reference exam, then DeepTutor mimic) rests on one live run. Mimic doesn't guarantee question counts or types, and it has no "debug" question type. Keep `claude -p` as the main path. Put mimic behind a flag that falls back automatically on a refusal, an empty result or a count mismatch. Measure its refusal rate over 20–50 real diffs before making it the default.
- **Answer keys.** These can't be hidden from the person who runs DeepTutor. Hygiene still helps: a separate `ci: exam-forge` workspace, deleting the generation session and the mimic file afterwards, and writing keys to the notebook only after grading.
- **A state machine that survives restarts.** Save each state before acting on it, keyed by repo, PR and head commit. The states are received → analyzing → exam_generating → exam_ready → grading → passed or failed_attempt, plus satisfied, not_applicable, superseded and error. Each state maps to a check conclusion. A push during an exam marks the old exam superseded. Concepts already passed in this PR carry over.
- **Webhooks.** Answer within about 10 seconds and do the work in a queue that survives restarts. Ignore deliveries that have already been handled. Create one check per repo, head commit and name. Handle `unlabeled`, `reopened`, `ready_for_review`, `check_run.rerequested` and `requested_action`.
- **Cost.** Every push spends your subscription. On a webhook, only classify concepts (debounced 60–120 s). Generate the course and exam when opened. Cache exams by concept and level. Send all LLM work through one queue, and limit concurrent calls to about 2.
- **Brittle DeepTutor integration.**
  - The judge's verdict is parsed from an emoji, so an unexpected format scores 0 instead of erroring.
  - Judge failures fall back to `claude -p` silently.
  - The judge socket has no close handler.
  - The image is the unpinned `:latest`. (Since fixed: `deploy/deeptutor/compose.yml` pins `1.7.6` by digest.)

  Fix: treat "no verdict" as an error, record which grader scored each answer, pin the image by digest, and add contract tests for each DeepTutor endpoint used.
- **The check as the UI.**
  - Use `action_required` while waiting for the author, not `failure`. A red X reads as "CI broke".
  - `output.title`: a one-line call to action.
  - `output.summary`: what is owed, what is known and why, the level, the localhost warning and the links.
  - Up to three buttons: Start exam, Challenge directly, Re-evaluate.
- **Bots and outside authors.** In personal mode, PRs from anyone but the owner get a neutral check ("not supported in personal mode"). Bot PRs with no accountable person are skipped.
- **Small integrity fixes.** Session IDs today are predictable: sha256 of repo, PR and head commit, cut to 16 characters. `GET /` lists every session. Switch to random IDs and remove the listing.
- **Plain language.** Add a glossary (course, exam, concept, known, current, pass mark, refresher, challenge) and use only those terms. Say whether the pass mark applies per concept or per sitting, and set a minimum exam size, so one wrong answer can't fail a one-question exam.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  - A required check on every PR, whose Details link leads to the Course and Exam pages.
  - Only the PR author can pass.
  - The level comes from labels (or another PR signal) through a Policy Resolver. Policy is read from the base branch.
  - The exam covers only owed concepts. If none are owed, the check goes green with the evidence listed. Practice and refreshers are optional.
  - The author can challenge the exam directly.
  - Knowledge counts across repos.
  - A state machine that survives restarts. Pushes supersede exams in progress.
  - A local proof: two repos, one DeepTutor, a PR that goes from blocked to mergeable.
* **Out-of-Scope Non-Goals:**
  - Being tamper-proof against the machine's owner. Personal mode is a commitment device.
  - Team or multi-learner use on one subscription.
  - PR comments.
  - Obsidian, `--backend local`, `pushRecord`, `binding.ts` and the three-check model in App mode.
  - Forking DeepTutor, unless the spikes show it is required.

## Alternatives Weighed

- **Two PR comments (course link, exam link).** Rejected by author. The check's Details link is enough, and comments add noise on every push.
- **Commit statuses set by a local polling daemon with a personal token, instead of an App.** Raised by the scope reviewer as cheaper: no App registration, private key, OAuth, tunnel or fake GitHub. Not yet decided. The App gains a check that only the App can set, action buttons, a summary and a path to team use. The author chose the App direction on 2026-12-02.
- **DeepTutor mimic exams as the only generator.** Not yet decided. Reviewers recommend keeping `claude -p` as the main path, with mimic behind a flag and an automatic fallback, until measured.
- **GitHub sign-in for the author in personal mode.** Not yet decided. Reviewers note it protects against nobody when the author is the owner. Option: only gate PRs by the installation owner over loopback, and require sign-in in a future team mode.
- **DeepTutor as the gate's source of truth vs a ledger owned by the App.** Waits on the spikes. Option (a): a small SQLite or JSON ledger owned by the App, with attempts copied to DeepTutor. Option (b): DeepTutor's notebook as an append-only log, with concept and level encoded in `question_id`, and the App rebuilding mastery from it.
- **Signed record committed to the PR branch.** Rejected. Check runs are tied to the head commit natively, and the App's key and its server replace `CI_SECRET`.
- **Course required before the exam.** Rejected by author. The author can challenge the exam directly.

## Key Decisions & Staging for Next Steps

**Decided:**
1. GitHub App. The check's Details link is the only entry point, with no comments. Localhost links are allowed, with a warning.
2. Only the PR author passes.
3. The level comes from labels, or another signal on the PR.
4. Course page and Exam page. The exam can be challenged without opening the course.
5. Known learning skips concepts. If everything is known, the check goes green and the exam is optional. Refreshers on older topics are offered.
6. Being "current" follows DeepTutor's review schedule.
7. Knowledge counts across repos, and DeepTutor is the source (pending the spikes).

**Phase 0 spikes, each with a go/no-go, before any App plumbing:**
1. Do quiz results posted through the API move DeepTutor's review dates, and can the App read them back? If not, the App computes "current" itself, for example "passed at this level or higher within N days", or an FSRS schedule per concept.
2. Can a DeepTutor notebook entry carry a concept ID and level that can be queried across workspaces, in one learner workspace such as `ci: @<login>`? If not, the App owns the ledger.
3. Is concept extraction stable against a canonical registry, over 3 repeat runs and across 2 PRs that share concepts? Milestone: the second repo's exam skips what the first one covered.
4. Does mimic stay stable over 10–50 runs, and can question counts and types be controlled? If not, keep `claude -p`.

**Then:**
- Phase 1: gate engine and state machine, tested against recorded real webhook payloads.
- Phase 2: a throwaway real App on a sandbox repo via smee. Confirm that a localhost `details_url` is accepted, that a required check pinned to the App blocks and then unblocks the merge, and that sign-in works on loopback.
- Phase 3: two repos and the ruleset.
- Migration: install the App, require its pinned check, remove "Human assessment" and "Knowledge evidence", then delete the workflow, `CI_SECRET` and the runner. Add a kill switch so a sleeping laptop doesn't block every merge.

**Phase 0 results (2026-12-02, see `docs/spikes/README.md`):** all four spikes passed. Spike 3 passes only with a concept registry.

**Decided after the spikes:**
8. **Commitment device.** Personal mode isn't tamper-proof against the owner, and the exam is open book. GitHub sign-in is not required in personal mode.
9. **DeepTutor is the ledger.** One learner workspace holds concept-tagged attempts from every repo: `knowledge_point_id` = concept, `material_id` = repo, `difficulty` = level. The App keeps only a cache it can rebuild.
10. **Concept registry.** Extraction must reuse registry IDs. Each PR head is extracted once and cached. New IDs get a duplicate check.
11. **Exam pipeline.** `claude -p` writes a reference exam sized to the level, and DeepTutor mimic, run in a hidden `ci: exam-forge` workspace, generates the exam. Mimic kept question count and type in 10 of 10 runs, with no refusals. The DeepTutor judge grades. `claude -p` questions are the automatic fallback.
12. **Currency rule: (b) proven, then refresh.** A concept passed at level ≥ L stays known. Once past DeepTutor's `due_at`, it offers a refresher instead of blocking. A recorded lapse (a wrong practice or review answer) makes it owed again. On a pass, the App posts a `good` review so DeepTutor's spaced-repetition schedule starts.

**Still open:** a GitHub App vs a polling daemon setting commit statuses. The author chose the App direction.

## Weekly learning debt

**Decided 2026-12-11:**

13. **Weekly mode is the default (`gate: weekly`).** An exam on every PR slowed the developer down too much, and a quiz at merge time is the massed, immediate check that does least for retention. In weekly mode, PRs merge freely. Each concept the author still owes becomes a **debt item** on the PR's **learning project** (policy `project`, default `owner/name`; repos that name the same project share one pool), one open item per (learner, project, concept). The author pays the debt off in **one weekly review** at `/review/<project>`, which reuses the exam pipeline and the exam UI. A passed concept is paid and recorded in the ledger exactly as a passed per-PR exam is, so DeepTutor's spaced repetition sees it. A missed concept stays open and comes back in the next session. `gate: per-pr` keeps the original behaviour.

**When it blocks.** The check is green unless the (learner, project) is **blocked**: an open item is past its due date plus grace, or more than `maxDebt` items are open. A PR's own new items never block that PR. Hotfixes, reverts and docs-only PRs merge even while blocked (and still accrue debt), and `learning:exempt` stays the logged break-glass. There is no extra penalty: the moment nothing is overdue and debt is at or under the cap, the project's blocked checks are re-evaluated and turn green. A sweep (every 15 minutes) re-checks open PRs when a project's block state flips on the clock alone.

**Defaults and why** (all in `WEEKLY_DEFAULTS`, each overridable under `weekly:` in the policy; see the README for the full table):

| Setting | Default | Reason |
|---|---|---|
| `reviewDay`, `timezone` | Friday, UTC | One fixed weekly slot. Implementation intentions (if-then plans tied to a time) raise goal attainment (d ≈ 0.65). |
| `minAgeDays` | 2 | Spacing: the first retrieval should come 2–4 days after learning, never at merge time. DeepTutor's own scheduler doesn't count retrievals under ~6 hours apart as durable, and FSRS's first interval after "Good" is ~2.3 days. So an item is due on the first review day at least 2 days after it accrued. |
| `graceDays` | 7 | Like an error budget: lateness costs most on an item's first review and little after, so a week's grace before blocking. Google's error-budget policy also lifts the freeze as soon as the service is back within budget, which is why unblocking is automatic. |
| `maxDebt` | 30 | A count cap bounds a binge of merges that the age clock alone would miss. Sized well above one session's capacity, so normal weeks never hit it, and recovery means getting back under the cap, not to zero. |
| `sessionSize`, `maxNewPerSession` | 12, 8 | Successive relearning: stacks of 6–12 items, each recalled correctly once per session, across several weekly sessions (68% retention at a week vs 26% for three recalls in one session). New items drive session time; re-checks are cheap. Items are interleaved across repos. |
| `freezesPerFourWeeks`, `maxFreezes`, `freezeDays` | 1, 2, 7 | Emergency reserves raise persistence; people mostly save them. Two banked, like Duolingo's streak freezes. One review slot each. |
| `warnWithinDays` | 2 | A warning before a block, in the success summary. |
| `questionsPerConcept` | 3 | DeepTutor's `deep_question` can take minutes (median ~160 s, worst ~700 s), so questions are written ahead at low priority when debt accrues, and the review only generates for gaps. |

**Not done:** risk-ordered sessions (DeepTutor's `forgetting_risk`), size-weighted debt, graduation after three passing weeks, confidence ratings and a mid-week check from the final research report. Sessions are oldest-first, which is also what clears a block fastest.

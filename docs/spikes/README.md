# Phase 0 spikes: can DeepTutor carry "known learning" and the exam?

Date: 2026-12-02. DeepTutor: stock `ghcr.io/hkuds/deeptutor:latest` (the running container), LLM provider `claude_code` (sonnet). Spikes 3 and 4 ran on the owner's Claude subscription. These are the go/no-go tests from `docs/designs/github-app-brief.md`, run before any GitHub App work.

| # | Question | Verdict |
|---|---|---|
| 1 | Can the App read DeepTutor review dates back, and do results it posts move them? | **Go, with a policy decision** |
| 2 | Can a notebook entry carry a concept ID and level that can be queried, across repos? | **Go**, using one learner workspace |
| 3 | Is concept extraction stable enough to recognize "already known"? | **Go only with a concept registry.** Free-form extraction: no-go |
| 4 | Is DeepTutor mimic mode stable enough to generate the exam? | **Go** (10 of 10 runs) |

## Spikes 1 and 2: DeepTutor as the knowledge ledger

Script: `docs/spikes/deeptutor-ledger.mjs` (no LLM calls).

**What works:**
- `POST /api/question-notebook/entries/upsert` stores an attempt with:
  - `knowledge_point_id` = canonical concept ID
  - `material_id` = repo
  - `material_title` = `repo#PR`
  - `difficulty` = level
  - `is_correct` / `result`
- With `origin_type: "external_import"` plus `origin_ref` (for example `github:example/demo-app#7`), no chat session is needed.
- `GET /api/question-notebook/entries?knowledge_point_id=oauth2.state` filters by concept.

**Workspaces are fully isolated.** Each workspace has its own `chat_history.db`. The same concept query in the demo-app workspace returned 0. Cross-repo knowledge therefore needs one learner workspace (for example `ci: learner`) holding attempts from every repo. Per-repo workspaces stay for lessons only.

**Review dates (SM-2 style, in `services/practice/scheduler.py`):**
- A wrong answer automatically gets `due_at` = now + 1 day (a database trigger), and appears in DeepTutor's Practice queue.
- A correct answer gets no schedule row. It is treated as due `updated_at` + 3 days.
- `POST /api/question-notebook/practice/questions/{id}/review` with `rating: "good"` starts the schedule. Intervals are 3 days, then about ×2.5 per good review (about 7.5, 19 and 47 days, up to 365). `again` resets the interval to 10 minutes.
- `GET /api/question-notebook/practice/questions/{id}` returns `state.due_at`, so the App can read whether a concept is "current".

**Policy decision this forces:** following DeepTutor's schedule literally means a concept passed today blocks PRs again in 3 days, unless the learner practises it in DeepTutor. Options:
- **(a) Strict:** owed if any entry for the concept is past `due_at`.
- **(b) Proven-then-refresh:** a concept passed at level ≥ L is known. Being past `due_at` only offers a refresher, and a recorded lapse (a wrong review) makes it owed again.
- **(c) Grace period:** owed only once it is overdue by N days.

## Spike 3: concept identity

Script: `docs/spikes/concept-stability.mjs`; raw output: `docs/spikes/results/concept-stability.{log,json}`. There were 3 PRs: demo-app (OAuth), billing-service (bcrypt plus SQL), and admin-portal (SSO, which overlaps both). Each was run 3 times per arm.

Stability is the average Jaccard similarity between runs. "Reused" counts concept IDs carried over from earlier PRs.

| PR | Free-form stability | Registry stability | Reused from earlier PRs (registry) |
|---|---|---|---|
| demo-app (OAuth) | 0.57 | 0.87 | oauth2, jwt (seed) |
| billing-service | 0.29 | 0.39 | password-hashing, sql-parameterization (and a spurious async-concurrency) |
| admin-portal (overlap) | 0.44 | **1.00** | oauth2, pkce, csrf-protection, openid-connect, sql-parameterization: 5 of 6 |

**Findings:**
- Free-form extraction drifts within a single PR: `oauth-state-csrf` vs `oauth2-state-csrf`; `sql-parameterized-queries` vs `sql-parameterization` vs `parameterized-queries-sql-injection`. It cannot support "already known".
- With the registry, every concept that was **reused** was stable in 3 of 3 runs. The overlapping PR mapped onto earlier concepts and owed only one new concept (`session-fixation`). That is the target behaviour.
- The remaining drift is in naming **new** concepts. Parallel runs saw the same registry, but each named the new idea differently (`timing-side-channels` vs `user-enumeration-prevention`).

**Mitigations:**
- Extract once per PR head and cache the result.
- Add new IDs to the registry right away.
- Run a cheap dedupe pass for "is this new ID the same as an existing one?"
- On each push, pass the PR's previous concepts as the registry.

**Risks:**
- The registry pushes concepts coarser (`oauth2`, `csrf-protection`). Coarse concepts are where false greens hide, so keep the "large change still owes one PR-specific question" rule.
- One spurious reuse (`async-concurrency`) was seen. Show the matched concepts in the check summary so the author can see them.

## Spike 4: mimic as the exam generator

Script: `docs/spikes/mimic-stability.mjs`; raw output: `docs/spikes/results/mimic-stability.{log,json}`.

**Setup:**
- 10 runs over 3 security-heavy reference exams: OAuth, passwords/SQL injection, and SSO/JWT validation.
- Each exam has 2 `choice`, 1 `written` and 1 `coding` question. `coding` stands in for "debug".
- Concurrency was 2, in a separate `ci: exam-forge` workspace.

| Metric | Result |
|---|---|
| Completed | **10 of 10** |
| Safety refusals | **0** |
| Question count matches the reference | 10 of 10 |
| Question types match the reference, in order | 10 of 10 |
| Choice answer key is a valid option | 10 of 10 |
| LLM calls per exam | 4 (one per question) |
| Median time | 33 s (range 31–40 s) |

The questions are grounded and harder than the references. For example, the SQL `coding` question turned into a blind-injection exploit plus a fix.

**What controls the exam:** mimic keeps the reference's count and types exactly, so the reference exam *is* the control surface. `LEVEL_SPECS` is enforced by how the App writes the reference.

**Caveats:**
- n = 10, with hand-written references. The production path adds one `claude -p` call to write the reference from the diff.
- Keep the automatic fallback to `claude -p` questions on refusal, an empty result, or a count or type mismatch.
- The generation sessions in `ci: exam-forge` hold the answers in plain text. Delete them after the keys are collected.

## What this changes in the plan

- **Ledger:** DeepTutor can be the source of truth, using one learner workspace, concept-tagged upserts and practice state. An App-owned ledger is not required. The App keeps only a cache it can rebuild.
- **Concepts:** a canonical registry, extraction cached per PR head, and a dedupe pass for new IDs.
- **Exam:** `claude -p` writes the reference, DeepTutor mimic writes the exam, and the DeepTutor judge grades. `claude -p` is the fallback.
- **Open policy decision:** whether being past `due_at` blocks the PR or only offers a refresher (options a, b and c above).

## Seen in the App's live end-to-end runs (2026-12-02)

`npm run test:e2e:app` ran twice against the real DeepTutor. The second run passed all 19 checks.

- **Safety classifier.** Mimic generation *was* flagged during these runs, with `Sonnet 5.5's safeguards flagged this message … [reasoning_extraction]`:
  - In run 1, three turns were flagged, and the automatic retry recovered every exam.
  - In run 2, one exam was flagged three times in a row, so the App fell back to `claude -p` questions. The learner still passed, and the check still went green.

  Spike 4's "0 of 10 refused" does not hold up over time. The retry and the fallback are both required, not optional.
- **Cleanup.** DeepTutor's `DELETE /api/sessions/{id}/purge` only removes sessions that are already in the recycle bin. Delete each session first, then purge it. Track every attempt's session, including retries, so none of them leaks an answer key.
- **Concept cap.** The level's key concepts must be the extractor's top N by importance (`required`). Filtering out known concepts first and *then* capping made identical code owe different concepts in different repos.

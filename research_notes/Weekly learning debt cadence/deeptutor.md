# DeepTutor (HKUDS/DeepTutor): learning and retention capabilities, and what they mean for a weekly review cadence

Method note: findings come from a shallow clone of `HKUDS/DeepTutor` `main` at commit `9fb92e0` (committed 2026-12-10; the README lists v1.7.6, released 2026.12.10 as the latest release), plus the arXiv paper, GitHub issues read through `gh`, and a web search for comparable tools. Source links point to `github.com/HKUDS/DeepTutor/blob/main/...`. Line-level details were read at that commit and may move later. "Documented" means stated in the README, docs, or code comments. "Implemented" means read in the source. Anything else is marked as an inference.

## What modules does DeepTutor have?

### Takeaway
DeepTutor is now (v1.7.x, Dec 2026) a large "agent-native learning workspace." The parts that matter for a learning-debt tool are: **Quiz / deep_question** (question generation, with `custom` and `mimic` modes), the **Question Bank + Practice** (an SM-2-style recall scheduler), **Mastery Path** (knowledge-point map, mastery gates, and a retention-based spaced-review scheduler), the **Knowledge Center** (multi-engine RAG, including GitHub repos as a source), and **Memory** (L1/L2/L3 learner memory). "Guided Learning" is the older name; its role has moved into Mastery Path.

### Cited Findings
- The README describes the learning modes as "Chat, Quiz, Research, Visualize, Solve, Mastery Path, Reading, and more", sharing session context. Workspace areas are Home (Chat, Task Board, Calendar, Learning notebook), Learning (Books, Mastery Path, Immersive Reading, Practice), and Resources (Chat History, Favorites, Learning journal, Question Bank, Knowledge Center) — [README "Key Features" / "Explore DeepTutor"](https://github.com/HKUDS/DeepTutor/blob/main/README.md)
- **Quiz / deep_question:** the capability takes `mode: Literal["custom","mimic"]`, `topic`, `num_questions` (default 1, `ge=1, le=50`), `difficulty`, `question_types`, `per_type_counts`, `paper_path`, and `max_questions` (default 10, `le=100`) — [deeptutor/runtime/request_contracts.py `DeepQuestionRequestConfig`](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/runtime/request_contracts.py)
- **Mimic exam mode:** "same pipeline, but PDF parsing produces the templates." It accepts an uploaded PDF (`paper_mode="upload"`) or a parsed exam directory (`paper_mode="parsed"`). With no paper, it "degrade[s] to custom-mode generation" — [deeptutor/agents/question/capability.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/capability.py); also [deeptutor/tools/question/exam_mimic.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/tools/question/exam_mimic.py) and `mimic_source.py`. An open feature request asks to sit an uploaded paper as a timed exam (#2955) — [issue #2955](https://github.com/HKUDS/DeepTutor/issues/2955)
- **Mastery Path:** "Break a learning goal into topics and guided study." It keeps "A knowledge-point map, topic conversations, and mastery evidence". **Practice:** "Review collected or imported questions." It keeps "Answers, mistakes, recall ratings, and the next review date" — [README Learning table](https://github.com/HKUDS/DeepTutor/blob/main/README.md)
- **Question Bank:** "organizes questions, answers, explanations, and mistakes; select a set for Learning → Practice to review weak areas and schedule repetition" — [README](https://github.com/HKUDS/DeepTutor/blob/main/README.md)
- **Knowledge Center (RAG):** engines include LlamaIndex (the default: hybrid vector + BM25, optional reranking), PageIndex, GraphRAG, and LightRAG. A KB "can also track **GitHub repositories** (repo, branch, glob) or documentation-site URLs ... re-synced every 24 h by default." `deeptutor kb eval` scores retrieval against a gold QA set — [README Knowledge Center](https://github.com/HKUDS/DeepTutor/blob/main/README.md)
- **Memory:** file-backed and three-layer. "L1 is the workspace mirror plus an append-only event trace (`trace/<surface>/<date>.jsonl`); L2 is per-surface curated facts (`L2/<surface>.md`) ...; L3 is cross-surface synthesis (`L3/<profile|recent|scope|preferences>.md`)." Surfaces include `chat`, `notebook`, `quiz`, `kb`, `book` — [README Memory](https://github.com/HKUDS/DeepTutor/blob/main/README.md)
- **Other modules:** Book (living books with quiz and flash-card blocks; the book quiz block caps at `min(8, ...)` questions, default 3 — [deeptutor/book/blocks/quiz.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/book/blocks/quiz.py)), Research, Solve, Visualize, Immersive Reading, Learning notebook (Anki export), Task Board, Calendar (`.ics` export, "reviews" overlays), Partners (IM channels), and **Ask Questions** (an "explicit user-selected interview mode" that starts the turn with an `ask_user` question card) — [README](https://github.com/HKUDS/DeepTutor/blob/main/README.md), [deeptutor/capabilities/ask_questions/capability.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/capabilities/ask_questions/capability.py)
- **Live agents:** "Connect a live agent — Claude Code, Codex, ..." via `consult_subagent`. Separately, the `claude_code` LLM provider runs Claude through `claude-agent-sdk` (see issue #3305 below) — [README My Agents](https://github.com/HKUDS/DeepTutor/blob/main/README.md)

### Inferences
- "Guided Learning" (named in v1.4.15 release notes) appears to have been superseded by Mastery Path. The current README Learning table lists only Book, Mastery Path, Immersive Reading, and Practice. This is inferred from the README; I found no explicit deprecation note.
- Because a KB can track a GitHub repo by branch and glob, a code repo could be a native RAG source for question generation, without the integrating tool pre-extracting the diff text. Whether that suits PR-scoped questions is untested.

### Gaps
- I did not read every capability's source (Solve, Research, Visualize). They are out of scope for review cadence.

## Does DeepTutor implement spaced repetition, review scheduling, mastery tracking, learner models, difficulty calibration, or knowledge-point tracking?

### Takeaway
Yes, all of them, and in two separate systems. (1) **Practice / Question Bank** uses a simple daily **SM-2-style** scheduler with Again/Hard/Good/Easy ratings. (2) **Mastery Path** uses a **retention-based scheduler**: exponential forgetting, per-knowledge-type interval sequences, desired retention 0.9 by default, and stability, difficulty, and lapse tracking. It adds **mastery gates**: 0.9 recency-weighted accuracy for memory and procedure points, and tutor-judged Feynman explanations for concept and design points. Mastery Path explicitly puts due reviews ahead of new material. DeepTutor says neither scheduler is a fitted FSRS model.

### Cited Findings
**Practice scheduler (Question Bank reviews)** — [deeptutor/services/practice/scheduler.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/services/practice/scheduler.py)
- Docstring: "Deterministic, daily spaced repetition with adaptive recall intervals. This is an SM-2-style cold-start policy, not a fitted FSRS model. Review events are retained so a future scheduler can replay them."
- Ratings are `again | hard | good | easy`. Defaults are `interval_days=1` and `ease=2.5`.
- `again` sets the interval to 10 minutes (`10/1440` days), resets the streak, increments lapses, and lowers ease by 0.2 (floor 1.3).
- `hard` multiplies the interval by 1.2 (minimum 1 day) and lowers ease by 0.15.
- `good`: the first review goes to **3 days**, then `interval * ease`. `easy` multiplies that by 1.3 and raises ease by 0.15 (cap 3.0).
- Intervals are capped at **365 days**.
- Docs: "Today's queue puts overdue questions first and works in sets of up to 20. A new mistake comes back the next day." "Again returns the question in the same round." "A skipped question stays due." The UI shows the ratings as Again / Hard / **Mastered** / Easy — [docs/.../learning-workspace/questions.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/questions.md). The storage list default is `limit: int = 20` — [deeptutor/services/practice/storage.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/services/practice/storage.py)
- Import: up to **500 questions / 5 MB** per file (XLSX/CSV/TSV/JSON). Each row needs a question and a correct answer. Duplicates are skipped and their tags merged — [questions.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/questions.md)
- Daily practice arrived in v1.6.9 (2026.9.21), and question-bank practice in v1.6.13 (2026.10.4) — [README Releases](https://github.com/HKUDS/DeepTutor/blob/main/README.md)

**Mastery Path retention scheduler** — [deeptutor/learning/scheduler.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/scheduler.py)
- Knowledge points have four types: `memory`, `concept`, `procedure`, `design` (`KnowledgeType` in [deeptutor/learning/models.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/models.py)).
- Default per-type interval sequences in days (`INTERVAL_SEQUENCES`): MEMORY `[0, 1, 3, 7, 14, 30, 60]`, CONCEPT `[3, 7, 14, 30]`, PROCEDURE `[3, 7, 14]`, DESIGN `[14, 28]`.
- Cold-start difficulty priors: memory 0.3, concept 0.4, procedure 0.5, design 0.6.
- `DEFAULT_DESIRED_RETENTION = 0.9`, configurable between `0.7` and `0.99`.
- Retrievability is `exp(-elapsed_days / stability)`. The `RetentionScheduler` protocol says: "exponential forgetting with type-specific cold-start priors — not a calibrated FSRS fit."
- `_SAME_SESSION_DAYS = 0.25`: "Short-interval practice is not another durable retrieval (#1541)." In other words, cramming within about 6 hours does not count as a spaced retrieval.
- Grading is quality-weighted. Quality drops by up to 0.25 for hints used (0.08 per hint) and by up to 0.2 for extra attempts (0.05 each). `_FAIL_QUALITY = 0.5`.
- `forgetting_risk` combines overdue days, recent errors, and lapse count. `get_due_tasks(..., max_tasks=5)`.
- Evidence sources feeding the scheduler are labelled `deep_question` ("Question Bank"), `immersive_reading`, `book`, `partner_chat`, and `import`.
- **Custom review strategies:** `ReviewStrategyTemplate` is "a named set of per-round review intervals, one sequence per knowledge type ... lets one strategy cram with same-day repeats while another stretches rounds over months." It carries an optional `desired_retention` (`ge=0.7, le=0.99`) — [models.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/models.py), [deeptutor/learning/review_strategy.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/review_strategy.py)

**Mastery gates and ordering** — [deeptutor/learning/policy.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/policy.py), [deeptutor/learning/mastery.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/mastery.py)
- `QUANTITATIVE_GATE = {MEMORY: 0.9, PROCEDURE: 0.9}`. The comment says "~0.9 mirrors Alpha School's '90% before you advance'."
- CONCEPT and DESIGN "are gated qualitatively — a Feynman-style explanation judged by the tutor via `mastery_assess`."
- `compute_mastery` is a recency-weighted accuracy over the last 5 attempts, with weights `(0.5, 0.7, 0.85, 0.95, 1.0)` and a confidence cap of `{1 attempt: 0.5, 2 attempts: 0.8}`: "a single lucky answer cannot 'master' a point." The comment names it as the swap-in point for "IRT/BKT."
- `next_objective` precedence: "1. an outstanding posed question ... 2. a due spaced-repetition review (don't let mastered ground decay); 3. the first not-yet-mastered objective ...; 4. otherwise the path is complete."
- A `pass_threshold: float = 0.7` field also exists in models.py. Its role relative to the 0.9 gate was not traced.
- Learner self-claims of mastery are stored separately (`learner_mastery_overrides`, `mastery_source=learner`) — [models.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/models.py). Docs: "A statement you made and a result from an assessment are separate records." "A finished point comes back through spaced review when it is due." Questions arrive "one at a time, or in groups of two to four" — [docs/.../mastery.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/mastery.md)

**History of the feature (issues)**
- Issue #1471 (2026-09-15, closed) said the scheduler was then a fixed-interval index walker. It asked for difficulty, stability, retrievability, desired retention, and lapse count. Those fields now exist in `scheduler.py`, so the request appears to have been implemented — [issue #1471](https://github.com/HKUDS/DeepTutor/issues/1471)
- Bug #840 (closed 2026-08-19): "Concept and design knowledge points are never added to the spaced-review queue" — [issue #840](https://github.com/HKUDS/DeepTutor/issues/840). Bug #2458 (closed): review mode "demotes a mastered objective to unmastered on a single independent wrong answer" — [issue #2458](https://github.com/HKUDS/DeepTutor/issues/2458)

**Anki**
- The Learning notebook exports flash cards to Anki (`DeepTutor::<note title>` deck). "DeepTutor's own review schedule is not included" in the export — [README Learning Notebook](https://github.com/HKUDS/DeepTutor/blob/main/README.md)

**Difficulty calibration**
- Question generation takes `easy | medium | hard` (`_VALID_DIFFICULTIES`). A caller-supplied target difficulty overrides the planner's per-question difficulty (`diff = target_difficulty or diff_raw`); an empty value means "auto" — [deeptutor/agents/question/pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py). The paper calls generation "difficulty-calibrated" — [arXiv 2604.26962](https://arxiv.org/abs/2604.26962)

### Inferences
- The Mastery Path defaults put the first durable review of **concept and procedure** points at **3 days**, then 7 and 14. **Design** points start at 14 and 28 days. Only **memory** items get day-0 and day-1 reviews. Code comprehension ("why does this module do X", "how does this flow work") maps best onto concept, procedure, and design. On those types, DeepTutor's own defaults are already at or near weekly granularity. A weekly cadence is therefore close to DeepTutor's built-in schedule for these types, not far from it.
- The Practice scheduler's first "good" interval of 3 days, followed by `3 × 2.5 ≈ 7.5` days, also lines up with roughly weekly review after the first pass.
- Neither scheduler has an "only review on day X" mode. Due dates are continuous timestamps. A weekly tool would need to batch whatever is due, or coming due, within the week (an inference from reading the code).

### Gaps
- No calibration or validation data for either scheduler (for example, measured retention) was found. The code calls both "cold-start" priors.
- I did not confirm whether Practice (SM-2) reviews of `deep_question` items also update the Mastery Path retention state. The evidence label `deep_question → "Question Bank"` suggests a link exists, but I did not trace it.
- I did not find the API endpoints a headless client would call to create or rate Question Bank items (`api/routers/question_notebook.py` likely holds them; not read).

## How does question generation work, and how long does a run take?

### Takeaway
`deep_question` is a three-phase agentic pipeline: **Explore**, an up-to-8-iteration tool loop with an LLM summarizer after every tool result; **Plan**, one JSON step producing per-question templates; and **Quiz**, one agentic loop of up to 5 iterations *per question*, plus repair passes. There are 6 question types and 3 difficulties, with 1–50 questions per run. Validation is schema and type normalization with one-shot repair. I found no separate relevance or grounding judge. Runs are multi-minute: user-reported median turn times are about 2.7 minutes, with outliers near 12 minutes. The call count grows linearly with the number of questions.

### Cited Findings
- Phase shape, from the docstring: "Phase 1 (Explore) — one agentic loop over THINK / TOOL / FINISH ... Prior quiz history (if any) is fed in so the model articulates avoidance and weak-spot coverage. Phase 2 (Plan) — one PLAN labeled step emits a JSON plan with per-question templates `[{question_id, topic, question_type, difficulty}]` ... Phase 3 (Quiz) — for each template, one agentic loop ... FINISH is a strict JSON payload describing one question; the pipeline parses it (with one-shot repair on schema violation)" — [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py)
- Constants: `DEFAULT_MAX_EXPLORE_ITERATIONS = 8`, `DEFAULT_MAX_QUIZ_ITERATIONS_PER_QUESTION = 5`, `FINALIZATION_REPAIR_ATTEMPTS = 2`. The tool summarizer costs "one extra main-model LLM call per tool result" — [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py)
- Config keys: `capabilities.deep_question.exploring.max_iterations` (default 8), `...exploring.tool_summarizer.enabled` (default true), and `...tool_summarizer.max_tokens` (default 800) — [deeptutor/agents/question/request_config.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/request_config.py). Per-stage token budgets (`DEFAULT_QUESTION_PARAMS`): answering 4000, planning 6000, quiz_finish 3000, repair 2500, tool_summarizer 800 — [deeptutor/services/config/loader.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/services/config/loader.py)
- Question types (`QuestionType`): `choice` (options A–D), `concept` (answer `true`/`false`), `fill_in_blank` (token `____`), `short_answer`, `written`, `coding`. Difficulties: `easy`, `medium`, `hard`. `question_types` is an allow-list (empty means any). `per_type_counts` must sum to `num_questions` — [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py), [request_contracts.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/runtime/request_contracts.py)
- Mimic templates "shadow the source's style and difficulty." The emitted metadata carries `"source": "exam" if is_mimic else "topic"` — [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py)
- Output is streamed incrementally: a `quiz_question_emitted` event fires "so the frontend can render the question card the moment it's ready" — [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py)
- **Latency evidence (user-reported, not an official benchmark):** issue #1971 reports, from a *locally modified v1.6.14*, a "Median turn completion time 161 seconds", a "Longest turn 714 seconds", "Turns exceeding three minutes 15 of 30", and roughly 526k estimated tokens in one turn. It also says practicing a few questions "may spend several minutes searching, preparing, checking ... then deliver no usable question." The author cautions that these are not "a clean benchmark of stock DeepTutor" — [issue #1971](https://github.com/HKUDS/DeepTutor/issues/1971). Issue #2523 reports about 90 s for simple questions with DeepSeek and a low cache hit rate — [issue #2523](https://github.com/HKUDS/DeepTutor/issues/2523)
- **claude_code provider failure mode:** #3305 (closed 2026-12-08). With `claude_code`, quiz generation failed at the quizzing phase with "safeguards flagged this message ... looked like a request for Claude's internal reasoning" (14–21 refusals per run on sonnet, opus, and haiku). The cause was that prompts labelled the Phase 1 trace as the model's "full reasoning/thought." A reporter showed that removing the THINK wording fixed 3/3 runs — [issue #3305](https://github.com/HKUDS/DeepTutor/issues/3305). The phrase "full reasoning" / "full thought" no longer appears in `deeptutor/agents/question/prompts/en/pipeline.yaml` at commit `9fb92e0` (checked by grep).
- Related claude_code bug #2687 (closed): `mastery_quiz` rejected options sent as a JSON-encoded string, so the turn could end as `capability_incomplete` — [issue #2687](https://github.com/HKUDS/DeepTutor/issues/2687)

### Inferences
- Call count per run is roughly (Explore iterations + one summarizer call per tool result) + 1 plan + Σ(per-question loop ≤5 + repairs). Ten questions can plausibly mean 20–60+ LLM calls. That makes per-PR synchronous generation inherently slow, and generation time grows roughly linearly with question count (inferred from the code structure, not measured).
- Validation checks schema and type (options A–D, true/false answers, blank token), with repair. I found no dedicated answer-correctness or relevance verifier, so grounding quality depends on the Explore phase's RAG and tool use. An integrating tool should keep its own relevance and correctness checks (inference: I searched the pipeline for `validat` and `relevan` and found only normalization and PageIndex `sort_by="relevance"`).
- Users on a `claude_code` deployment built from an image older than the #3305 fix will still see safety refusals in the quiz phase. Pinning an image at or after Dec 8, 2026 matters (inference; I did not check the exact release that shipped the fix).

### Gaps
- No official latency benchmark or per-question timing exists. The #1971 numbers cover all Mastery Path turns, not `deep_question` runs specifically.
- I did not measure a run against the local `claude_code` deployment.

## Recent releases (2025–2026) adding learning-path, memory, or review features

### Takeaway
DeepTutor was first released 2025-12-29 and has shipped roughly every 1–2 weeks since. Learning and retention features arrived mostly between Aug and Dec 2026: the question bank (v1.5.15), daily practice (v1.6.9), question-bank practice (v1.6.13), reviewed learning-path changes, grouped assessments, and bounded tutoring memory (v1.6.15), Anki and calendar exports (v1.7.1), "more reliable mastery" (v1.7.2), "clearer learning records" (v1.7.3), and editable Mastery Path sources (v1.7.6).

### Cited Findings
All entries are from [README Releases/News](https://github.com/HKUDS/DeepTutor/blob/main/README.md):
- 2025-12-29: "DeepTutor is officially released!" 2026-04-10: paper on arXiv. 2026-05-22: docs site at deeptutor.info.
- v1.4.15 (2026.6.30): "Guided Learning multiple-choice questions grade correctly."
- v1.5.13 (2026.8.17): "Books ... track your progress"; "home starter suggestions drawn from memory."
- v1.5.15 (2026.8.20): "a question bank you can finally file into."
- v1.6.4 (2026.9.3): "source-complete Mastery paths." v1.6.5 (2026.9.6): "Mastery Path modes that gate its tools."
- v1.6.9 (2026.9.21): "daily practice."
- v1.6.13 (2026.10.4): "question-bank practice."
- v1.6.14 (2026.10.8): "a learning journal."
- v1.6.15 (2026.10.19): "Reviewed learning-path changes, grouped assessments, bounded tutoring memory."
- v1.7.0 (2026.10.28): "a refreshed learning workspace, block notebooks with Dito."
- v1.7.1 (2026.11.1): "Anki and calendar exports."
- v1.7.2 (2026.11.6): "more reliable mastery, retrieval, and updates."
- v1.7.3 (2026.11.16): "clearer learning records."
- v1.7.5 (2026.12.3): "provider failover."
- v1.7.6 (2026.12.10): "edit Mastery Path sources."
- Open RFCs on memory: #2057 "evaluate layered memory against raw-history RAG" and #397, on next-generation memory architecture — [issue #2057](https://github.com/HKUDS/DeepTutor/issues/2057), [issue #397](https://github.com/HKUDS/DeepTutor/issues/397). Tracking issue #1940 covers "Mastery Path reliability" — [issue #1940](https://github.com/HKUDS/DeepTutor/issues/1940)

### Inferences
- The feature surface changes fast, and #1971 says reliability lags behind. An integrating tool should pin an image digest rather than `:latest`. The local `deploy/deeptutor/compose.yml` currently uses `ghcr.io/hkuds/deeptutor:latest`.

### Gaps
- I did not read the individual GitHub release notes; these entries are the one-line README summaries.

## What DeepTutor's docs and paper say about pedagogy

### Takeaway
The paper frames DeepTutor as **personalized tutoring**: static knowledge grounding plus dynamic learner memory, citation-grounded tutoring, and difficulty-calibrated questions. The code and docs encode more concrete pedagogy: **mastery learning** (a 90% gate, after Alpha School), **Feynman-style explanation** for conceptual knowledge, **retrieval practice before reveal**, **spaced review that takes priority over new material**, and keeping self-reported and assessed mastery apart. Socratic tutoring appears only as optional community skills in EduHub, not as core behavior.

### Cited Findings
- The paper "DeepTutor: Towards Agentic Personalized Tutoring" (Zhao, Zhang, Ren, Guo, Chu, Ma, Huang; v1 2026-04-10, v3 2026-07-09) describes "citation-grounded problem tutoring with difficulty-calibrated question generation" and "a hybrid personalization engine pairs static knowledge grounding with dynamic learner memory". It introduces TutorBench, with a profile-driven LLM student simulator, and self-reports +10.8% on personalized metrics and +29.4% on agentic reasoning across 5 backbones. The abstract does not mention spaced repetition, mastery learning, or Socratic questioning — [arXiv 2604.26962](https://arxiv.org/abs/2604.26962)
- Mastery learning: "advancement is *computed from what is mastered*, never tracked by a stage counter ... an objective the learner has already proven is skipped (the 'test out' / compression path)" — [policy.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/policy.py)
- Feynman explanation: "Reading an answer is not enough to show a concept or a design skill." "A concept card and a design card are practice. Showing mastery on those still takes an explanation in your own words" — [mastery.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/mastery.md)
- Retrieval practice: "Try to recall the answer before you check it ... then rate your recall as it was" — [questions.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/questions.md). "Use this lesson after you have read the explanation and want to see what you can answer without it" — [practice-a-topic.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learn/practice-a-topic.md)
- Separating practice from assessment: "Practice schedules the next time you recall a question. A path records whether you have shown a skill." "A rating you record is that review. It is separate from an assessed skill" — [questions.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/questions.md)
- Weak-spot targeting: prior quiz history is fed to Explore "so the model articulates avoidance and weak-spot coverage" — [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py)
- Socratic: found only in EduHub community skills (for example `eduhub/skills/registry.official.deeptutor/socratic-tutor/SKILL.md` and `clawhub-socraticmathcoach`) — [eduhub/skills](https://github.com/HKUDS/DeepTutor/tree/main/eduhub/skills)
- Critique: #1971 says Mastery Path teaching "feels clunky: fragmented lessons, rigid progression and costly orchestration ... studying turns into supervising or debugging the tutor" — [issue #1971](https://github.com/HKUDS/DeepTutor/issues/1971)

### Inferences
- DeepTutor's design implies that a review rating (self-reported recall) should not be treated as proof of understanding. A gate in the integrating tool that marks "learning debt paid" from a self-rating alone would run against DeepTutor's own distinction.

### Gaps
- I read only the paper's abstract, not the full PDF, so its pedagogical sections and TutorBench details are unverified here.

## Comparable open-source tools (code-comprehension quizzes and spaced repetition for developers)

### Takeaway
No mature open-source tool combines codebase-grounded quizzes with spaced repetition. The closest are **Shikhu** (MIT; quizzes generated from the questions developers ask their coding agent, with per-file "knowledge coverage") and a **Mergify engineer's Claude Code skill** (one test-suite-grounded question per day, with fixed cooldowns).

### Cited Findings
- **Shikhu:** an MIT-licensed open-source tool that turns developers' questions to their coding agent into short quizzes about their own codebase. A correct answer marks the question "golden," and it tracks which files you understand ("knowledge coverage"). It needs Python 3.12+ and an OpenRouter key. Source: Product Hunt listing, found via web search only; I did not verify it against the repo — [Product Hunt: Shikhu](https://www.producthunt.com/products/shikhu)
- **Mergify blog (Thomas Berdy, 2026-05-06):** a Claude Code skill (one SKILL.md, about 321 lines, history in local JSONL) asks **one question per day**, generated from the test suite so each answer traces to a real assertion. Pillars are weighted by mastery and time since last seen, and topics by miss rate. Cooldown is by question hash: **14 days if correct, 7 if skipped, 3 if wrong** ("a first guess"). It does not model difficulty yet — [Mergify blog](https://mergify.com/blog/new-hire-on-a-codebase-i-didnt-write)
- A GitLab proposal suggested spaced-repetition quizzes in project wikis — [GitLab issue](https://gitlab.com/gitlab-org/gitlab/-/work_items/29936)
- For question design, an arXiv study on AI-assisted code comprehension used multiple-choice questions on maintenance, summarization, mental execution, and structure — [arXiv 2611.12019](https://arxiv.org/pdf/2611.12019) (seen in search results only, not read)

### Inferences
- The Mergify pattern (test-grounded answers, short daily sessions, 3/7/14-day cooldowns) independently converges on roughly the same 3–14-day spacing as DeepTutor's concept and procedure sequence `[3, 7, 14, ...]`.

### Gaps
- I did not inspect Shikhu's repo, and found no adoption or efficacy data for any of these tools.

## Implications for a weekly learning-debt tool built on DeepTutor

### Takeaway
Generate questions **ahead of time in batches**, off the PR critical path. Store them in DeepTutor's **Question Bank** (or the tool's own store), and run the weekly session as a **Practice-style review**: due and overdue items first, at most about 20, recall before reveal, with Again/Hard/Good/Easy ratings. Use **custom mode** with code-appropriate types and difficulty. Reserve Mastery Path or explanation prompts for concept and design items, where DeepTutor itself requires a free-text explanation rather than a multiple-choice score.

### Cited Findings
- `num_questions` allows 1–50 per run, and each question gets its own agentic loop of up to 5 iterations after an up-to-8-iteration Explore — [request_contracts.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/runtime/request_contracts.py), [pipeline.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/agents/question/pipeline.py)
- Users report multi-minute turns (median 161 s, max 714 s, in a modified v1.6.14) — [issue #1971](https://github.com/HKUDS/DeepTutor/issues/1971)
- The Practice queue serves sets of up to 20, overdue first, and new mistakes return the next day — [questions.md](https://github.com/HKUDS/DeepTutor/blob/main/docs/pages/en/docs/learning-workspace/questions.md)
- Mastery Path default intervals for concept are `[3,7,14,30]`, procedure `[3,7,14]`, and design `[14,28]`, with retention target 0.9 — [scheduler.py](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/learning/scheduler.py)
- The claude_code quiz-phase safety refusals (#3305) were addressed by Dec 8, 2026 — [issue #3305](https://github.com/HKUDS/DeepTutor/issues/3305)

### Inferences
1. **Generate in batches, asynchronously.** Run `deep_question` (custom mode) per merged PR, or nightly across the week's PRs, in the background. Cache the JSON questions keyed by PR and commit. Never block a PR check on generation. A weekly batch over N PRs can use one Explore phase over a combined context instead of N separate ones. Explore is the fixed per-run overhead, so batching saves it; per-question cost stays linear either way.
2. **Keep runs small and bounded.** Request about 3–5 questions per PR, constrain `question_types` (for code: `choice`, `concept` true/false, `short_answer`, `coding`), and consider lowering `capabilities.deep_question.exploring.max_iterations` or disabling `tool_summarizer` to cut calls. Stream `quiz_question_emitted` events and keep partial results rather than discarding a run that times out.
3. **Mode choice.** Use **custom mode** for weekly sessions. **Mimic mode** only makes sense once there is a "past paper" to imitate, for example a curated set of good questions from earlier weeks, so later questions match an approved style and difficulty. Mimic needs a PDF or a parsed exam directory; otherwise it falls back to custom.
4. **Use a weekly cadence for concept, procedure, and design knowledge.** DeepTutor's own defaults put the first durable review of these types at 3–14 days, so a 7-day rhythm sits inside DeepTutor's recommended spacing. Within the week, the tool should pull everything due *or coming due before next week's session*, because DeepTutor's schedulers produce continuous due timestamps, not weekly buckets. Keep reviews more than 6 hours apart (`_SAME_SESSION_DAYS = 0.25`), since DeepTutor does not count same-session repeats as spaced retrievals.
5. **Mirror DeepTutor's distinctions.** Order items as: outstanding unanswered questions, then due reviews, then new PR questions (the `next_objective` precedence). Treat self-rated recall separately from assessed understanding. For design-level questions ("why is this architected so"), require a short free-text explanation graded by the tutor (the Feynman gate) rather than an MCQ score.
6. **Possible reuse of DeepTutor's schedulers.** Instead of writing its own SM-2, the tool could import generated questions into the Question Bank (CSV/JSON, ≤500 per file, deduplicated with tags merged; tag by repo, PR, and week) and let Practice handle scheduling. The trade-off is that Practice is a UI-centric, per-user workspace feature, and the headless API for rating reviews was not verified (see Gaps). Alternatively, port `services/practice/scheduler.py`; it is about 40 lines of deterministic logic.
7. **Operational notes.** Pin a DeepTutor image at or after the #3305 fix instead of `:latest`. Keep independent relevance and correctness checks on generated questions, because DeepTutor validates schema, not grounding. Consider tracking the repo as a GitHub-repo KB (24 h re-sync) so Explore can ground questions in actual code.

### Gaps
- No measured `deep_question` timing on the local `claude_code` deployment. A benchmark is needed: N=1/5/10 questions, with and without the summarizer.
- I did not verify which Question Bank and Practice API endpoints are available for headless create, rate, and fetch-due operations.

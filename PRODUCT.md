# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

shadcn/ui (pinned by the owner): React + TypeScript + Tailwind v4 + shadcn/ui components, built with Vite into `dist/web` and served by the GitHub App's own HTTP server. The App backend stays Node + TypeScript with no framework.

## Users

One developer: the App's owner (@calv-io-n). Personal mode gates only the owner's pull requests; everyone else's PRs get a neutral check. The owner opens the exam page from a pull request's `continuous-intelligence` check, on the same machine that runs the App.

## Product Purpose

Continuous Intelligence Continuous Development (short name `continuous-intelligence`; never "LearnGate"). It is a required GitHub check that only passes once the PR's author has proven they understand the ideas the PR depends on. The flow is: the check blocks the merge, the author clicks the check's Details link, optionally reads a lesson, then passes a timed exam, and the check turns green. Success means the merge happens because the author understands the code, not because they clicked through.

## Positioning

The exam is written from the PR's own diff. Proven knowledge is remembered across repositories, so the author is only ever examined on what is new to them.

## Operating Context

- A GitHub App (`cicd-human`), installed on chosen repos, which reaches the machine through smee.
- A branch ruleset requires the check.
- Lessons, exams and grading come from one shared self-hosted DeepTutor instance, running on the owner's personal Claude subscription (the `claude` CLI). DeepTutor's question notebook is the record of what the owner knows, with spaced-repetition review dates.
- Generating a lesson or an exam takes about a minute.

## Capabilities and Constraints

- Levels come from PR labels: `learning:light`, `learning:medium`, `learning:comprehensive` and `learning:exempt`.
- Each level sets the number of topics, the question mix (multiple choice, written explanation, debug), the score needed to pass, and the minimum written-answer length.
- Exams are timed per level (light 10 min, medium 20 min, comprehensive 30 min). They auto-submit when time runs out, and the server enforces this.
- An exam shows one question at a time.
- A failed attempt produces a lesson on what was missed and a retake with fresh questions.
- A topic already proven is not examined again. A topic past its review date offers an optional refresher. A lapse in DeepTutor practice makes the topic required again.
- Links are local (`127.0.0.1`) for now and only open on the machine running the App.

## Brand Commitments

Plain, non-technical language in everything the author sees: say "exam", "topics" and "ready to merge", not "owed", "concept IDs" or "conclusion". Technical detail can sit behind a Details disclosure.

## Evidence on Hand

- Real gate data comes from the live App (`~/.local/share/continuous-intelligence/app/gates`).
- There is a live test PR: factory-level/hardware-task-totem#1.
- There are no testimonials, users or metrics, and none should be invented.

## Product Principles

1. The author should always know the one next step that turns the check green.
2. Never re-examine what is already proven; respect the author's time.
3. The exam must feel like a real exam: clear rules, a fair timer and honest results.
4. Plain language first; technical detail on request.

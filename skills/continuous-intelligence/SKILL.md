---
name: continuous-intelligence
description: Use when a developer's pull request is blocked by the continuous-intelligence check ("Take a short exam to merge"), or they ask what they need to understand before merging AI-written code. Explains the ideas the diff depends on and helps them prepare for the exam. Also use when they want to learn any topic, or add notes, docs, a repo or a link to DeepTutor. Never answers the exam for them.
---

# Continuous Intelligence: what do I need to understand before merging?

The `continuous-intelligence` check lists the topics this pull request depends on. Its **Details** link opens a lesson and a timed exam. This skill helps the developer understand those topics. The developer takes the exam themselves.

## Steps

1. Find the PR and its check: `gh pr checks <n>` and `gh pr view <n> --json labels`.
   - The check's summary lists the topics.
   - A `learning:light|medium|comprehensive` label sets the depth. With no label, the repo's policy default applies.
2. For a fuller picture, run `continuous-intelligence concepts --base main` in the repo (`--json` gives structured output). For each topic, explain **why it matters in this diff**, pointing at specific lines.
3. Teach with the developer, not for them. Socratic questions and worked examples on *other* code are fine.
   - Point them to the check's **Details** page for the lesson, written from their diff.
   - Point them to DeepTutor for follow-up questions.
4. When they're ready, they open the Details link and press **Begin**. The exam is timed, and the server enforces the limit.
5. If they don't pass, the results page has a lesson on what they missed, then a retake with fresh questions. Go back to step 3 on those topics.

## When they want to learn something else

`learn "<goal>" [--from <file|folder|url>]...` puts any topic into DeepTutor and prints a link. `learn add <topic> <source>...` adds material, `learn sync` refreshes it, and `learn list` shows progress and reviews due. `learn later "<idea>"` saves an idea without building a topic, and `learn today` shows what is due. Never run `learn review` or `learn check` for them, because those record what *they* know. Run `learn list` first: add to an existing topic rather than making a near-duplicate. `learn remove` needs the topic's id or full name. Only run it when they ask, because it deletes their progress.

## Rules

- Never answer exam questions, draft written answers, or call the App's exam API on the developer's behalf. The point is that *they* understand the code.
- Never change the repository's `.continuous-intelligence/policy.yml`, labels or ruleset to get around the check, unless the developer explicitly asks for that change for its own sake.
- If code changes after the exam, a new commit gets a new check. Say so before suggesting edits.

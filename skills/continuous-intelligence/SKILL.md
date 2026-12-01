---
name: continuous-intelligence
description: Use when a developer has an open or upcoming pull request that is gated by the continuous-intelligence check (labels learning:light|medium|comprehensive), or asks what they need to learn before merging AI-written code. Identifies the concepts in the branch diff and guides them through the assessment. Never answers the assessment for them.
---

# Continuous Intelligence: what do I need to learn before merging?

The skill identifies what needs to be learned. The local app teaches and tests the human. The GitHub Action enforces the result.

## Steps

1. Find the PR number and its `learning:*` label (`gh pr view --json number,labels`). If there is no label, ask which level applies.
2. Run `continuous-intelligence concepts --base main` (add `--json` for structured output). Show the concepts, and for each one explain **why it matters in this diff**, pointing at specific lines.
3. Check the vault (`$CI_OBSIDIAN_VAULT/ContinuousIntelligence/<concept>.md`). Concepts already marked `demonstrated: true` at the required level or higher are skipped by the assessment.
4. Tell the developer to run the assessment **themselves, in their own terminal**:
   `! continuous-intelligence assess --pr <n> --level <level>`
5. If they fail, run `continuous-intelligence course --pr <n>` and teach from the generated course. Socratic questions are fine; dictating answers is not.
6. Once they pass, remind them to commit `.continuous-intelligence/records/pr-<n>.json` and push.

## Rules

- Never write assessment answers, `--answers` files, or records on the developer's behalf. Never edit a record. The point is human understanding, and the record is signed.
- Never change code after the assessment without telling them they must reassess. The check binds the record to the assessed commit.

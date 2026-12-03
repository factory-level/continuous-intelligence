# Contributing

Thanks for helping. continuous-intelligence is small and opinionated, so for anything bigger than a bug fix please **open an issue first** and describe the change. That saves you writing code that won't fit.

## Set up

```bash
git clone https://github.com/factory-level/continuous-intelligence.git
cd continuous-intelligence
npm install
npm run build
```

You don't need DeepTutor, Claude or GitHub to work on most of the code. The unit tests run the whole App against an in-process fake GitHub, in offline mode.

## Before you open a pull request

```bash
npm run typecheck
npm test
npm run build
```

- **CI:** these three are what the `test` workflow runs. It is the required check on `main`, so a PR can't merge until it passes.
- **Live tests:** `npm run test:e2e:app` and `npm run test:e2e` need a running DeepTutor and use your Claude subscription. They're optional for contributors; say in the PR whether you ran them.
- **Tests:** add or update tests next to the change: `test/unit/*.test.ts` for logic, and `test/unit/app.test.ts` for anything the App does.

## Code and copy

- **TypeScript and ESM, Node 22+.** Keep dependencies few. Node built-ins come first (for example, `path.matchesGlob` for globs).
- **Exam UI (`web/`):** use stock shadcn/ui components in their native grammar, and follow [DESIGN.md](DESIGN.md). One clear next step per screen. Status badges go beside headings, not above them. Raw errors go behind a "Details" disclosure.
- **User-facing words are plain language:** "exam", "topics", "ready to merge". Technical terms (concept IDs, "owed", check conclusions) stay behind Details.
- **Policy-affecting behavior** (what's examined, the levels, pass marks, time limits) must be read from the **base** branch, so a pull request can never loosen its own gate.

## Pull requests

- **One topic per pull request.** Describe the change and how you tested it. The template has a short checklist.
- **Commit messages:** an imperative subject line ("Add …", "Fix …"), and a body that explains *why*.
- **Merging:** squash-merge is fine. `main` only changes through pull requests.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).

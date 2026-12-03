# Security

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Report them privately through GitHub: **Security → Report a vulnerability** on this repository. You'll get a reply within a week. Fixes are released on `main`, and the advisory is published once a fix is available.

## What counts

continuous-intelligence is a **commitment device**: it keeps a developer honest about understanding the code they merge. It isn't designed to stop someone who controls the machine it runs on. These are in scope:

- **Getting the `continuous-intelligence` check to pass without passing the exam,** from outside the operator's machine. Examples: forged webhooks, using another user's exam, or a pull request that changes the rules applied to itself.
- **Answer keys or rubrics reaching the browser** before the exam is graded.
- **Submitting after the server-enforced deadline.**
- **Anything that exposes the operator's Claude subscription, GitHub App private key or webhook secret.**

Out of scope: the operator cheating on their own exam (it's open book by design), and DeepTutor's own vulnerabilities. Report those [upstream](https://github.com/HKUDS/DeepTutor).

## Running it safely

- **Expose only `/webhook`** to the internet: through smee, Tailscale Funnel or a reverse proxy. The exam pages have no login of their own; put them behind something that authenticates (Tailscale, for example) if they must be reachable off the machine.
- **Keep DeepTutor's ports (8001, 3782) on `127.0.0.1`.** DeepTutor runs with its own auth turned off, so anyone who reaches it is its admin.
- **Keep the App's credentials private:** `~/.config/continuous-intelligence/app/` holds the private key and webhook secret, and is created with mode 0600.
- **Require the check from the App.** In the repository ruleset, pin the required check to the App, so a workflow can't post a check with the same name.

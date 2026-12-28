import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { dirname, join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { checkBinding } from "../core/binding.js";
import { git, tryGit } from "../core/git.js";
import { isLevel, LEVEL_SPECS, type AssessedLevel } from "../core/levels.js";
import { loadPolicy, STATE_DIR } from "../core/policy.js";
import { recordPath, type AssessmentRecord } from "../core/record.js";
import { checkAssessment, checkEvidence } from "../core/verify.js";
import { getProvider } from "../providers/index.js";
import type { DiffInput, Question } from "../providers/types.js";
import { writeCourse } from "../core/obsidian.js";
import { evaluate, finalize, gradeOne, minExplanationChars, planConcepts, type GradedAnswer } from "../core/assessment.js";
import { createTutor } from "../tutor/server.js";
import { DeepTutor } from "../tutor/deeptutor.js";
import { deepTutorProvider, recordAttempt } from "../providers/deeptutor.js";
import { DAILY } from "./daily.js";
import { loadSharedEnv } from "../learn/home.js";
import { formatTopics, LEARN, Learn, type Topic } from "../learn/learn.js";
import pkg from "../../package.json" with { type: "json" };

const CONFIG_DIR = join(homedir(), ".config", "continuous-intelligence");
const SECRET_FILE = join(CONFIG_DIR, "secret");

const HELP = `continuous-intelligence — Continuous Intelligence Continuous Development

Commands:
  learn     "<anything you want to learn>" [--from <file|folder|url>]... [--cover <subtopic>]... [--name <title>] [--no-outline]
            puts the topic into DeepTutor: a map of objectives it teaches, tests and reviews with you
  learn     add <topic> <file|folder|url>...    teach from more material (new material extends the map; progress is kept)
  learn     sync [<topic>]                      re-read the files and pages behind a topic (or all of them)
  learn     today | review | later | inbox | check | backup | phone | setup    everyday use: see "learn --help"
  learn     list [--json]                       every topic: progress, reviews due, what's next
  learn     remove <id or full name> --yes      delete a topic, its progress and its notebooks
            all: [--deeptutor-api <url>] [--deeptutor-ui <url>] [--workspace <DeepTutor workspace id>]
  concepts  [--base <ref>] [--provider claude|offline] [--json]
  assess    --pr <n> [--level light|medium|comprehensive] [--base <ref>] [--vault <dir>]
            [--provider claude|offline] [--answers <file.json>] [--learner <name>]
  course    --pr <n> [--vault <dir>] [--provider ...]     targeted lesson from your last failed attempt
  status    --pr <n> [--level <level>]                     run both merge checks locally
  tutor     --backend deeptutor --deeptutor-workspaces <dir> [--deeptutor-api http://127.0.0.1:8001] [--deeptutor-ui http://127.0.0.1:3782]
            bridge to ONE shared DeepTutor instance for every repo (DeepTutor tracks learning; no Obsidian)
  tutor     [--backend local] [--port 7420] [--host 127.0.0.1] [--public-url <url>] [--vault <dir>] [--provider ...]
            browser tutor: PR checks register sessions; you learn and pass the assessment at the URL
  tutor     install-service --vault <dir> [--port] [--host]   run the tutor as a systemd --user service
  secret    init                                           create the local signing secret
  app       --app-id <id> --private-key <pem file> --webhook-secret <s> [--github-api https://api.github.com]
            [--owner <login>] [--port 7430] [--public-url <url>] [--deeptutor-workspaces <dir>] [--offline]
            the GitHub App: one required check per PR, linking to its Course and Exam (DeepTutor)
  app register --org <org> --webhook-url <smee url> [--name <app name>]   create the real App (GitHub manifest flow)
  debt      status [--project <name>] [--home <app data dir>] [--json]
            read-only: each learning project's effective weekly settings, open and overdue debt, next due date,
            freezes left, and whether it is blocked
  fake-github --app-id <id> --public-key <pem file> --webhook-url <url> --webhook-secret <s> [--port 7431]
            local stand-in for github.com (PRs, check runs, webhooks, a required-check ruleset)

Environment: CI_SECRET (signing secret), CI_OBSIDIAN_VAULT, CI_PROVIDER, CI_CLAUDE_MODEL,
             CI_TUTOR_PORT, CI_TUTOR_HOST, CI_TUTOR_URL, CI_TUTOR_HOME,
             CI_DEEPTUTOR_API, CI_DEEPTUTOR_UI, CI_DEEPTUTOR_TOKEN

"learn" is also a command of its own: learn "<goal>", learn list, learn --help.
--version prints the version.`;

const LEARN_HELP = `Put anything you want to learn into DeepTutor.

Usage: ${LEARN} ...

Every day
  today                                    what's due, everywhere, with links
  review                                   answer due reviews here in the terminal
  later "<idea or link>"                   save something for later
  inbox                                    what you saved, and ideas from your coding sessions
  start <number> [--full]                  turn an inbox item into a small topic
  drop <number>                            remove an inbox item

Topics
  "<goal>" [--from <file|folder|url>]...   start a topic (--small: at most 5 objectives)
  add <topic> <file|folder|url>...         add material; your progress is kept
  sync [topic]                             re-read files and pages that changed
  list                                     progress, reviews and links
  remove <id or full name> --yes           delete a topic and its progress

Now and then
  check [--start]                          monthly: do you remember more with re-checks than without?
  sessions                                 look for ideas in your recent Claude Code sessions (runs daily)
  backup [--to <folder>] [--keep <n>]      back up your learning record (runs nightly)
  restore <backup file> --yes              put a backup back
  phone [--off]                            open DeepTutor and your weekly review on your phone (Tailscale)
  setup [--owner <login>] [--at 09:00]     run the App, reminders and backups in the background
  setup --remove                           stop them

  --name <name>        what to call the topic
  --cover <subject>    something the map must include (repeatable)
  --no-outline         skip the map; plan it with the tutor instead
  --workspace <id>     a DeepTutor workspace other than the default
  --json               machine-readable output`;

const parse = () => parseArgs({
  allowPositionals: true,
  options: {
    pr: { type: "string" }, level: { type: "string" }, base: { type: "string" }, vault: { type: "string" },
    provider: { type: "string" }, answers: { type: "string" }, learner: { type: "string" }, json: { type: "boolean" },
    "app-id": { type: "string" }, "private-key": { type: "string" }, "webhook-secret": { type: "string" }, "github-api": { type: "string" },
    owner: { type: "string" }, offline: { type: "boolean" }, "public-key": { type: "string" }, "webhook-url": { type: "string" }, home: { type: "string" }, org: { type: "string" }, name: { type: "string" },
    port: { type: "string" }, backend: { type: "string" }, "deeptutor-api": { type: "string" }, "deeptutor-ui": { type: "string" }, "deeptutor-workspaces": { type: "string" }, host: { type: "string" }, "public-url": { type: "string" },
    project: { type: "string" },
    from: { type: "string", multiple: true }, cover: { type: "string", multiple: true }, "no-outline": { type: "boolean" }, workspace: { type: "string" }, yes: { type: "boolean" },
    small: { type: "boolean" }, full: { type: "boolean" }, to: { type: "string" }, keep: { type: "string" }, at: { type: "string" }, off: { type: "boolean" }, start: { type: "boolean" }, remove: { type: "boolean" },
    /** Live e2e tests only (src/dev/test-clock.ts): shift the learning-debt clock by the days in this file. */
    "test-clock-file": { type: "string" },
    help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" },
  },
});
const { values: opt, positionals } = (() => { try { return parse(); } catch (e) { console.error(`${(e as Error).message.split(". To specify")[0]}\nSee --help.`); return process.exit(2); } })();
// Without "--", npm keeps the options for itself and passes on the rest.
if (process.env.npm_lifecycle_event === "learn") {
  const eaten = (["from", "cover", "name", "no-outline", "small", "full", "to", "keep", "at", "yes"] as const).find((k) => process.env[`npm_config_${k.replace("-", "_")}`] && opt[k] === undefined);
  if (eaten) { console.error(`npm took --${eaten} for itself. Put "--" first: npm run learn -- "<goal>" --${eaten} ...`); process.exit(2); }
}

const repoRoot = () => git(process.cwd(), ["rev-parse", "--show-toplevel"]);
const die = (msg: string): never => { console.error(`error: ${msg}`); process.exit(2); };

function secret(): string {
  if (process.env.CI_SECRET) return process.env.CI_SECRET;
  if (existsSync(SECRET_FILE)) return readFileSync(SECRET_FILE, "utf8").trim();
  return die(`no signing secret. Run 'continuous-intelligence secret init' or set CI_SECRET.`);
}

function prNumber(): number {
  const n = Number(opt.pr);
  return Number.isInteger(n) && n > 0 ? n : die("--pr <number> is required");
}

function vaultDir(): string {
  const v = opt.vault ?? process.env.CI_OBSIDIAN_VAULT;
  if (!v) return die("no Obsidian vault. Pass --vault <dir> or set CI_OBSIDIAN_VAULT.");
  const dir = resolve(v.replace(/^~(?=\/)/, homedir()));
  return existsSync(dir) ? dir : die(`vault not found: ${dir}`);
}

function diffInput(root: string): DiffInput {
  const base = opt.base ?? (tryGit(root, ["rev-parse", "--verify", "origin/main"]).ok ? "origin/main" : "main");
  const mb = tryGit(root, ["merge-base", base, "HEAD"]);
  if (!mb.ok) die(`cannot find merge base with ${base}: ${mb.err}`);
  const range = [mb.ok ? mb.out : base, "HEAD", "--", ".", `:(exclude)${STATE_DIR}`];
  const diff = git(root, ["diff", ...range]);
  if (!diff) die(`no changes between ${base} and HEAD`);
  return { diff, files: git(root, ["diff", "--name-only", ...range]).split("\n").filter(Boolean) };
}

async function ask(rl: ReturnType<typeof createInterface> | null, answers: Record<string, unknown> | null, q: Question, n: number, total: number): Promise<string> {
  const head = `\n[${n}/${total}] (${q.kind}) ${q.prompt}`;
  if (answers) {
    const a = answers[q.id];
    if (a === undefined) die(`answers file has no entry for ${q.id}`);
    console.log(`${head}\n  → ${typeof a === "number" ? q.choices?.[a] ?? a : String(a).slice(0, 80) + (String(a).length > 80 ? "…" : "")}`);
    return String(a);
  }
  console.log(head);
  if (q.kind === "mcq") {
    q.choices!.forEach((c, i) => console.log(`   ${i + 1}) ${c}`));
    for (;;) {
      const raw = (await rl!.question("Your answer (number): ")).trim();
      const i = Number(raw) - 1;
      if (Number.isInteger(i) && i >= 0 && i < q.choices!.length) return String(i);
    }
  }
  console.log("Write your answer. Finish with an empty line.");
  const lines: string[] = [];
  for (;;) {
    const line = await rl!.question("> ");
    if (!line.trim()) { if (lines.length) break; else continue; }
    lines.push(line);
  }
  return lines.join("\n");
}

async function cmdConcepts() {
  const root = repoRoot();
  const concepts = await getProvider(opt.provider).extractConcepts(diffInput(root));
  if (opt.json) return console.log(JSON.stringify(concepts, null, 2));
  for (const c of concepts) console.log(`- ${c.id}: ${c.title}\n    ${c.summary}\n    files: ${c.files.join(", ")}`);
}

async function cmdAssess() {
  const root = repoRoot();
  const pr = prNumber();
  const policy = loadPolicy(root);
  const levelArg = opt.level ?? (policy.defaultLevel !== "exempt" ? policy.defaultLevel : undefined) ?? "medium";
  if (!isLevel(levelArg) || levelArg === "exempt") die(`--level must be light, medium or comprehensive`);
  const level = levelArg as AssessedLevel;
  const spec = LEVEL_SPECS[level];

  const dirty = git(root, ["status", "--porcelain"]).split("\n").filter(Boolean).filter((l) => !l.slice(3).startsWith(`${STATE_DIR}/`));
  if (dirty.length) die(`commit your code first; the assessment is bound to a commit.\n${dirty.join("\n")}`);
  const codeCommit = git(root, ["rev-parse", "HEAD"]);
  const vault = vaultDir();
  const provider = getProvider(opt.provider);
  const answers = opt.answers ? JSON.parse(readFileSync(opt.answers, "utf8")) as Record<string, unknown> : null;
  const learner = opt.learner ?? (tryGit(root, ["config", "user.name"]).ok ? git(root, ["config", "user.name"]) : "unknown");

  const input = diffInput(root);
  console.log(`Continuous Intelligence · PR #${pr} · level ${level} (${spec.description}) · provider ${provider.name}`);
  console.log(`Analyzing ${input.files.length} changed file(s)…`);
  const concepts = await provider.extractConcepts(input);
  const plan = planConcepts(vault, concepts, level, minExplanationChars(policy, level));
  console.log(`Concepts: ${concepts.slice(0, spec.maxConcepts).map((c) => c.id).join(", ")}`);
  if (plan.priorKnowledge.length) console.log(`Already demonstrated in your vault (skipped): ${plan.priorKnowledge.join(", ")}`);

  const questions = plan.toAssess.length ? await provider.generateQuestions(plan.toAssess, level, input) : [];
  const rl = answers ? null : createInterface({ input: process.stdin, output: process.stdout });
  const graded: GradedAnswer[] = [];
  try {
    for (const [i, q] of questions.entries()) {
      const r = await gradeOne(provider, q, await ask(rl, answers, q, i + 1, questions.length));
      graded.push(r);
      console.log(`  ${r.score >= 0.7 ? "✓" : "✗"} ${Math.round(r.score * 100)}% — ${r.feedback}`);
    }
  } finally { rl?.close(); }

  const outcome = evaluate(level, policy, plan.toAssess, graded);
  const record = finalize({ vault, pr, level, learner, codeCommit, provider: provider.name, secret: secret(), ...plan, graded, outcome });
  const recFile = join(root, recordPath(pr));
  mkdirSync(dirname(recFile), { recursive: true });
  writeFileSync(recFile, JSON.stringify(record, null, 2) + "\n");
  const stateIgnore = join(root, STATE_DIR, ".gitignore");
  if (!existsSync(stateIgnore)) writeFileSync(stateIgnore, "attempts/\n");
  mkdirSync(join(root, STATE_DIR, "attempts"), { recursive: true });
  writeFileSync(join(root, STATE_DIR, "attempts", `pr-${pr}.json`), JSON.stringify({ provider: provider.name, level, concepts: plan.toAssess,
    misses: outcome.misses }, null, 2));

  console.log(`\nScore ${Math.round(outcome.score * 100)}% (pass mark ${Math.round(outcome.passMark * 100)}%) → ${outcome.passed ? "PASSED" : "NOT PASSED"}`);
  if (outcome.shortConcepts.length) console.log(`Explanations under ${outcome.minChars} chars for: ${outcome.shortConcepts.join(", ")}`);
  console.log(`Record: ${recordPath(pr)}`);
  if (outcome.passed) {
    console.log(`Knowledge notes written to ${vault}/ContinuousIntelligence/`);
    console.log(`Next: git add ${recordPath(pr)} && git commit -m "Record assessment for #${pr}" && git push`);
  } else {
    console.log(`Next: continuous-intelligence course --pr ${pr}   then reassess.`);
    process.exitCode = 1;
  }
}

async function cmdTutor() {
  if (positionals[1] === "install-service") return installService();
  const port = Number(opt.port ?? process.env.CI_TUTOR_PORT ?? 7420);
  const host = opt.host ?? process.env.CI_TUTOR_HOST ?? "127.0.0.1";
  const home = resolve(process.env.CI_TUTOR_HOME ?? join(homedir(), ".local", "share", "continuous-intelligence"));
  const publicUrl = opt["public-url"] ?? process.env.CI_TUTOR_URL ?? `http://${host === "0.0.0.0" ? hostname() : host}:${port}`;
  const backend = opt.backend ?? process.env.CI_TUTOR_BACKEND ?? "local";
  let server: import("node:http").Server;
  if (backend === "deeptutor") {
    const deeptutor = new DeepTutor({
      apiUrl: opt["deeptutor-api"] ?? process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001",
      uiUrl: opt["deeptutor-ui"] ?? process.env.CI_DEEPTUTOR_UI ?? "http://127.0.0.1:3782",
      workspaceHostDir: resolve(opt["deeptutor-workspaces"] ?? process.env.CI_DEEPTUTOR_WORKSPACES ?? die("pass --deeptutor-workspaces <host dir mounted at /workspace in the DeepTutor container>")),
      token: process.env.CI_DEEPTUTOR_TOKEN,
    });
    if (!(await deeptutor.health())) die(`DeepTutor is not reachable at ${deeptutor.o.apiUrl}`);
    const base = getProvider(opt.provider ?? "claude");
    ({ server } = createTutor({
      provider: base, secret: secret(), home, publicUrl,
      providerFor: (s, save) => deepTutorProvider(deeptutor, base, s.payload, s, save),
      onGraded: async (s, n, graded) => {
        if (!s.dt) return;
        const r = await recordAttempt(deeptutor, s.dt, n, graded);
        console.log(`[tutor] ${s.id} attempt ${n} recorded in DeepTutor notebook (${r.notebook_count} entries)`);
      },
      evidenceRef: (s, c) => `${s.dt?.link ?? "deeptutor"}#${c}`,
    }));
  } else if (backend === "local") {
    const provider = getProvider(opt.provider);
    ({ server } = createTutor({ provider, vault: vaultDir(), secret: secret(), home, publicUrl }));
  } else return die(`--backend must be deeptutor or local`);
  server.listen(port, host, () => {
    console.log(`continuous-intelligence tutor (${backend}) on http://${host}:${port}  (links: ${publicUrl}, data: ${home})`);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
}

function installService() {
  const unitDir = join(homedir(), ".config", "systemd", "user");
  mkdirSync(unitDir, { recursive: true });
  const cli = resolve(process.argv[1]);
  const vault = opt.vault ?? process.env.CI_OBSIDIAN_VAULT ?? die("pass --vault <dir> so the service knows your Obsidian vault");
  const args = [`--vault ${resolve(vault)}`, opt.port && `--port ${opt.port}`, opt.host && `--host ${opt.host}`, opt["public-url"] && `--public-url ${opt["public-url"]}`]
    .filter(Boolean).join(" ");
  const unit = `[Unit]
Description=continuous-intelligence tutor (uses your Claude subscription)
After=network-online.target

[Service]
ExecStart=${process.execPath} ${cli} tutor ${args}
Environment=PATH=${process.env.PATH}
Restart=on-failure

[Install]
WantedBy=default.target
`;
  writeFileSync(join(unitDir, "continuous-intelligence-tutor.service"), unit);
  console.log(`Wrote ${join(unitDir, "continuous-intelligence-tutor.service")}
Enable it:   systemctl --user daemon-reload && systemctl --user enable --now continuous-intelligence-tutor
Keep it running after logout:   loginctl enable-linger $USER`);
}

async function cmdCourse() {
  const root = repoRoot();
  const pr = prNumber();
  const file = join(root, STATE_DIR, "attempts", `pr-${pr}.json`);
  if (!existsSync(file)) die(`no attempt for PR #${pr}; run assess first`);
  const attempt = JSON.parse(readFileSync(file, "utf8"));
  if (!attempt.misses.length) return console.log("Your last attempt has no gaps to study.");
  const md = await getProvider(opt.provider ?? (attempt.provider === "claude-cli" ? "claude" : attempt.provider)).generateCourse(attempt.concepts, attempt.misses);
  const out = writeCourse(vaultDir(), pr, md);
  console.log(md);
  console.log(`\nSaved to ${out}`);
}

function cmdStatus() {
  const root = repoRoot();
  const pr = prNumber();
  const policy = loadPolicy(root);
  const file = join(root, recordPath(pr));
  const record = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as AssessmentRecord : null;
  const labelLevel = opt.level && isLevel(opt.level) ? opt.level : undefined;
  const input = { pr, labelLevel, policy, record, secret: secret(), binding: (c: string) => checkBinding(root, c) };
  let ok = true;
  for (const [name, fn] of [["Human assessment", checkAssessment], ["Knowledge evidence", checkEvidence]] as const) {
    const r = fn(input);
    ok &&= r.ok;
    console.log(`${r.ok ? "✓" : "✗"} ${name}: ${r.summary}`);
    for (const f of r.failures) console.log(`    - ${f}`);
  }
  if (!ok) process.exitCode = 1;
}

function cmdSecret() {
  if (positionals[1] !== "init") die("usage: continuous-intelligence secret init");
  if (existsSync(SECRET_FILE)) return console.log(`Secret already exists at ${SECRET_FILE}`);
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(SECRET_FILE, randomBytes(32).toString("hex") + "\n", { mode: 0o600 });
  console.log(`Created ${SECRET_FILE}\nAdd it to the repository: gh secret set CI_SECRET < ${SECRET_FILE}`);
}

async function cmdApp() {
  if (positionals[1] === "register") return appRegister();
  const { composeApp } = await import("../app/compose.js");
  const port = Number(opt.port ?? process.env.CI_APP_PORT ?? 7430);
  const host = opt.host ?? process.env.CI_APP_HOST ?? "127.0.0.1";
  const home = resolve(opt.home ?? process.env.CI_APP_HOME ?? join(homedir(), ".local", "share", "continuous-intelligence", "app"));
  const keyFile = opt["private-key"] ?? process.env.CI_APP_PRIVATE_KEY ?? die("pass --private-key <App private key .pem>");
  const live = !opt.offline;
  const deeptutor = live ? {
    apiUrl: opt["deeptutor-api"] ?? process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001",
    uiUrl: opt["deeptutor-ui"] ?? process.env.CI_DEEPTUTOR_UI ?? "http://127.0.0.1:3782",
    workspaceHostDir: resolve(opt["deeptutor-workspaces"] ?? process.env.CI_DEEPTUTOR_WORKSPACES ?? die("pass --deeptutor-workspaces <host dir mounted at /workspace in DeepTutor>")),
    token: process.env.CI_DEEPTUTOR_TOKEN,
  } : undefined;
  const { server } = composeApp({
    githubApi: opt["github-api"] ?? process.env.CI_GITHUB_API ?? "https://api.github.com",
    appId: opt["app-id"] ?? process.env.CI_APP_ID ?? die("pass --app-id"),
    privateKey: readFileSync(keyFile, "utf8"),
    webhookSecret: opt["webhook-secret"] ?? process.env.CI_WEBHOOK_SECRET ?? die("pass --webhook-secret"),
    publicUrl: opt["public-url"] ?? process.env.CI_APP_URL ?? `http://${host}:${port}`,
    home, owner: opt.owner ?? process.env.CI_APP_OWNER, mode: live ? "live" : "offline", deeptutor, now: await testClock(),
  });
  server.listen(port, host, () => console.log(`continuous-intelligence app (${live ? "DeepTutor + claude" : "offline"}) on http://${host}:${port}  webhook: /webhook  data: ${home}`));
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
}

async function appRegister() {
  const { registerApp } = await import("../app/register.js");
  const org = opt.org ?? die("pass --org <github org>");
  const out = resolve(opt.home ?? join(CONFIG_DIR, "app"));
  const r = await registerApp({ org, webhookUrl: opt["webhook-url"] ?? die("pass --webhook-url <e.g. a smee.io channel>"),
    name: opt.name ?? `continuous-intelligence-${org}`, homepage: opt["public-url"] ?? "https://github.com/factory-level/continuous-intelligence",
    port: Number(opt.port ?? 7432), outDir: out }, (url) => console.log(`Open ${url} in a browser signed in to GitHub (an owner of ${org}) and click "Create GitHub App".`));
  console.log(`Registered ${r.name} (id ${r.id}, slug ${r.slug}). Credentials saved in ${r.dir}.\nInstall it: https://github.com/apps/${r.slug}/installations/new`);
}

async function cmdFakeGithub() {
  const { createFakeGitHub } = await import("../dev/fake-github.js");
  const port = Number(opt.port ?? 7431);
  const { server } = createFakeGitHub({
    appId: opt["app-id"] ?? die("pass --app-id"),
    publicKey: readFileSync(opt["public-key"] ?? die("pass --public-key <App public key .pem>"), "utf8"),
    webhookUrl: opt["webhook-url"] ?? die("pass --webhook-url"), webhookSecret: opt["webhook-secret"] ?? die("pass --webhook-secret"),
  });
  server.listen(port, "127.0.0.1", () => console.log(`fake GitHub on http://127.0.0.1:${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
}

/** Only with an explicit --test-clock-file (live e2e tests): never set in production. */
async function testClock() {
  const file = opt["test-clock-file"];
  if (!file) return undefined;
  const { fileClock } = await import("../dev/test-clock.js");
  console.error(`WARNING: test clock in use (${resolve(file)}): learning-debt dates are shifted. Never use this in production.`);
  return fileClock(resolve(file));
}

/** Read-only: never creates or changes the App's data. */
async function cmdDebt() {
  if (positionals[1] !== "status") die("usage: continuous-intelligence debt status [--project <name>] [--home <dir>] [--json]");
  const { debtStatus, formatDebtStatus } = await import("../app/debt.js");
  const home = resolve(opt.home ?? process.env.CI_APP_HOME ?? join(homedir(), ".local", "share", "continuous-intelligence", "app"));
  const clock = await testClock();
  const rows = debtStatus(join(home, "debt"), { project: opt.project, now: clock?.() });
  if (opt.project && !rows.length) die(`no learning debt recorded for ${opt.project} in ${home}`);
  console.log(opt.json ? JSON.stringify(rows, null, 2) : formatDebtStatus(rows));
}

async function cmdLearn() {
  if (positionals.length === 1) { console.error(LEARN_HELP); process.exit(2); }
  loadSharedEnv();
  const dt = new DeepTutor({
    apiUrl: (opt["deeptutor-api"] ?? process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001").replace(/\/+$/, ""),
    uiUrl: opt["deeptutor-ui"] ?? process.env.CI_DEEPTUTOR_UI ?? "http://127.0.0.1:3782",
    workspaceHostDir: "", token: process.env.CI_DEEPTUTOR_TOKEN,
  });
  const online = async () => { if (!(await dt.health())) die(`DeepTutor is not reachable at ${dt.o.apiUrl}. Start it from your continuous-intelligence checkout: cd deploy/deeptutor && docker compose up -d`); };
  const daily = DAILY[positionals[1]];
  if (daily) return daily({ opt, rest: positionals.slice(2), learn: new Learn(dt, { ws: opt.workspace, log: (m) => console.error(m) }), online,
    topicLine: (t) => console.log(formatTopics([t], (x) => `${dt.o.uiUrl.replace(/\/+$/, "")}/learning/mastery/${x.path_id}`)) });
  await online();
  const stop = new AbortController();
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => {
    if (stop.signal.aborted) process.exit(130);
    console.error("stopping and cleaning up (press again to quit at once)");
    process.exitCode = 130; stop.abort(new Error("stopped"));
  });
  const learn = new Learn(dt, { ws: opt.workspace, signal: stop.signal, log: (m) => console.error(m) });
  const [, sub, ...rest] = positionals;
  const summary = (t: Topic) => console.log(opt.json ? JSON.stringify(t, null, 2) : formatTopics([t], (x) => learn.link(x)));
  const outline = !opt["no-outline"];
  if (sub !== "remove") await learn.checkModel();
  if (sub === "list") {
    const all = await learn.list();
    if (opt.json) return console.log(JSON.stringify(all, null, 2));
    const reviews = new Map(await Promise.all(all.map(async (t) => [t.path_id, await learn.nextReview(t).catch(() => undefined)] as const)));
    return console.log(formatTopics(all, (t) => learn.link(t), reviews));
  }
  if (sub === "add") {
    const r = await learn.add(await learn.find(rest[0] ?? die("usage: learn add <topic> <file|folder|url>...")), [...rest.slice(1), ...(opt.from ?? [])], { outline, mustCover: opt.cover });
    console.error(`${r.added} added, ${r.refreshed} refreshed, ${r.unchanged} unchanged`);
    return summary(r.topic);
  }
  if (sub === "sync") {
    const topics = rest[0] ? [await learn.find(rest[0])] : await learn.list();
    for (const t of topics) {
      const r = await learn.sync(t).catch((e: Error) => { if (stop.signal.aborted) throw e; console.error(`${t.name}: not updated: ${e.message}`); process.exitCode = 1; });
      if (r) console.log(`${t.name}: ${r.refreshed} refreshed, ${r.unchanged} unchanged${r.missing.length ? `, ${r.missing.length} could not be read` : ""}`);
      if (r?.missing.length) process.exitCode = 1;
    }
    return;
  }
  if (sub === "remove") {
    const t = await learn.find(rest[0] ?? die("usage: learn remove <topic id or full name> --yes"), true);
    if (!opt.yes) die(`this deletes "${t.name}" and its progress (${t.map.counts.mastered}/${t.map.counts.total} mastered). Add --yes to confirm.`);
    await learn.remove(t);
    return console.log(`Removed "${t.name}". Your chats about it and any practice questions from them are still in DeepTutor; delete those there.`);
  }
  if (rest.length) die(`put the goal in quotes: learn "${[sub, ...rest].join(" ")}"`);
  summary(await learn.create(sub, { name: opt.name, from: opt.from, mustCover: opt.cover, outline, small: opt.small }));
}

const commands: Record<string, () => unknown> = { app: cmdApp, debt: cmdDebt, learn: cmdLearn, "fake-github": cmdFakeGithub, tutor: cmdTutor, concepts: cmdConcepts, assess: cmdAssess, course: cmdCourse, status: cmdStatus, secret: cmdSecret };
const cmd = positionals[0];
if (opt.version) { console.log(pkg.version); process.exit(0); }
if (cmd && !commands[cmd]) { console.error(`unknown command "${cmd}". See: continuous-intelligence --help`); process.exit(2); }
if (opt.help && cmd === "learn") { console.log(LEARN_HELP); process.exit(0); }
if (opt.help || !cmd) { console.log(HELP); process.exit(0); }
try { await commands[cmd](); } catch (e) { die((e as Error).message); }

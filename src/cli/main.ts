import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { checkBinding } from "../core/binding.js";
import { git, tryGit } from "../core/git.js";
import { isLevel, LEVEL_SPECS, type AssessedLevel } from "../core/levels.js";
import { loadPolicy, STATE_DIR } from "../core/policy.js";
import { recordPath, signRecord, type AssessmentRecord, type Evidence } from "../core/record.js";
import { checkAssessment, checkEvidence } from "../core/verify.js";
import { getProvider } from "../providers/index.js";
import type { Concept, DiffInput, Question } from "../providers/types.js";
import { priorEvidence, writeConceptNote, writeCourse } from "./obsidian.js";

const CONFIG_DIR = join(homedir(), ".config", "continuous-intelligence");
const SECRET_FILE = join(CONFIG_DIR, "secret");

const HELP = `continuous-intelligence — Continuous Intelligence Continuous Development

Commands:
  concepts  [--base <ref>] [--provider claude|offline] [--json]
  assess    --pr <n> [--level light|medium|comprehensive] [--base <ref>] [--vault <dir>]
            [--provider claude|offline] [--answers <file.json>] [--learner <name>]
  course    --pr <n> [--vault <dir>] [--provider ...]     targeted lesson from your last failed attempt
  status    --pr <n> [--level <level>]                     run both merge checks locally
  secret    init                                           create the local signing secret

Environment: CI_SECRET (signing secret), CI_OBSIDIAN_VAULT, CI_PROVIDER, CI_CLAUDE_MODEL`;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pr: { type: "string" }, level: { type: "string" }, base: { type: "string" }, vault: { type: "string" },
    provider: { type: "string" }, answers: { type: "string" }, learner: { type: "string" }, json: { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});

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
  const minChars = policy.minExplanationChars[level] ?? spec.minExplanationChars;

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
  const all = (await provider.extractConcepts(input)).slice(0, spec.maxConcepts);

  const evidence: Evidence[] = [];
  const priorKnowledge: string[] = [];
  const toAssess: Concept[] = [];
  for (const c of all) {
    const prior = priorEvidence(vault, c.id, level, minChars);
    if (prior) { priorKnowledge.push(c.id); evidence.push({ concept: c.id, source: "prior", ...prior }); }
    else toAssess.push(c);
  }
  console.log(`Concepts: ${all.map((c) => c.id).join(", ")}`);
  if (priorKnowledge.length) console.log(`Already demonstrated in your vault (skipped): ${priorKnowledge.join(", ")}`);

  const questions = toAssess.length ? await provider.generateQuestions(toAssess, level, input) : [];
  const rl = answers ? null : createInterface({ input: process.stdin, output: process.stdout });
  const results: Array<{ question: Question; answer: string; score: number; feedback: string }> = [];
  try {
    for (const [i, q] of questions.entries()) {
      const answer = await ask(rl, answers, q, i + 1, questions.length);
      if (q.kind === "mcq") {
        const ok = Number(answer) === q.answerIndex;
        results.push({ question: q, answer: q.choices?.[Number(answer)] ?? answer, score: ok ? 1 : 0,
          feedback: ok ? "Correct." : `Incorrect. Correct answer: ${q.choices?.[q.answerIndex!]}` });
      } else {
        const g = await provider.gradeFreeText(q, answer);
        results.push({ question: q, answer, score: g.score, feedback: g.feedback });
      }
      const r = results.at(-1)!;
      console.log(`  ${r.score >= 0.7 ? "✓" : "✗"} ${Math.round(r.score * 100)}% — ${r.feedback}`);
    }
  } finally { rl?.close(); }

  const score = results.length ? results.reduce((s, r) => s + r.score, 0) / results.length : 1;
  const explanations = new Map<string, string>();
  for (const r of results) if (r.question.kind !== "mcq") {
    explanations.set(r.question.conceptId, [explanations.get(r.question.conceptId), r.answer].filter(Boolean).join("\n\n"));
  }
  const shortOnes = toAssess.filter((c) => (explanations.get(c.id) ?? "").trim().length < minChars);
  const passed = score >= spec.passMark && shortOnes.length === 0;

  if (passed) {
    for (const c of toAssess) {
      const qa = results.filter((r) => r.question.conceptId === c.id).map((r) => ({ q: r.question.prompt, a: r.answer, feedback: r.feedback }));
      evidence.push({ concept: c.id, source: "assessment", ...writeConceptNote(vault, { concept: c, level, pr, explanation: explanations.get(c.id) ?? "", qa }) });
    }
  }

  const record: AssessmentRecord = signRecord({
    version: 1, pr, level, learner, codeCommit, concepts: toAssess.map((c) => c.id), priorKnowledge,
    score: Math.round(score * 1000) / 1000, passed, evidence: passed ? evidence : [], provider: provider.name, ts: new Date().toISOString(),
  }, secret());
  const recFile = join(root, recordPath(pr));
  mkdirSync(dirname(recFile), { recursive: true });
  writeFileSync(recFile, JSON.stringify(record, null, 2) + "\n");
  const stateIgnore = join(root, STATE_DIR, ".gitignore");
  if (!existsSync(stateIgnore)) writeFileSync(stateIgnore, "attempts/\n");
  mkdirSync(join(root, STATE_DIR, "attempts"), { recursive: true });
  writeFileSync(join(root, STATE_DIR, "attempts", `pr-${pr}.json`), JSON.stringify({ provider: provider.name, level, concepts: toAssess,
    misses: results.filter((r) => r.score < 0.7) }, null, 2));

  console.log(`\nScore ${Math.round(score * 100)}% (pass mark ${Math.round(spec.passMark * 100)}%) → ${passed ? "PASSED" : "NOT PASSED"}`);
  if (shortOnes.length) console.log(`Explanations under ${minChars} chars for: ${shortOnes.map((c) => c.id).join(", ")}`);
  console.log(`Record: ${recordPath(pr)}`);
  if (passed) {
    console.log(`Knowledge notes written to ${vault}/ContinuousIntelligence/`);
    console.log(`Next: git add ${recordPath(pr)} && git commit -m "Record assessment for #${pr}" && git push`);
  } else {
    console.log(`Next: continuous-intelligence course --pr ${pr}   then reassess.`);
    process.exitCode = 1;
  }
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

const commands: Record<string, () => unknown> = { concepts: cmdConcepts, assess: cmdAssess, course: cmdCourse, status: cmdStatus, secret: cmdSecret };
const cmd = positionals[0];
if (opt.help || !cmd || !commands[cmd]) { console.log(HELP); process.exit(cmd && !opt.help ? 2 : 0); }
try { await commands[cmd](); } catch (e) { die((e as Error).message); }

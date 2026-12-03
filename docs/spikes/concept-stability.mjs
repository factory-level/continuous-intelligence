// Spike 3: is concept extraction stable enough to recognize "already known"?
// Baseline = today's free-form prompt. Registry = closed vocabulary that grows as PRs are processed.
// Runs on the local `claude` subscription. Usage: node docs/spikes/concept-stability.mjs [runs=3]
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const RUNS = Number(process.argv[2] || 3);
const asDiff = (path) => `diff --git a/${path} b/${path}\nnew file\n+++ b/${path}\n` + readFileSync(path, "utf8").split("\n").map((l) => "+" + l).join("\n");
const PRS = [
  { name: "demo-app#7 (OAuth code flow)", diff: asDiff("test/act/fixtures/demo-app/src/auth/oauth.ts") },
  { name: "billing-service#3 (accounts, bcrypt, SQL)", diff: asDiff("test/e2e/fixtures/billing-service/src/db/accounts.ts") },
  { name: "admin-portal#12 (SSO: OAuth+PKCE, SQL, session cookies)", diff: asDiff("test/e2e/fixtures/admin-portal/src/auth/sso.ts") },
];
const SEED = [
  ["oauth2", "OAuth 2.0 authorization code flow"], ["jwt", "JSON Web Tokens"], ["pkce", "Proof Key for Code Exchange"],
  ["sql-parameterization", "Parameterized SQL queries"], ["async-concurrency", "Async/await and concurrency"], ["password-hashing", "Password hashing"],
];
function claude(prompt, schema) {
  return new Promise((resolve, reject) => {
    const c = spawn("claude", ["-p", "--output-format", "json", "--json-schema", JSON.stringify(schema), "--tools", "", "--strict-mcp-config", "--no-session-persistence"]);
    let out = "", err = ""; c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (err += d));
    c.on("close", (code) => { try { const e = JSON.parse(out); if (code || e.is_error) throw new Error(e.result || err); resolve(e.structured_output); } catch (x) { reject(new Error(`claude: ${x.message} ${err.slice(0, 200)}`)); } });
    c.stdin.end(prompt);
  });
}
const baseSchema = { type: "object", required: ["concepts"], properties: { concepts: { type: "array", items: { type: "object", required: ["id"], properties: { id: { type: "string" }, title: { type: "string" } } } } } };
const regSchema = { type: "object", required: ["concepts"], properties: { concepts: { type: "array", items: { type: "object", required: ["id", "isNew", "title", "reason"],
  properties: { id: { type: "string" }, isNew: { type: "boolean" }, title: { type: "string" }, reason: { type: "string" } } } } } };
const baseline = (diff) => claude(`You review a pull request to decide what its author must understand before merging it.\nList the 1-6 most important technical concepts the change depends on (protocols, security properties, algorithms, framework semantics, architectural decisions). Skip trivia such as formatting or naming. Use stable kebab-case ids (for example "oauth2", "jwt", "react-hooks").\n\nDIFF:\n${diff}`, baseSchema).then((r) => r.concepts.map((c) => c.id));
const withRegistry = (diff, registry) => claude(
  `You map a pull request onto a learner's CONCEPT REGISTRY so we can tell which concepts the author already proved they know.\n` +
  `List the 1-6 most important technical concepts the change depends on. For each one, REUSE an id from the registry whenever the registry concept covers it ` +
  `(same underlying idea, even if this PR uses it in a new place). Only when nothing in the registry fits, propose a NEW kebab-case id at the same granularity as the registry ` +
  `(a reusable idea such as "session-fixation", never something PR-specific such as "admin-sso-callback") and set isNew=true. Give a one-line reason for each.\n\n` +
  `REGISTRY:\n${registry.map(([id, t]) => `- ${id}: ${t}`).join("\n")}\n\nDIFF:\n${diff}`, regSchema).then((r) => r.concepts);
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); const i = [...A].filter((x) => B.has(x)).length; return i / (new Set([...A, ...B]).size || 1); };
const stability = (runs) => { let s = 0, n = 0; for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) { s += jaccard(runs[i], runs[j]); n++; } return n ? s / n : 1; };
const report = { runs: RUNS, baseline: [], registry: [], registryFinal: null };
// Baseline: all PRs x RUNS in parallel.
const base = await Promise.all(PRS.map((p) => Promise.all(Array.from({ length: RUNS }, () => baseline(p.diff)))));
PRS.forEach((p, i) => report.baseline.push({ pr: p.name, runs: base[i], stability: +stability(base[i]).toFixed(2) }));
// Registry: PRs in order; the registry grows with the first run's new ids (as the App would).
const registry = [...SEED];
for (const p of PRS) {
  const runs = await Promise.all(Array.from({ length: RUNS }, () => withRegistry(p.diff, registry)));
  const ids = runs.map((r) => r.map((c) => c.id));
  const reused = runs[0].filter((c) => !c.isNew).map((c) => c.id);
  for (const c of runs[0]) if (c.isNew && !registry.some(([id]) => id === c.id)) registry.push([c.id, c.title]);
  report.registry.push({ pr: p.name, runs: ids, stability: +stability(ids).toFixed(2), reusedFromRegistry: reused, newProposed: runs.map((r) => r.filter((c) => c.isNew).map((c) => c.id)) });
}
report.registryFinal = registry.map(([id]) => id);
writeFileSync("docs/spikes/results/concept-stability.json", JSON.stringify(report, null, 2));
for (const k of ["baseline", "registry"]) { console.log(`\n== ${k}`); for (const r of report[k]) console.log(`${r.stability}  ${r.pr}\n   ${r.runs.map((x) => x.join(",")).join("\n   ")}${r.reusedFromRegistry ? `\n   reused: ${r.reusedFromRegistry.join(",")}` : ""}`); }
console.log("\nregistry final:", report.registryFinal.join(", "));

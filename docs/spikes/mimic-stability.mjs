// Spike 4: is DeepTutor mimic mode stable enough to be the exam generator?
// N runs over 3 security-heavy reference exams (2 choice + 1 written + 1 coding/debug each), concurrency 2,
// in a hidden "ci: exam-forge" workspace. Checks: completion, refusals, count and type fidelity, valid answer keys, time.
// Usage: node docs/spikes/mimic-stability.mjs [runs=10]
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
const API = "http://127.0.0.1:8001", HOST_WS = "deploy/deeptutor/data/user/workspace/ci", RUNS = Number(process.argv[2] || 10);
const PAPERS = {
  oauth: [
    { question_text: "loginRedirect stores a random `state` in the session before redirecting to the IdP. Which attack does verifying `state` on the callback prevent? A) Token replay B) Login CSRF / authorization-response injection C) XSS D) Clickjacking", question_type: "choice", difficulty: "medium", answer: "B" },
    { question_text: "The callback exchanges the code at TOKEN_URL with the client secret. Which property makes a leaked authorization code useless to an attacker? A) It is base64 encoded B) It must be redeemed with the client's credentials (and PKCE verifier) C) It is sent over HTTPS D) It expires after 24 hours", question_type: "choice", difficulty: "medium", answer: "B" },
    { question_text: "Explain why tokens are obtained through a server-side code exchange instead of being returned directly in the redirect URL.", question_type: "written", difficulty: "medium", answer: "URLs leak (history, logs, Referer); the short-lived code is useless without client authentication; tokens travel only on the back channel." },
    { question_text: "Users report intermittent 'undefined access_token' crashes after login. The callback calls res.json() without checking res.ok. Diagnose the bug and write the fix.", question_type: "coding", difficulty: "hard", answer: "A 4xx invalid_grant body is parsed as tokens; check res.ok and surface error/error_description before using tokens." },
  ],
  passwords: [
    { question_text: "createAccount hashes passwords with bcrypt cost 12. Why use a deliberately slow hash instead of SHA-256? A) Shorter output B) Makes offline brute force of a leaked table expensive C) Encrypts so it can be reversed D) Required by Postgres", question_type: "choice", difficulty: "medium", answer: "B" },
    { question_text: "verifyLogin compares against a dummy hash when the email does not exist. What does this prevent? A) SQL injection B) Account enumeration through response timing C) Hash collisions D) Session fixation", question_type: "choice", difficulty: "medium", answer: "B" },
    { question_text: "listAccounts interpolates the sort column into SQL but binds the limit. Explain why identifiers cannot be bound parameters and how the allowlist keeps this safe.", question_type: "written", difficulty: "medium", answer: "Placeholders bind values, not identifiers; an allowlist restricts the column to known-safe names, so user input never reaches the SQL text." },
    { question_text: "A teammate changes listAccounts to `ORDER BY ${sort}` directly. Show an input that exploits it and write the corrected code.", question_type: "coding", difficulty: "hard", answer: "e.g. sort='(CASE WHEN (SELECT ...) THEN email END)' or a stacked expression; restore the allowlist check before interpolation." },
  ],
  sso: [
    { question_text: "startSso sends code_challenge=SHA256(verifier). What does PKCE protect against? A) Phishing B) A stolen authorization code being redeemed by another client C) Token expiry D) CORS errors", question_type: "choice", difficulty: "medium", answer: "B" },
    { question_text: "finishSso calls req.session.regenerate() before setting adminId. Which attack does this prevent? A) Session fixation B) CSRF C) Open redirect D) Timing attacks", question_type: "choice", difficulty: "medium", answer: "A" },
    { question_text: "Explain why the sid cookie is set with httpOnly, secure and sameSite=lax, and what each flag defends against.", question_type: "written", difficulty: "medium", answer: "httpOnly blocks JS/XSS theft; secure keeps it off plaintext HTTP; sameSite=lax limits cross-site sending (CSRF) while allowing top-level navigation." },
    { question_text: "finishSso decodes the id_token payload with base64 and trusts the email claim. Diagnose the security bug and write the fix.", question_type: "coding", difficulty: "hard", answer: "The signature, issuer, audience and expiry are never verified, so a forged token grants admin; verify the id_token with the IdP JWKS (or use userinfo) before trusting claims." },
  ],
};
const j = async (method, path, ws, body) => { const r = await fetch(API + path, { method, headers: { "content-type": "application/json", ...(ws ? { "x-deeptutor-workspace": ws } : {}) }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
const regs = await j("GET", "/api/settings/workspace/registrations");
let ws = (regs.workspaces || regs.items || []).find((w) => w.name === "ci: exam-forge")?.workspace_id;
mkdirSync(`${HOST_WS}/_exam-forge`, { recursive: true }); chmodSync(`${HOST_WS}/_exam-forge`, 0o777);
if (!ws) ws = (await j("POST", "/api/settings/workspace/registrations", null, { name: "ci: exam-forge", path: "/workspace/ci/_exam-forge", instructions: "Exam generation. Not for learners." })).workspace?.workspace_id;
for (const [k, qs] of Object.entries(PAPERS)) { mkdirSync(`${HOST_WS}/_exam-forge/${k}`, { recursive: true }); writeFileSync(`${HOST_WS}/_exam-forge/${k}/ref_questions.json`, JSON.stringify({ questions: qs })); }
function mimic(paper) {
  return new Promise((resolve) => {
    const t0 = Date.now(), res = { paper, ok: false, secs: 0, qa: [], error: "", calls: 0, sessionId: "" };
    const sock = new WebSocket(`ws://127.0.0.1:8001/ws?dt_workspace=${ws}`);
    const done = (e) => { if (res.done) return; res.done = true; res.secs = +((Date.now() - t0) / 1000).toFixed(1); if (e) res.error = e; try { sock.close(); } catch {} resolve(res); };
    const timer = setTimeout(() => done("timeout 6min"), 6 * 60_000);
    sock.onopen = () => sock.send(JSON.stringify({ type: "start_turn", protocol_version: "2.0", capability: "deep_question", content: "Mimic this exam.", knowledge_bases: [], tools: [],
      config: { mode: "mimic", paper_path: `/workspace/ci/_exam-forge/${paper}`, max_questions: 10 } }));
    sock.onmessage = (m) => { const e = JSON.parse(String(m.data)); if (e.session_id) res.sessionId = e.session_id;
      if (e.type === "error") res.error = String(e.content).slice(0, 300);
      if (e.type === "result") res.qa = (e.metadata?.summary?.results || []).map((r) => r.qa_pair).filter(Boolean);
      if (e.type === "done") { clearTimeout(timer); res.calls = e.metadata?.usage_summary?.total_calls ?? 0; res.ok = e.metadata?.status === "completed" && res.qa.length > 0; done(); } };
    sock.onclose = () => { clearTimeout(timer); done(res.error || "closed before done"); };
  });
}
const order = Array.from({ length: RUNS }, (_, i) => Object.keys(PAPERS)[i % 3]);
const results = []; let next = 0;
await Promise.all([0, 1].map(async () => { while (next < order.length) { const p = order[next++]; const r = await mimic(p); results.push(r); console.log(`${r.ok ? "OK " : "ERR"} ${p} ${r.secs}s calls=${r.calls} q=${r.qa.length} ${r.error}`); } }));
const check = (r) => { const ref = PAPERS[r.paper]; const types = r.qa.map((q) => q.question_type); return {
  countMatch: r.qa.length === ref.length, typesMatch: JSON.stringify(types) === JSON.stringify(ref.map((q) => q.question_type)),
  choiceKeysValid: r.qa.filter((q) => q.question_type === "choice").every((q) => q.options && q.options[q.correct_answer]),
  allHaveAnswers: r.qa.every((q) => (q.correct_answer || "").trim().length > 0), types }; };
const rows = results.map((r) => ({ paper: r.paper, ok: r.ok, secs: r.secs, calls: r.calls, error: r.error, sessionId: r.sessionId, ...(r.ok ? check(r) : {}) }));
const refusal = /safeguard|usage policy|violate|refus/i;
const summary = { runs: RUNS, completed: rows.filter((r) => r.ok).length, refusals: rows.filter((r) => refusal.test(r.error)).length,
  countMatch: rows.filter((r) => r.countMatch).length, typesMatch: rows.filter((r) => r.typesMatch).length, choiceKeysValid: rows.filter((r) => r.choiceKeysValid).length,
  medianSecs: rows.map((r) => r.secs).sort((a, b) => a - b)[Math.floor(rows.length / 2)], workspace: ws };
writeFileSync("docs/spikes/results/mimic-stability.json", JSON.stringify({ summary, rows, sample: results.find((r) => r.ok)?.qa }, null, 2));
console.log(JSON.stringify(summary, null, 2));

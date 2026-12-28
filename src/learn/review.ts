/**
 * Reviews in the terminal.
 *   - Topics: a conversation with DeepTutor's own tutor in review mode, so its grading and schedule are the real ones.
 *   - Pull requests: one written question per due concept, graded and recorded exactly like a re-check in the App.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { DeepTutorLedger, ProvenConcept } from "../app/ledger.js";
import { retentionPath, type RetentionFile } from "../app/retention.js";
import type { DiffInput, Provider, Question } from "../providers/types.js";
import type { MasteryCard } from "../tutor/deeptutor.js";
import { appHome, writeJson } from "./home.js";
import type { Learn, Topic } from "./learn.js";

const PASS = 0.7;

/** Reads one line at a time. Undefined once the learner leaves (q, Ctrl-C, Ctrl-D). Works with piped input too. */
export class Prompt {
  private lines: string[] = []; private waiting?: (l: string | undefined) => void; private closed = false;
  private rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  constructor() {
    this.rl.on("line", (l) => { if (this.waiting) { const w = this.waiting; this.waiting = undefined; w(l); } else this.lines.push(l); });
    this.rl.on("SIGINT", () => this.rl.close());
    this.rl.on("close", () => { this.closed = true; this.waiting?.(undefined); });
  }
  async ask(prompt = "\n> "): Promise<string | undefined> {
    for (;;) {
      if (!this.lines.length && this.closed) return undefined;
      process.stdout.write(prompt);
      const l = (this.lines.shift() ?? await new Promise<string | undefined>((ok) => { this.waiting = ok; }))?.trim();
      if (l === undefined || /^(q|quit|exit)$/i.test(l)) return undefined;
      if (l) return l;
    }
  }
  close() { this.rl.close(); }
}

const plain = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").trim();
function showCard(c: MasteryCard) {
  console.log(`\n${plain(c.prompt)}`);
  for (const o of c.options ?? []) console.log(`  ${o.label}) ${plain(o.body)}`);
  for (const [i, q] of (c.questions ?? []).entries()) { console.log(`\n(${i + 1})`); showCard(q); }
}

/** Returns false when the learner left before the topic's reviews were done. */
export async function reviewTopic(learn: Learn, topic: Topic, io: Prompt, maxTurns = 20): Promise<boolean> {
  console.log(`\n── ${topic.name}: ${topic.map.due_reviews} due ──`);
  let sessionId: string | undefined, content = "Start my due reviews. Keep it brief: one question at a time.", card: MasteryCard | undefined, answers: Record<string, string> | undefined;
  for (let i = 0; i < maxTurns; i++) {
    const r = await learn.dt.runTurn(learn.o.ws, { capability: "mastery_path", content, sessionId, extra: { workspace_mode: "mastery_path", mastery_path_id: topic.path_id, mastery_session_mode: "review",
      ...(card ? { mastery_answer: { question_id: card.question_id, text: content, ...(answers ? { answers } : {}) } } : {}) } });
    sessionId = r.sessionId; card = r.card; answers = undefined;
    if (r.grade && r.grade.is_correct !== null) console.log(`\n${r.grade.is_correct ? "✓ Correct" : `✗ Not quite${r.grade.correct_body ? `. Answer: ${r.grade.correct_label}) ${plain(r.grade.correct_body)}` : ""}`}`);
    if (r.text) console.log(`\n${plain(r.text)}`);
    const left = (await learn.dt.api<Topic>(`/api/mastery-paths/topics/${topic.path_id}`, { ws: learn.o.ws })).map.due_reviews;
    if (!left && !card) { console.log("\nThat topic's reviews are done."); return true; }
    if (card) showCard(card);
    if (card?.questions?.length) {
      answers = {};
      for (const [k, q] of card.questions.entries()) { const a = await io.ask(`\n(${k + 1}) > `); if (a === undefined) return false; answers[q.question_id] = a; }
      content = Object.values(answers).join("\n");
    } else {
      const a = await io.ask();
      if (a === undefined) return false;
      content = a;
    }
  }
  console.log(`\nStopping here for now. Carry on in DeepTutor: ${learn.link(topic)}`);
  return true;
}

/** The code each concept came from, from the App's own records. */
export function codeFor(concepts: ProvenConcept[], home = appHome()): DiffInput {
  const dir = join(home, "gates"), want = new Set(concepts.map((c) => `${c.repo}#${c.pr}`)), diffs = new Map<string, string>();
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith(".json")) : []) {
    try { const g = JSON.parse(readFileSync(join(dir, f), "utf8")) as { repo: string; pr: number; diff?: string }; const k = `${g.repo}#${g.pr}`; if (g.diff && want.has(k)) diffs.set(k, g.diff); } catch { /* skip a damaged record */ }
  }
  const each = Math.floor(55_000 / Math.max(diffs.size, 1));
  return { files: [], diff: [...diffs].map(([k, d]) => `# ${k}\n${d.slice(0, each)}`).join("\n") || "(The code is no longer available. Ask about the concept itself, using its summary.)" };
}

export interface Outcome { concept: ProvenConcept; score: number; remembered: boolean }
/** Asks one written question per concept. Each result is saved as soon as it is graded, so leaving early loses nothing. */
export async function askConcepts(concepts: ProvenConcept[], provider: Provider, ledger: DeepTutorLedger, learner: string, io: Prompt, saved?: (o: Outcome) => void): Promise<Outcome[]> {
  if (!concepts.length) return [];
  console.log(`\nWriting ${concepts.length} question${concepts.length === 1 ? "" : "s"} (up to a minute)…`);
  const qs = await provider.generateQuestions(concepts.map((c) => ({ id: c.conceptId, title: c.title, summary: c.summary, files: [] })), "light", codeFor(concepts));
  const out: Outcome[] = [];
  for (const [i, c] of concepts.entries()) {
    const q: Question | undefined = qs.find((x) => x.conceptId === c.conceptId && x.kind !== "mcq");
    if (!q) { console.log(`\nNo question could be written for ${c.title}; it stays due.`); continue; }
    console.log(`\n[${i + 1}/${concepts.length}] ${c.title} (${c.repo}#${c.pr})\n${plain(q.prompt)}`);
    const a = await io.ask();
    if (a === undefined) return out;
    const g = await provider.gradeFreeText(q, a), remembered = g.score >= PASS;
    console.log(`\n${remembered ? "✓" : "✗"} ${g.feedback}`);
    // The same place it was proven, so this updates that record instead of adding another.
    if (remembered) await ledger.recordPass(learner, { repo: c.repo, pr: c.pr, headSha: c.headSha }, [{ id: c.conceptId, title: c.title, summary: c.summary }], c.level ?? "light", g.score);
    else { await ledger.recordLapse(learner, c.conceptId); console.log("  It will come back in your next review."); }
    const o = { concept: c, score: g.score, remembered }; out.push(o); saved?.(o);
  }
  return out;
}

export const saveRetention = (f: RetentionFile, home = appHome()) => writeJson(retentionPath(home), f);

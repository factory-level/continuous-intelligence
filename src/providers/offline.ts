import { LEVEL_SPECS, type AssessedLevel } from "../core/levels.js";
import { CATALOG, GENERIC, type CatalogEntry } from "./catalog.js";
import type { Concept, DiffInput, Grade, Provider, Question } from "./types.js";

const byId = new Map([...CATALOG, GENERIC].map((e) => [e.id, e]));

/** Splits a unified diff into added lines per file. */
export function addedLinesByFile(diff: string): Map<string, string> {
  const out = new Map<string, string>();
  let file = "";
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) { file = line.slice(4).replace(/^b\//, ""); out.set(file, ""); continue; }
    if (file && line.startsWith("+") && !line.startsWith("+++")) out.set(file, out.get(file) + line.slice(1) + "\n");
  }
  return out;
}

const concept = (e: CatalogEntry, files: string[]): Concept => ({ id: e.id, title: e.title, summary: e.summary, files });

/** Free-text score: share of rubric groups covered, with 60% coverage counting as full marks. */
export function rubricScore(answer: string, rubric: string[][]): { score: number; missing: string[] } {
  const text = answer.toLowerCase();
  const missing = rubric.filter((group) => !group.some((t) => text.includes(t.toLowerCase()))).map((g) => g[0]);
  const covered = rubric.length - missing.length;
  const needed = Math.max(1, Math.ceil(rubric.length * 0.6));
  return { score: Math.min(1, covered / needed), missing };
}

export const offlineProvider: Provider = {
  name: "offline",

  async extractConcepts({ diff }: DiffInput) {
    const added = addedLinesByFile(diff);
    const found: Concept[] = [];
    for (const entry of CATALOG) {
      const files = [...added].filter(([, text]) => entry.patterns.some((p) => p.test(text))).map(([f]) => f);
      if (files.length) found.push(concept(entry, files));
    }
    return found.length ? found : [concept(GENERIC, [...added.keys()])];
  },

  async generateCoursework(concepts: Concept[]) {
    return concepts.map((c) => {
      const e = byId.get(c.id) ?? GENERIC;
      const files = c.files.length ? `\n\n**Where it appears in this PR:** ${c.files.map((f) => `\`${f}\``).join(", ")}` : "";
      return { conceptId: c.id, title: e.title, markdown: `${e.summary}\n\n${e.lesson}${files}` };
    });
  },

  async generateQuestions(concepts: Concept[], level: AssessedLevel) {
    const spec = LEVEL_SPECS[level];
    const qs: Question[] = [];
    for (const c of concepts) {
      const e = byId.get(c.id) ?? GENERIC;
      e.mcq.slice(0, spec.mcq).forEach((m, i) => qs.push({ id: `${c.id}:mcq${i + 1}`, conceptId: c.id, kind: "mcq", prompt: m.prompt, choices: m.choices, answerIndex: m.answerIndex }));
      if (spec.explain) qs.push({ id: `${c.id}:explain1`, conceptId: c.id, kind: "explain", prompt: e.explain.prompt, rubric: e.explain.rubric.map((g) => g.join(" / ")) });
      if (spec.debug) qs.push({ id: `${c.id}:debug1`, conceptId: c.id, kind: "debug", prompt: e.debug.prompt, rubric: e.debug.rubric.map((g) => g.join(" / ")) });
    }
    return qs;
  },

  async gradeFreeText(q: Question, answer: string): Promise<Grade> {
    const e = byId.get(q.conceptId) ?? GENERIC;
    const rubric = q.kind === "debug" ? e.debug.rubric : e.explain.rubric;
    const { score, missing } = rubricScore(answer, rubric);
    return { score, feedback: missing.length ? `Not covered: ${missing.join(", ")}` : "Covers the key points." };
  },

  async generateCourse(concepts, misses) {
    const parts = concepts.map((c) => {
      const e = byId.get(c.id) ?? GENERIC;
      const own = misses.filter((m) => m.question.conceptId === c.id);
      const gaps = own.map((m) => `- **${m.question.prompt}**\n  - ${m.feedback}`).join("\n");
      return `## ${e.title}\n\n${e.summary}\n\n${e.lesson}\n\n${gaps ? `### Your gaps\n\n${gaps}\n` : ""}`;
    });
    return `# Remedial course\n\n${parts.join("\n")}`;
  },
};

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse, stringify } from "yaml";
import { isLevel, rank, type AssessedLevel } from "../core/levels.js";
import { sha256 } from "../core/record.js";
import type { Concept } from "../providers/types.js";

export const VAULT_FOLDER = "ContinuousIntelligence";
export const notePath = (conceptId: string) => `${VAULT_FOLDER}/${conceptId}.md`;
const EXPLANATION_HEADING = "## My explanation";

export interface ConceptNote {
  frontmatter: { concept?: string; demonstrated?: boolean; level?: string; pr?: number; date?: string; explanationSha256?: string };
  explanation: string;
}

export function readNote(vault: string, conceptId: string): ConceptNote | null {
  const file = join(vault, notePath(conceptId));
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const body = fm ? text.slice(fm[0].length) : text;
  const start = body.indexOf(EXPLANATION_HEADING);
  let explanation = "";
  if (start >= 0) {
    const rest = body.slice(start + EXPLANATION_HEADING.length);
    const end = rest.search(/\n## /);
    explanation = (end >= 0 ? rest.slice(0, end) : rest).trim();
  }
  return { frontmatter: fm ? (parse(fm[1]) ?? {}) : {}, explanation };
}

/** A vault note counts as prior knowledge when it was demonstrated at the required level or higher and is unedited. */
export function priorEvidence(vault: string, conceptId: string, level: AssessedLevel, minChars: number) {
  const note = readNote(vault, conceptId);
  if (!note || note.frontmatter.demonstrated !== true) return null;
  const noteLevel = note.frontmatter.level;
  if (!isLevel(noteLevel) || rank(noteLevel) < rank(level)) return null;
  const hash = sha256(note.explanation);
  if (note.frontmatter.explanationSha256 !== hash || note.explanation.length < minChars) return null;
  return { notePath: notePath(conceptId), sha256: hash, chars: note.explanation.length };
}

export function writeConceptNote(vault: string, args: {
  concept: Concept; level: AssessedLevel; pr: number; explanation: string; qa: Array<{ q: string; a: string; feedback?: string }>;
}) {
  const explanation = args.explanation.trim();
  const hash = sha256(explanation);
  const fm = { concept: args.concept.id, title: args.concept.title, demonstrated: true, level: args.level, pr: args.pr,
    date: new Date().toISOString().slice(0, 10), explanationSha256: hash, tags: ["continuous-intelligence", `level/${args.level}`] };
  const qa = args.qa.map((x) => `### ${x.q}\n\n${x.a}${x.feedback ? `\n\n> ${x.feedback}` : ""}`).join("\n\n");
  const text = `---\n${stringify(fm).trim()}\n---\n# ${args.concept.title}\n\n${args.concept.summary}\n\n${EXPLANATION_HEADING}\n\n${explanation}\n\n## Assessment answers (PR #${args.pr})\n\n${qa}\n`;
  const file = join(vault, notePath(args.concept.id));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return { notePath: notePath(args.concept.id), sha256: hash, chars: explanation.length };
}

export function writeCourse(vault: string, pr: number, markdown: string): string {
  const rel = `${VAULT_FOLDER}/Courses/pr-${pr}-${new Date().toISOString().replace(/[:.]/g, "-")}.md`;
  const file = join(vault, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, markdown);
  return file;
}

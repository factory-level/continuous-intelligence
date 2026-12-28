/**
 * Canonical concept registry. Concept IDs have to be stable across PRs and repos, or "already known"
 * can never match (spike 3: free-form extraction drifted to Jaccard 0.29-0.57, while extraction against
 * a registry was 1.0 stable for reused concepts). The extractor must reuse registry IDs, and any new
 * ID it proposes is added straight away so later PRs reuse it.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CATALOG } from "../providers/catalog.js";
import { clip, runClaude } from "../providers/claude-cli.js";
import type { Concept, Provider } from "../providers/types.js";

export interface RegistryEntry { id: string; title: string; summary: string; addedAt: string; source: string }
export interface ExtractedConcept extends Concept { isNew: boolean; reason: string }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export class ConceptRegistry {
  private entries: RegistryEntry[];
  constructor(readonly file: string) {
    if (existsSync(file)) this.entries = JSON.parse(readFileSync(file, "utf8")) as RegistryEntry[];
    else {
      const now = new Date().toISOString();
      this.entries = CATALOG.map((c) => ({ id: c.id, title: c.title, summary: c.summary, addedAt: now, source: "seed" }));
      this.save();
    }
  }
  list(): readonly RegistryEntry[] { return this.entries; }
  has(id: string) { return this.entries.some((e) => e.id === id); }
  get(id: string) { return this.entries.find((e) => e.id === id); }
  /** Adds new concepts. Returns the canonical id (an existing id when the slug already matches one). */
  add(c: { id: string; title: string; summary: string }, source: string): string {
    const id = slug(c.id);
    const existing = this.entries.find((e) => e.id === id || slug(e.title) === slug(c.title));
    if (existing) return existing.id;
    this.entries.push({ id, title: c.title, summary: c.summary, addedAt: new Date().toISOString(), source });
    this.save();
    return id;
  }
  private save() {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.entries, null, 2));
    renameSync(`${this.file}.tmp`, this.file);
  }
}

export interface ConceptExtractor {
  name: string;
  extract(diff: string, files: string[], registry: ConceptRegistry, source: string): Promise<ExtractedConcept[]>;
}

const schema = {
  type: "object", required: ["concepts"],
  properties: { concepts: { type: "array", items: { type: "object", required: ["id", "isNew", "title", "summary", "files", "reason"],
    properties: { id: { type: "string" }, isNew: { type: "boolean" }, title: { type: "string" }, summary: { type: "string" },
      files: { type: "array", items: { type: "string" } }, reason: { type: "string" } } } } },
};

/** Extraction on the local `claude` subscription, constrained to the registry vocabulary. */
export const claudeRegistryExtractor: ConceptExtractor = {
  name: "claude-registry",
  async extract(diff, _files, registry, source) {
    const res = (await runClaude(
      `You map a pull request onto a learner's CONCEPT REGISTRY so we can tell which concepts the author already proved they know.\n` +
      `List the 1-6 most important technical concepts the change depends on (protocols, security properties, algorithms, framework semantics, architectural decisions). Skip trivia. List them most important first: the exam may cover only the first few.\n` +
      `For each one, REUSE an id from the registry whenever the registry concept covers it (same underlying idea, even if this PR uses it in a new place). ` +
      `Only when nothing in the registry fits, propose a NEW kebab-case id at the same granularity as the registry (a reusable idea such as "session-fixation", never something ` +
      `PR-specific such as "admin-sso-callback") and set isNew=true. Summaries describe the idea as used in THIS diff. Give a one-line reason for each mapping.\n\n` +
      `REGISTRY:\n${registry.list().map((e) => `- ${e.id}: ${e.title}`).join("\n")}\n\nDIFF:\n${clip(diff)}`, schema)) as { concepts: ExtractedConcept[] };
    return canonicalize(res.concepts, registry, source);
  },
};

/** Deterministic extraction for tests and offline runs: the catalog patterns, which are the seed registry. */
export function providerExtractor(provider: Provider): ConceptExtractor {
  return {
    name: `${provider.name}-registry`,
    async extract(diff, files, registry, source) {
      const found = await provider.extractConcepts({ diff, files });
      return canonicalize(found.map((c) => ({ ...c, isNew: !registry.has(c.id), reason: "catalog pattern" })), registry, source);
    },
  };
}

/** Registry ids win; new ids are registered; duplicates collapse. */
function canonicalize(concepts: ExtractedConcept[], registry: ConceptRegistry, source: string): ExtractedConcept[] {
  const out = new Map<string, ExtractedConcept>();
  for (const c of concepts) {
    const known = registry.has(c.id);
    const id = known ? c.id : registry.add(c, source);
    if (!out.has(id)) out.set(id, { ...c, id, isNew: !known && id === slug(c.id) });
  }
  return [...out.values()];
}

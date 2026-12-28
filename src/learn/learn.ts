/**
 * "Teach me this": puts any topic into DeepTutor as a mastery path (Learning → Mastery in its UI).
 *
 * A mastery path is a goal, the materials to teach from, and a map of objectives. DeepTutor probes each objective,
 * teaches what you don't know, and schedules the reviews. Materials are stored as notebooks, because the tutor reads
 * those in full; knowledge bases would need an embedding API key.
 *
 * Rules kept here:
 *   - Updating never loses progress: existing objectives and sources keep their ids, which is what evidence hangs on.
 *   - New notebooks are written and linked before old ones are deleted.
 *   - A notebook is deleted only if this tool made it, no topic uses it, and the learner hasn't saved anything in it.
 */
import type { DeepTutor } from "../tutor/deeptutor.js";
import { clipText, excerpt, isUrl, loadMaterial, MAX_PARTS, toParts, type Material, type Part } from "./materials.js";

/** How the person started this command, so the commands we suggest work for them too. */
export const LEARN = process.env.npm_lifecycle_event === "learn" ? "npm run learn --" : "learn";

const OWNER = "continuous-intelligence";
const MAX_MODULES = 20;
/** Objectives in a small topic: about one sitting. */
const SMALL = 5;

export interface TopicSource { id: string; kind: string; source_id: string; label: string; excerpt: string; available: boolean; metadata: Record<string, unknown> }
interface Kp { id?: string; name: string; type: string; prerequisite_ids?: string[]; topic_source_ids?: string[]; required_visual_tasks?: string[] }
interface Module { id?: string; name: string; objective: string; pass_threshold?: number; knowledge_points: Kp[] }
export interface Topic {
  path_id: string; name: string; path_revision: number; metadata: { goal: string }; sources: TopicSource[];
  next: { action: string; knowledge_point_name?: string };
  map: { counts: { mastered: number; learning: number; new: number; total: number }; due_reviews: number; modules: Array<{ name: string; knowledge_points: Array<{ name: string; status: string }> }> };
}
interface Draft { description: string; modules: Module[]; coverage?: { missing: Array<{ document: string }> } }

export interface LearnOptions { ws?: string; signal?: AbortSignal; log?: (m: string) => void }
export interface CreateOptions extends LearnOptions { name?: string; from?: string[]; mustCover?: string[]; outline?: boolean; small?: boolean }

const T = "/api/mastery-paths";
const post = (body: unknown, ws?: string) => ({ method: "POST", body: JSON.stringify(body), ws });
const put = (body: unknown, ws?: string) => ({ method: "PUT", body: JSON.stringify(body), ws });
/** Symbols count ("C#" is not "C++"); case, spacing and final punctuation don't. */
const OUTLINE_CHARS = 24_000;
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/[\s.!?]+$/, "").trim();
const ours = (s: TopicSource) => s.kind === "notebook" && s.metadata?.owner === OWNER;
const refOf = (s: TopicSource) => String(s.metadata?.ref ?? "");

export class Learn {
  constructor(readonly dt: DeepTutor, readonly o: LearnOptions = {}) {}
  private log(m: string) { this.o.log?.(m); }
  private get ws() { return this.o.ws; }

  link(t: { path_id: string }) {
    return `${this.dt.o.uiUrl.replace(/\/+$/, "")}/learning/mastery/${t.path_id}${this.ws ? `?dt_workspace=${encodeURIComponent(this.ws)}` : ""}`;
  }

  async list(): Promise<Topic[]> { return (await this.dt.api<{ topics: Topic[] }>(`${T}/topics`, { ws: this.ws })).topics; }

  /** By id or name. Unless `exact`, the start of any word in the name will do, if it matches one topic. */
  async find(q: string, exact = false): Promise<Topic> {
    const all = await this.list();
    const n = norm(q);
    const same = all.filter((t) => t.path_id === q || norm(t.name) === n);
    const hits = same.length || exact ? same : n ? all.filter((t) => ` ${norm(t.name)}`.includes(` ${n}`)) : [];
    if (hits.length === 1) return hits[0];
    if (!hits.length) throw new Error(`no topic ${exact ? "is named exactly" : "matches"} "${q}". See: ${LEARN} list`);
    throw new Error(`"${q}" matches ${hits.length} topics; use an id:\n${hits.map((t) => `  ${t.path_id}  ${t.name}`).join("\n")}`);
  }

  async create(goal: string, o: CreateOptions = {}): Promise<Topic> {
    goal = goal.trim();
    if (!goal) throw new Error("say what you want to learn, e.g. learn \"How TCP congestion control works\"");
    if (goal.length > 2000) throw new Error("the goal is over 2,000 characters; put the detail in a file and pass it with --from");
    if ((o.name?.length ?? 0) > 120) throw new Error("--name can be at most 120 characters");
    const wanted = new Set([goal, o.name ?? ""].map(norm).filter(Boolean));
    const dup = (await this.list()).find((t) => wanted.has(norm(t.metadata.goal)) || wanted.has(norm(t.name)));
    if (dup) throw new Error(`you already have this topic: "${dup.name}"\n  add material: ${LEARN} add ${dup.path_id} <file|folder|url>\n  open it: ${this.link(dup)}`);

    const materials = await this.load(o.from ?? []);
    const parts = this.fit(materials, 0);
    const draft = o.outline === false ? undefined : await this.draft(o.name || goal, goal, parts.map((p) => p.part), o.mustCover, o.small);
    return this.withNotebooks(parts, async (sources) => this.dt.api<Topic>(`${T}/topics`, post({
      name: o.name ?? "", goal, sources, description: draft?.description ?? "", modules: draft?.modules.map(cleanModule) ?? [],
    }, this.ws)));
  }

  /** Adds materials to a topic, or refreshes ones it already has. New material also extends the map, unless outline is false. */
  async add(topic: Topic, inputs: string[], o: { outline?: boolean; mustCover?: string[] } = {}): Promise<{ topic: Topic; added: number; refreshed: number; unchanged: number }> {
    if (!inputs.length) throw new Error("pass at least one file, folder or URL to add");
    return this.apply(topic, await this.load(inputs), o);
  }

  /** Re-reads every file, folder and page this tool added, and updates the ones that changed. */
  async sync(topic: Topic) {
    const refs = [...new Set(topic.sources.filter(ours).map(refOf).filter(Boolean))];
    const materials: Material[] = [], missing: string[] = [];
    const keep = (r: string, why: string) => { missing.push(r); this.log(`kept the old copy of ${r}: ${why}`); };
    for (const r of refs) {
      try {
        const [m] = await this.load([r]);
        const before = Number(topic.sources.find((s) => ours(s) && refOf(s) === r)?.metadata.chars ?? 0);
        // A page that suddenly has almost nothing left is far more often an error or sign-in page than an edit.
        if (isUrl(r) && chars(m) < before / 5) keep(r, `it now has ${chars(m)} characters, down from ${before}. If that's right, remove and add it again`);
        else materials.push(m);
      } catch (e) { this.o.signal?.throwIfAborted(); keep(r, (e as Error).message); }
    }
    const r = await this.apply(topic, materials, { outline: false });
    if (r.refreshed) await this.warnStale(r.topic, materials.filter((m) => topic.sources.some((s) => ours(s) && refOf(s) === m.ref && s.metadata.sha !== m.sha)).map((m) => m.ref));
    return { ...r, missing };
  }

  /** The tutor reads the new text, but objectives keep the wording they were given from the old one. */
  private async warnStale(topic: Topic, refs: string[]) {
    const ids = new Set(topic.sources.filter((s) => ours(s) && refs.includes(refOf(s))).map((s) => s.id));
    const all = (await this.modules(topic.path_id)).flatMap((m) => m.knowledge_points);
    // Maps DeepTutor generates don't say which source an objective came from; ones edited in its UI can.
    const linked = all.filter((k) => k.topic_source_ids?.length);
    const names = (linked.length ? linked.filter((k) => k.topic_source_ids!.some((id) => ids.has(id))) : all).map((k) => k.name);
    if (names.length) this.log(`  the text is updated, but the map's ${names.length} objective(s) were worded from the old version. If the change affects any, ask the tutor to revise them:\n${names.slice(0, 8).map((n) => `    - ${n}`).join("\n")}${names.length > 8 ? `\n    … and ${names.length - 8} more` : ""}`);
  }

  /** When the topic's next review falls due (ms), if one is scheduled. */
  async nextReview(topic: Topic): Promise<number | undefined> {
    const b = await this.dt.api<{ cards: Array<{ next_review_at: number | null }> }>(`${T}/progress/${topic.path_id}/board`, { ws: this.ws });
    const at = b.cards.map((c) => c.next_review_at).filter((x): x is number => !!x);
    return at.length ? Math.min(...at) * 1000 : undefined;
  }

  /**
   * DeepTutor gives a model name it doesn't know a 16k-token window. The tutor's instructions alone are bigger, so it
   * silently drops everything the tutor reads, including your material. The bare Claude Code names ("sonnet") do this.
   */
  async checkModel(): Promise<void> {
    type Catalog = { catalog: { services: { llm: { active_model_id: string; profiles: Array<{ binding: string; models: Array<{ id: string; model: string; context_window?: unknown }> }> } } } };
    const llm = (await this.dt.api<Catalog>("/api/settings/catalog").catch(() => undefined))?.catalog.services.llm;
    const p = llm?.profiles.find((x) => x.models.some((m) => m.id === llm.active_model_id)), m = p?.models.find((x) => x.id === llm!.active_model_id);
    if (p?.binding === "claude_code" && m && !m.context_window && !/claude/i.test(m.model)) {
      this.log(`WARNING: the tutor can't read your material: DeepTutor doesn't know how much the model "${m.model}" can hold, and drops what it reads.\n  Fix it by applying deploy/deeptutor/setup.json from your continuous-intelligence checkout again, then restarting DeepTutor (README, "Run DeepTutor").`);
    }
  }

  /** Deletes the topic, its progress, and the notebooks this tool made for it. */
  async remove(topic: Topic) {
    await this.dt.api(`${T}/progress/${topic.path_id}`, { method: "DELETE", ws: this.ws });
    await this.deleteNotebooks(topic.sources.filter(ours).map((s) => s.source_id));
  }

  // ---------- internals ----------
  private async load(inputs: string[]): Promise<Material[]> {
    const out = new Map<string, Material>();
    for (const i of inputs) {
      this.log(`reading ${i}`);
      const m = await loadMaterial(this.dt, i, { ws: this.ws, signal: this.o.signal });
      this.o.signal?.throwIfAborted();
      for (const n of m.notes ?? []) this.log(`  ${n}`);
      if (m.skipped.length) this.log(`  skipped ${m.skipped.length} (build, vendor and hidden folders, binaries, over 1 MB, lockfiles, or possible credentials): ${m.skipped.slice(0, 5).join(", ")}${m.skipped.length > 5 ? ", …" : ""}`);
      out.set(m.ref, m);
    }
    return [...out.values()];
  }

  private fit(materials: Material[], used: number) {
    const parts = materials.flatMap((m) => toParts(m).map((part, index) => ({ m, part, index })));
    if (used + parts.length > MAX_PARTS) {
      const size = materials.map((m) => `  ${toParts(m).length} part(s)  ${m.ref}`).join("\n");
      throw new Error(`too much material for one topic: DeepTutor reads ${MAX_PARTS} parts of about 36,000 characters, and this needs ${used + parts.length}.\n${size}\n` +
        `Point at the chapters or folders you want, or split it into two topics.`);
    }
    return parts;
  }

  private async draft(name: string, goal: string, parts: Part[], mustCover: string[] = [], small = false): Promise<Draft> {
    this.log("designing the learning map (about a minute)");
    // The outline prompt stops at 24,000 characters in total, so with many parts each one gets a smaller share, not none.
    const share = Math.min(4000, Math.floor(OUTLINE_CHARS / Math.max(parts.length, 1)) - 300);
    const d = await this.unlessStopped(this.dt.api<Draft>(`${T}/topics/draft`, post({
      name: clipText(name, 120), goal: small ? `${clipText(goal, 1700)}\n\nKeep this very small: ONE region with 3 to ${SMALL} waypoints, only the ideas that matter most.` : clipText(goal, 2000), must_cover: mustCover,
      sources: parts.map((p) => ({ kind: "notebook", label: clipText(p.label, 200), excerpt: excerpt(p.docs, share), metadata: { documents: p.docs.map((x) => x.title).slice(0, 40) } })),
    }, this.ws)));
    if (small) {
      let room = SMALL;
      d.modules = d.modules.map((m) => { const kps = m.knowledge_points.slice(0, room); room -= kps.length; return { ...m, knowledge_points: kps }; }).filter((m) => m.knowledge_points.length);
    }
    const missing = small ? [] : d.coverage?.missing ?? [];
    if (missing.length) this.log(`  the map does not cover: ${missing.slice(0, 5).map((m) => m.document).join(", ")}${missing.length > 5 ? `, and ${missing.length - 5} more` : ""} (use --cover to insist)`);
    return d;
  }

  private unlessStopped<R>(p: Promise<R>): Promise<R> {
    const sig = this.o.signal;
    if (!sig) return p;
    return Promise.race([p, new Promise<never>((_, no) => { const stop = () => no(sig.reason); if (sig.aborted) stop(); else sig.addEventListener("abort", stop, { once: true }); })]);
  }

  /** Stores parts as notebooks, then runs `use`, which links them to a topic. */
  private async withNotebooks<R>(parts: Array<{ m: Material; part: Part; index: number; id?: string }>, use: (sources: object[]) => Promise<R>, replaced: string[] = []): Promise<R> {
    const made: string[] = [];
    try {
      const sources: object[] = [];
      for (const { m, part, index, id } of parts) {
        this.o.signal?.throwIfAborted();
        const nb = (await this.dt.api<{ notebook: { id: string } }>("/api/notebooks", post({ name: part.label, description: `Learning material from ${m.ref}. Managed by ${OWNER}: keep your own notes in another notebook.` }, this.ws))).notebook.id;
        made.push(nb);
        for (const d of part.docs) {
          // A summary is always sent: DeepTutor calls the model to write one when it is empty.
          await this.dt.api("/api/notebooks/actions/add-record", post({ notebook_ids: [nb], record_type: "reading", title: d.title, summary: clipText(d.text, 200), user_query: m.ref, output: d.text, metadata: { owner: OWNER } }, this.ws));
        }
        sources.push({ id: id ?? "", kind: "notebook", source_id: nb, label: part.label, excerpt: part.excerpt, metadata: { owner: OWNER, ref: m.ref, sha: m.sha, part: index, chars: chars(m) } });
      }
      this.o.signal?.throwIfAborted();
      return await use(sources);
    } finally {
      // Whether or not it worked (a lost response can hide a success), whatever no topic points at is what's left over.
      await this.deleteNotebooks([...made, ...replaced]);
    }
  }

  /** Deletes notebooks this tool made, except any a topic still uses or the learner has saved something in. */
  private async deleteNotebooks(ids: string[]) {
    if (!ids.length) return;
    let used: Set<string>;
    try { used = new Set((await this.list()).flatMap((t) => t.sources.map((s) => s.source_id))); }
    catch (e) { return this.log(`left ${ids.length} notebook(s) in place, because their use could not be checked: ${(e as Error).message}`); }
    for (const id of ids.filter((x) => !used.has(x))) {
      try {
        const nb = await this.dt.api<{ name: string; records: Array<{ metadata?: { owner?: string } }> }>(`/api/notebooks/${id}`, { ws: this.ws });
        if (nb.records.some((r) => r.metadata?.owner !== OWNER)) { this.log(`kept the notebook "${nb.name}" (${id}), because you saved your own notes in it`); continue; }
        await this.dt.api(`/api/notebooks/${id}`, { method: "DELETE", ws: this.ws });
      } catch (e) { if (!/→ 404/.test((e as Error).message)) this.log(`could not delete notebook ${id}: ${(e as Error).message}`); }
    }
  }

  private async apply(topic: Topic, materials: Material[], o: { outline?: boolean; mustCover?: string[] }) {
    const current = (ref: string) => topic.sources.filter((s) => ours(s) && refOf(s) === ref);
    const stored = new Set((await this.dt.api<{ notebooks: Array<{ id: string }> }>("/api/notebooks", { ws: this.ws })).notebooks.map((n) => n.id));
    // Unchanged means the same text, with every part still there.
    const changed = materials.filter((m) => { const c = current(m.ref); return c.length !== toParts(m).length || c.some((s) => s.metadata.sha !== m.sha || !stored.has(s.source_id)); });
    const fresh = changed.filter((m) => !current(m.ref).length);
    const counts = { added: fresh.length, refreshed: changed.length - fresh.length, unchanged: materials.length - changed.length };
    if (!changed.length) return { topic, ...counts };

    const replaced = changed.flatMap((m) => current(m.ref));
    // DeepTutor reports a knowledge base that is briefly offline as unavailable; saving that back would make it permanent.
    const kept = topic.sources.filter((s) => s.kind !== "goal" && !replaced.includes(s)).map((s) => (s.kind === "knowledge_base" || s.kind === "file" ? { ...s, available: true } : s));
    const parts = this.fit(changed, kept.length).map((p) => ({ ...p, id: current(p.m.ref).find((s) => s.metadata.part === p.index)?.id }));
    // Draft before writing anything, so a model failure leaves the topic exactly as it was.
    const extra = o.outline === false || !fresh.length ? undefined : await this.extension(topic, parts.filter((p) => fresh.includes(p.m)).map((p) => p.part), o.mustCover);

    let updated = await this.withNotebooks(parts, (sources) => this.dt.api<Topic>(`${T}/topics/${topic.path_id}/sources`,
      put({ expected_revision: topic.path_revision, sources: [...kept, ...sources] }, this.ws)), replaced.map((s) => s.source_id));
    if (extra?.length) updated = await this.extendMap(updated, extra);
    return { topic: updated, ...counts };
  }

  private async modules(id: string): Promise<Module[]> {
    return (await this.dt.api<{ modules: Module[] }>(`${T}/progress/${id}`, { ws: this.ws })).modules ?? [];
  }

  private async extension(topic: Topic, parts: Part[], mustCover?: string[]): Promise<Module[]> {
    const have = topic.map.modules.flatMap((m) => m.knowledge_points.map((k) => k.name));
    const goal = `${topic.metadata.goal.slice(0, 800)}\n\nThis extends an existing route with new material. Only add regions and waypoints the new material needs. ` +
      `Do not repeat these existing waypoints: ${have.join("; ")}`;
    return (await this.draft(topic.name, goal, parts, mustCover)).modules;
  }

  /** Appends regions after the existing ones, which are sent back as they are (ids included) so their progress is kept. */
  private async extendMap(topic: Topic, extra: Module[]): Promise<Topic> {
    for (let attempt = 1; ; attempt++) {
      const now = await this.modules(topic.path_id);
      if (now.some((m) => (m.pass_threshold ?? 0.7) !== 0.7 || m.knowledge_points.some((k) => k.required_visual_tasks?.length))) {
        this.log("  the material was added, but not the map: this topic has custom pass marks or visual tasks, which DeepTutor would reset. Extend the map in DeepTutor instead.");
        return topic;
      }
      const seen = new Set(now.flatMap((m) => m.knowledge_points.map((k) => norm(k.name))));
      const added = extra.map(cleanModule).map((m) => ({ ...m, knowledge_points: m.knowledge_points.filter((k) => !seen.has(norm(k.name))) })).filter((m) => m.knowledge_points.length);
      const room = Math.max(MAX_MODULES - now.length, 0);
      if (added.length > room) this.log(`  the map is full (${MAX_MODULES} regions), so ${added.length - room} new region(s) were left out`);
      const take = added.slice(0, room);
      if (!take.length) return topic;
      const sourceIds = new Set(topic.sources.map((s) => s.id)); // a source that shrank has fewer parts to point at
      try {
        return await this.dt.api<Topic>(`${T}/topics/${topic.path_id}/map`, put({ expected_revision: topic.path_revision, modules: [
          ...now.map((m) => ({ id: m.id, name: m.name, objective: m.objective, pass_threshold: m.pass_threshold,
            knowledge_points: m.knowledge_points.map((k) => ({ id: k.id, name: k.name, type: k.type, prerequisite_ids: k.prerequisite_ids ?? [], topic_source_ids: (k.topic_source_ids ?? []).filter((id) => sourceIds.has(id)) })) })),
          ...take] }, this.ws));
      } catch (e) {
        // Studying the topic at the same time moves its revision on: take the new state and try again.
        if (!/→ 409/.test((e as Error).message) || attempt >= 3) throw new Error(`the material was added, but the map could not be extended: ${(e as Error).message}\nOpen the topic and ask the tutor to add the new material to the map.`);
        topic = await this.dt.api<Topic>(`${T}/topics/${topic.path_id}`, { ws: this.ws });
      }
    }
  }
}

const chars = (m: Material) => m.docs.reduce((n, d) => n + d.text.length, 0);

/** Draft ids ("draft_m0") mean nothing once saved: let DeepTutor assign real ones. */
const cleanModule = (m: Module): Module => ({ name: m.name, objective: m.objective, knowledge_points: m.knowledge_points.map((k) => ({ name: k.name, type: k.type })) });

export function formatTopics(topics: Topic[], link: (t: Topic) => string, reviews = new Map<string, number | undefined>()): string {
  if (!topics.length) return `Nothing yet. Start with: ${LEARN} "what you want to learn"`;
  return topics.map((t) => {
    const c = t.map.counts;
    const next = t.map.due_reviews ? `${t.map.due_reviews} review(s) due` : c.total && c.mastered === c.total ? "all mastered" : t.next.knowledge_point_name ? `next: ${t.next.knowledge_point_name}` : "no map yet: open it to plan with the tutor";
    const at = reviews.get(t.path_id), later = !t.map.due_reviews && at ? ` · next review ${new Date(at).toLocaleString("en", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "";
    return `${t.name}\n  ${c.mastered}/${c.total} mastered, ${t.sources.filter((s) => s.kind !== "goal").length} source(s) · ${next}${later}\n  ${t.path_id}\n  ${link(t)}`;
  }).join("\n\n");
}

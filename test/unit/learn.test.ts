import { createServer, type Server } from "node:http";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { git } from "../../src/core/git.js";
import { Learn } from "../../src/learn/learn.js";
import { excerpt, isSecretFile, loadMaterial, MAX_PARTS, PART_CHARS, splitText, toParts } from "../../src/learn/materials.js";
import { DeepTutor } from "../../src/tutor/deeptutor.js";

/** A stand-in for DeepTutor 1.7.6 that enforces the limits its real request models enforce. */
class FakeDeepTutor {
  notebooks = new Map<string, any>(); topics = new Map<string, any>(); drafts: any[] = [];
  failWith = 500; loseResponse: ((method: string, path: string) => boolean) | undefined; writes: Array<{ method: string; path: string; b: any }> = [];
  /** The Reading library: url or file → its text; an item's status. */
  pages = new Map<string, string[]>(); library = new Map<string, { units: string[]; status: string }>(); collections = new Set<string>();
  fail: ((method: string, path: string) => boolean) | undefined;
  private n = 0; server!: Server; url = "";
  async start() {
    this.server = createServer(async (req, res) => {
      let raw = ""; for await (const c of req) raw += c;
      const path = req.url!, method = req.method!;
      const send = (code: number, b: unknown) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(b)); };
      if (this.fail?.(method, path)) return send(this.failWith, { detail: "boom" });
      const b = /multipart/.test(req.headers["content-type"] ?? "") ? {} : raw ? JSON.parse(raw) : {};
      if (method !== "GET") this.writes.push({ method, path, b });
      try { const out = this.handle(method, path, b); if (this.loseResponse?.(method, path)) return res.destroy(); send(200, out); }
      catch (e) { const m = (e as Error).message; send(m === "conflict" ? 409 : m === "missing" ? 404 : 422, { detail: m }); }
    });
    await new Promise<void>((r) => this.server.listen(0, "127.0.0.1", r));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }
  view(t: any) {
    const kps = t.modules.flatMap((m: any) => m.knowledge_points);
    return { path_id: t.id, name: t.name, path_revision: t.rev, metadata: { goal: t.goal }, sources: t.sources, next: { action: "probe", knowledge_point_name: kps[0]?.name },
      map: { counts: { mastered: 0, learning: 0, new: kps.length, total: kps.length }, due_reviews: 0, modules: t.modules } };
  }
  private checkSources(s: any[]) {
    if (s.length > 16) throw new Error("too many sources");
    for (const x of s) if (x.excerpt.length > 8000 || !x.label || x.label.length > 200) throw new Error("bad source");
    return s.map((x) => ({ ...x, id: x.id || `source_${++this.n}` }));
  }
  private save(mods: any[], id: string, known: Set<string>, sources: any[] = []) {
    for (const k of mods.flatMap((m) => m.knowledge_points)) for (const r of k.topic_source_ids ?? []) if (!sources.some((x) => x.id === r)) throw new Error("unknown topic source ref");
    if (mods.length > 20) throw new Error("too many regions");
    return mods.map((m) => { const mid = known.has(m.id) ? m.id : `${id}_m${++this.n}`;
      return { ...m, id: mid, knowledge_points: m.knowledge_points.map((k: any) => ({ ...k, id: known.has(k.id) ? k.id : `${mid}_kp${++this.n}` })) }; });
  }
  handle(method: string, path: string, b: any): any {
    let m;
    if (path === "/api/mastery-paths/topics" && method === "GET") return { topics: [...this.topics.values()].map((t) => this.view(t)) };
    if (path === "/api/mastery-paths/topics/draft") {
      this.checkSources(b.sources); if (!b.name || b.name.length > 120 || b.goal.length > 2000) throw new Error("bad draft"); this.drafts.push(b);
      return { description: "d", modules: [{ id: "draft_m0", name: `Region ${this.drafts.length}`, objective: "o", knowledge_points: [{ id: "x", name: "Shared idea", type: "concept" }, { id: "y", name: `Idea ${this.drafts.length}`, type: "procedure" }] }] };
    }
    if ((m = /^\/api\/mastery-paths\/topics\/(\w+)$/.exec(path))) return this.view(this.topics.get(m[1]));
    if (path === "/api/mastery-paths/topics") {
      if (b.name.length > 120) throw new Error("name too long");
      const id = `topic_${++this.n}`; const t = { id, name: b.name || b.goal.slice(0, 32), goal: b.goal, rev: 1, sources: this.checkSources(b.sources), modules: this.save(b.modules, id, new Set()) };
      this.topics.set(id, t); return this.view(t);
    }
    if ((m = /^\/api\/mastery-paths\/topics\/(\w+)\/(sources|map)$/.exec(path))) {
      const t = this.topics.get(m[1]); if (b.expected_revision !== t.rev) throw new Error("conflict");
      if (m[2] === "sources") t.sources = this.checkSources(b.sources);
      else { t.modules = this.save(b.modules, t.id, new Set(t.modules.flatMap((x: any) => [x.id, ...x.knowledge_points.map((k: any) => k.id)])), t.sources); t.rev++; }
      return this.view(t);
    }
    if ((m = /^\/api\/mastery-paths\/progress\/(\w+)$/.exec(path))) { if (method === "DELETE") this.topics.delete(m[1]); return { modules: this.topics.get(m[1])?.modules }; }
    if (path === "/api/notebooks" && method === "GET") return { notebooks: [...this.notebooks.keys()].map((id) => ({ id })) };
    if (path === "/api/notebooks") { if (/[\uD800-\uDBFF]$/.test(b.name)) throw new Error("surrogates not allowed"); const id = `nb${++this.n}`; this.notebooks.set(id, { records: [] }); return { notebook: { id } }; }
    if (path === "/api/notebooks/actions/add-record") { if (!b.summary) throw new Error("would call the model for a summary"); if (/[\uD800-\uDBFF]$/.test(b.summary)) throw new Error("surrogates not allowed"); this.notebooks.get(b.notebook_ids[0]).records.push(b); return {}; }
    if ((m = /^\/api\/notebooks\/(\w+)$/.exec(path))) {
      if (!this.notebooks.has(m[1])) throw new Error("missing");
      if (method === "DELETE") { this.notebooks.delete(m[1]); return {}; }
      return { name: m[1], records: this.notebooks.get(m[1]).records };
    }
    const R = "/api/reading";
    if (path === `${R}/library/duplicate-check`) return { matches: b.urls.filter((u: string) => this.library.has(u)).map((u: string) => ({ material: { material_id: encodeURIComponent(u), status: this.library.get(u)!.status } })) };
    if (path === `${R}/library/import-urls`) {
      const u = b.urls[0], c = `rw${++this.n}`; this.collections.add(c);
      this.library.set(u, { units: this.pages.get(u) ?? [], status: this.pages.has(u) ? "ready" : "failed" });
      return { materials: [{ material_id: encodeURIComponent(u) }], workspace: { workspace_id: c } };
    }
    if (path === `${R}/materials`) { if (method === "GET") return [...this.library].filter(([, v]) => v.status === "ready").map(([u]) => ({ material_id: encodeURIComponent(u) })); this.library.set("file", { units: ["PDF text"], status: "ready" }); return { material_id: "file" }; }
    if ((m = /^\/api\/reading\/workspaces\/(\w+)$/.exec(path))) { this.collections.delete(m[1]); return {}; }
    if ((m = /^\/api\/reading\/materials\/([^/]+)(?:\/units\/(\d+))?$/.exec(path))) {
      const u = decodeURIComponent(m[1]), it = this.library.get(u)!;
      if (method === "DELETE") { this.library.delete(u); return {}; }
      return m[2] ? { text: it.units[Number(m[2]) - 1] } : { material_id: m[1], title: "Page", unit_count: it.units.length };
    }
    throw new Error(`unexpected ${method} ${path}`);
  }
  text() { return [...this.notebooks.values()].flatMap((n) => n.records.map((r: any) => r.output)).join("\n"); }
}

let fake: FakeDeepTutor, learn: Learn, dir: string, dt: DeepTutor;
beforeEach(async () => {
  fake = new FakeDeepTutor(); await fake.start(); dir = mkdtempSync(join(tmpdir(), "ci-learn-"));
  dt = new DeepTutor({ apiUrl: fake.url, uiUrl: "http://ui", workspaceHostDir: "" }); learn = new Learn(dt);
});
afterEach(() => { fake.server.close(); rmSync(dir, { recursive: true, force: true }); });
const file = (name: string, text: string | Buffer) => { mkdirSync(join(dir, name, ".."), { recursive: true }); writeFileSync(join(dir, name), text); return join(dir, name); };

describe("learn", () => {
  it("creates a topic from a goal alone, with a map", async () => {
    const t = await learn.create("Sourdough baking");
    expect(t.map.counts.total).toBe(2);
    expect(fake.notebooks.size).toBe(0);
    expect(learn.link(t)).toBe(`http://ui/learning/mastery/${t.path_id}`);
  });

  it("refuses a duplicate goal instead of making a second topic", async () => {
    await learn.create("Sourdough baking");
    await expect(learn.create("sourdough  Baking!")).rejects.toThrow(/already have this topic/);
    expect(fake.topics.size).toBe(1);
  });

  it("adding material keeps existing objective ids, extends the map and drops repeated objectives", async () => {
    const t = await learn.create("Knots", { from: [file("a.md", "bowline")] });
    const before = fake.topics.get(t.path_id).modules.flatMap((m: any) => m.knowledge_points.map((k: any) => k.id));
    const r = await learn.add(t, [file("b.md", "clove hitch")]);
    const after = fake.topics.get(t.path_id).modules.flatMap((m: any) => m.knowledge_points);
    expect(after.map((k: any) => k.id).slice(0, before.length)).toEqual(before);
    expect(after.filter((k: any) => k.name === "Shared idea")).toHaveLength(1);
    expect(r).toMatchObject({ added: 1, refreshed: 0, unchanged: 0 });
    expect(r.topic.sources).toHaveLength(2);
  });

  it("sync replaces changed text in place: same source id, no stale notebook, no model call", async () => {
    const f = file("a.md", "old text");
    const t = await learn.create("Knots", { from: [f] });
    expect((await learn.sync(t)).unchanged).toBe(1);
    writeFileSync(f, "new text");
    const r = await learn.sync(t);
    expect(r.refreshed).toBe(1);
    expect(r.topic.sources[0].id).toBe(t.sources[0].id);
    expect(fake.text()).toBe("new text");
    expect(fake.notebooks.size).toBe(1);
    expect(fake.drafts).toHaveLength(1);
  });

  it("sync keeps the stored copy when a file has gone", async () => {
    const f = file("a.md", "precious");
    const t = await learn.create("Knots", { from: [f] });
    rmSync(f);
    expect((await learn.sync(t)).missing).toHaveLength(1);
    expect(fake.text()).toBe("precious");
  });

  it("a failed update leaves the topic and its notebooks as they were", async () => {
    const f = file("a.md", "v1");
    const t = await learn.create("Knots", { from: [f] });
    writeFileSync(f, "v2");
    fake.fail = (m, p) => m === "PUT" && p.endsWith("/sources");
    await expect(learn.sync(t)).rejects.toThrow(/500/);
    expect(fake.text()).toBe("v1");
    expect([...fake.notebooks.keys()]).toEqual([t.sources[0].source_id]);
  });

  it("remove deletes only the notebooks it made", async () => {
    const t = await learn.create("Knots", { from: [file("a.md", "x")] });
    fake.notebooks.set("mine", { records: [] });
    fake.topics.get(t.path_id).sources.push({ id: "s", kind: "notebook", source_id: "mine", label: "My notes", excerpt: "", metadata: {} });
    await learn.remove(await learn.find("knots"));
    expect([...fake.notebooks.keys()]).toEqual(["mine"]);
    expect(fake.topics.size).toBe(0);
  });

  it("sends every existing field and every other source back when it adds material", async () => {
    const t = await learn.create("Knots", { from: [file("a.md", "bowline")] });
    const raw = fake.topics.get(t.path_id);
    raw.sources.push({ id: "mine", kind: "chat", source_id: "chat1", label: "My chat", excerpt: "e", available: true, metadata: { x: 1 } });
    raw.modules = [
      { id: "m1", name: "One", objective: "why one", pass_threshold: 0.7, knowledge_points: [{ id: "k1", name: "Bowline", type: "procedure", prerequisite_ids: [], topic_source_ids: [raw.sources[0].id, "gone"] }] },
      { id: "m2", name: "Two", objective: "why two", pass_threshold: 0.7, knowledge_points: [{ id: "k2", name: "Hitch", type: "memory", prerequisite_ids: ["k1"], topic_source_ids: [] }] }];
    await learn.add(await learn.find("Knots"), [file("b.md", "clove hitch")]);
    const sources = fake.writes.find((w) => w.path.endsWith("/sources"))!.b, map = fake.writes.find((w) => w.path.endsWith("/map"))!.b;
    expect(sources.sources[1]).toEqual(raw.sources.find((x: any) => x.id === "mine"));
    expect(map.modules.slice(0, 2)).toEqual([
      { ...raw.modules[0], knowledge_points: [{ id: "k1", name: "Bowline", type: "procedure", prerequisite_ids: [], topic_source_ids: [raw.sources[0].id] }] }, // "gone" no longer exists
      { id: "m2", name: "Two", objective: "why two", pass_threshold: 0.7, knowledge_points: [{ id: "k2", name: "Hitch", type: "memory", prerequisite_ids: ["k1"], topic_source_ids: [] }] }]);
    expect(map.modules.length).toBeGreaterThan(2);
  });

  it("leaves the map alone when DeepTutor would reset its custom settings", async () => {
    const t = await learn.create("Knots");
    fake.topics.get(t.path_id).modules[0].pass_threshold = 0.9;
    await learn.add(t, [file("b.md", "clove hitch")]);
    expect(fake.writes.some((w) => w.path.endsWith("/map"))).toBe(false);
  });

  it("extends the map even if the topic changed in between (someone is studying it)", async () => {
    const t = await learn.create("Knots");
    let once = true;
    fake.fail = (m, p) => { if (m === "PUT" && p.endsWith("/map") && once) { once = false; fake.topics.get(t.path_id).rev += 5; } return false; };
    const r = await learn.add(t, [file("b.md", "clove hitch")]);
    expect(r.topic.map.counts.total).toBe(3);
  });

  it("never deletes a notebook the learner saved a note in", async () => {
    const f = file("a.md", "v1");
    const t = await learn.create("Knots", { from: [f] });
    fake.notebooks.get(t.sources[0].source_id).records.push({ output: "my own note", metadata: {} });
    writeFileSync(f, "v2");
    const r = await learn.sync(t);
    expect(r.refreshed).toBe(1);
    expect(fake.text()).toContain("my own note");
    await learn.remove(r.topic);
    expect(fake.text()).toContain("my own note");
    expect(fake.notebooks.size).toBe(1);
  });

  it("a response lost after DeepTutor saved the change never leaves the topic pointing at nothing", async () => {
    const f = file("a.md", "v1");
    const t = await learn.create("Knots", { from: [f] });
    writeFileSync(f, "v2");
    fake.loseResponse = (m, p) => m === "PUT" && p.endsWith("/sources");
    await expect(learn.sync(t)).rejects.toThrow();
    fake.loseResponse = undefined;
    const now = await learn.find("Knots");
    expect([...fake.notebooks.keys()]).toEqual([now.sources[0].source_id]);
    expect(fake.text()).toBe("v2");
  });

  it("puts back a notebook that was deleted in DeepTutor", async () => {
    const t = await learn.create("Knots", { from: [file("a.md", "text")] });
    fake.notebooks.clear();
    expect((await learn.sync(t)).refreshed).toBe(1);
    expect(fake.text()).toBe("text");
  });

  it("a DeepTutor failure while syncing a folder keeps the stored copy", async () => {
    file("notes/a.md", "note"); file("notes/b.pdf", "%PDF");
    const t = await learn.create("Knots", { from: [join(dir, "notes")] });
    expect(fake.text()).toContain("PDF text");
    fake.failWith = 503; fake.fail = (m, p) => m === "POST" && p === "/api/reading/materials";
    const r = await learn.sync(t);
    expect(r).toMatchObject({ refreshed: 0, missing: [expect.stringContaining("notes")] });
    expect(fake.text()).toContain("PDF text");
  });

  it("stopping part-way removes what it had written", async () => {
    const stop = new AbortController();
    const l = new Learn(dt, { signal: stop.signal });
    fake.fail = (m, p) => { if (p.endsWith("/add-record")) stop.abort(new Error("stopped")); return false; };
    await expect(l.create("Knots", { from: [file("a.md", "x"), file("b.md", "y")] })).rejects.toThrow("stopped");
    expect(fake.notebooks.size + fake.topics.size).toBe(0);
  });

  it("remove needs the full name, and symbols in names count", async () => {
    await learn.create("C++"); await learn.create("C#"); await learn.create("Category theory");
    expect((await learn.find("c#", true)).name).toBe("C#");
    await expect(learn.find("cat", true)).rejects.toThrow(/named exactly/);
    expect((await learn.find("cat")).name).toBe("Category theory");
    await expect(learn.find("go")).rejects.toThrow(/no topic/);
  });

  it("find rejects an ambiguous name", async () => {
    await learn.create("Rust ownership"); await learn.create("Rust lifetimes");
    await expect(learn.find("rust")).rejects.toThrow(/matches 2 topics/);
    expect((await learn.find("lifetimes")).name).toBe("Rust lifetimes");
  });

  it("refuses more material than the tutor can read, before writing anything", async () => {
    await expect(learn.create("Big", { from: [file("big.txt", "word ".repeat(PART_CHARS * (MAX_PARTS + 1) / 5))] })).rejects.toThrow(/too much material/);
    expect(fake.notebooks.size + fake.topics.size + fake.drafts.length).toBe(0);
  });
});

describe("materials", () => {
  it("a folder skips credentials, lockfiles, binaries, ignored files and symlinks out of it", async () => {
    const outside = mkdtempSync(join(tmpdir(), "ci-outside-")); writeFileSync(join(outside, "private.txt"), "OUTSIDE");
    git(dir, ["init", "-q"]);
    file("src/a.ts", "const a = 1;"); file(".env", "KEY=1"); file("server.pem", "PEM"); file("package-lock.json", "{}");
    file("logo.png", Buffer.from([0, 1, 2])); file(".gitignore", "ignored.txt\n"); file("ignored.txt", "IGNORED");
    symlinkSync(join(outside, "private.txt"), join(dir, "link.txt")); symlinkSync(outside, join(dir, "linkdir"));
    const m = await loadMaterial(dt, dir);
    expect(m.docs.map((d) => d.title).sort()).toEqual([".gitignore", "src/a.ts"]);
    expect(m.skipped).toContain(".env");
    rmSync(outside, { recursive: true });
  });

  it("refuses a credentials file named directly", async () => {
    await expect(loadMaterial(dt, file(".env.local", "KEY=1"))).rejects.toThrow(/credentials/);
    expect(isSecretFile(".env.example")).toBe(false);
  });

  it("sends a linked PDF to the document importer, never the web importer", async () => {
    const calls: string[] = [];
    const site = createServer((q, r) => {
      let raw = ""; q.on("data", (c) => raw += c); q.on("end", () => {
        calls.push(`${q.method} ${q.url}`);
        const json = (b: unknown) => { r.setHeader("content-type", "application/json"); r.end(JSON.stringify(b)); };
        if (q.url === "/pdf/1602") { r.setHeader("content-type", "application/pdf"); return r.end("%PDF"); }
        if (q.method === "POST") { expect(raw).toContain('filename="1602.pdf"'); return json({ material_id: "m1" }); }
        if (q.url!.endsWith("/units/1")) return json({ text: "Real words" });
        if (q.url!.endsWith("/m1")) return json({ material_id: "m1", title: "x", unit_count: 1 });
        return json([]);
      });
    });
    await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
    const at = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
    const m = await loadMaterial(new DeepTutor({ apiUrl: at, uiUrl: "", workspaceHostDir: "" }), `${at}/pdf/1602`);
    site.close();
    expect(m.docs[0].text).toBe("Real words");
    expect(calls).toContain("DELETE /api/reading/materials/m1");
    expect(calls.join()).not.toContain("import-urls");
  });

  describe("web pages", () => {
    const U = "http://127.0.0.1:9/page"; // nothing listens there, so only the importer is used
    it("reads a page through the importer and tidies up after itself", async () => {
      fake.pages.set(U, ["Intro", "Body"]);
      const m = await loadMaterial(dt, `${U}#section`);
      expect(m).toMatchObject({ ref: U, docs: [{ text: "Intro" }, { text: "Body" }] });
      expect(fake.library.size + fake.collections.size).toBe(0);
    });
    it("uses, says so, and keeps a page already in the library", async () => {
      fake.library.set(U, { units: ["Mine"], status: "ready" });
      const m = await loadMaterial(dt, U);
      expect(m.docs[0].text).toBe("Mine");
      expect(m.notes![0]).toMatch(/not a fresh download/);
      expect(fake.library.has(U)).toBe(true);
    });
    it("keeps the learner's own failed item, and reports the failure", async () => {
      fake.library.set(U, { units: [], status: "failed" });
      await expect(loadMaterial(dt, U)).rejects.toThrow(/could not read/);
      expect(fake.library.has(U)).toBe(true);
      expect(fake.collections.size).toBe(0);
    });
    it("refuses cut-off pages, missing transcripts and links with passwords", async () => {
      fake.pages.set(U, ["Long…", "end …[truncated]"]);
      await expect(loadMaterial(dt, U)).rejects.toThrow(/too long/);
      fake.pages.set(U, ["[Transcript unavailable for this video.]"]);
      await expect(loadMaterial(dt, U)).rejects.toThrow(/no transcript/);
      await expect(loadMaterial(dt, "https://me:pw@x.test/")).rejects.toThrow(/password/);
    });
    it("sync keeps the old copy when a page collapses to almost nothing", async () => {
      fake.pages.set(U, ["A long article. ".repeat(50)]);
      const t = await learn.create("Knots", { from: [U] });
      fake.pages.set(U, ["Sign in to continue"]);
      expect((await learn.sync(t)).missing).toEqual([U]);
      expect(fake.text()).toContain("A long article");
    });
  });

  it("recognises credential files by family, without blocking ordinary ones", () => {
    for (const f of [".envrc", "prod.env", ".git-credentials", ".pypirc", ".htpasswd", ".vault-token", "id_rsa.bak", "id_ed25519_work", "service-account.json", "terraform.tfstate",
      "terraform.tfstate.backup", "prod.tfvars", "kubeconfig", "credentials.yml", "aws_credentials", "secrets.env", "secret", "passwords.txt", "putty.ppk", "config/secrets/prod.json", "a/.env"]) expect(isSecretFile(f), f).toBe(true);
    for (const f of ["env.ts", "secret-sharing.md", "src/secrets/vault.ts", "tokenizer.py", "keyboard.md", "password-hashing.md", "environment.yml", ".env.template", "id_card.md"]) expect(isSecretFile(f), f).toBe(false);
  });

  it("the outline sees every part of a long document", async () => {
    await learn.create("Long", { from: [file("long.md", Array.from({ length: 3000 }, (_, i) => `## Section ${i}\n\n${"words ".repeat(25)}`).join("\n\n"))] });
    const sent = fake.writes.find((w) => w.path.endsWith("/draft"))!.b.sources;
    expect(sent.length).toBeGreaterThan(10);
    expect(sent.every((x: any) => x.excerpt.length > 500)).toBe(true);
    expect(sent.reduce((n: number, x: any) => n + x.excerpt.length + x.label.length + 50, 0)).toBeLessThan(24_000);
  });

  it("after a sync, names the objectives written from the old text", async () => {
    const log: string[] = [], l = new Learn(dt, { log: (m) => log.push(m) });
    const f = file("a.md", "every 47 seconds");
    const t = await l.create("Knots", { from: [f] });
    const points = fake.topics.get(t.path_id).modules.flatMap((m: any) => m.knowledge_points);
    writeFileSync(f, "every 61 seconds");
    await l.sync(await l.find("Knots"));
    expect(log.join("\n")).toContain(points[0].name); // generated maps carry no source links
    points[0].topic_source_ids = [fake.topics.get(t.path_id).sources[0].id];
    writeFileSync(f, "every 80 seconds"); log.length = 0;
    await l.sync(await l.find("Knots"));
    expect(log.join("\n")).toContain("1 objective(s)");
    log.length = 0; await l.sync(await l.find("Knots"));
    expect(log.join("\n")).not.toContain("old version");
  });

  it("names the folders it skipped", async () => {
    file("a.md", "x"); file("build/ch1.md", "y"); file(".obsidian/z.md", "z");
    expect((await loadMaterial(dt, dir)).skipped).toEqual(expect.arrayContaining(["build/", ".obsidian/"]));
  });

  it("an emoji on a length limit is not cut in half", async () => {
    await learn.create("Emoji", { from: [file("e.md", `${"a".repeat(199)}😀 more`)] });
    expect(fake.notebooks.size).toBe(1);
  });

  it("refuses undecoded binary", async () => {
    await expect(loadMaterial(dt, file("x.txt", "\uFFFD\uFFFDab".repeat(50)))).rejects.toThrow(/readable text/);
  });

  it("splitting loses nothing and every part fits one read", () => {
    const text = Array.from({ length: 4000 }, (_, i) => `Paragraph ${i} 😀 with some words.`).join("\n\n");
    expect(splitText(text, 1000).join("")).toBe(text);
    expect(splitText("😀".repeat(999), 101).join("")).toBe("😀".repeat(999));
    const parts = toParts({ ref: "r", label: "l", docs: [{ title: "T", text }], sha: "", skipped: [] });
    expect(parts.flatMap((p) => p.docs.map((d) => d.text)).join("")).toBe(text);
    for (const p of parts) expect(p.docs.map((d) => `## ${d.title}\n${d.text}`).join("\n\n").length).toBeLessThanOrEqual(PART_CHARS);
  });

  it("the outline excerpt shows the end of a long document, not just its start", () => {
    const e = excerpt([{ title: "Book", text: `# One\n${"a ".repeat(9000)}\n# Final chapter\nend` }]);
    expect(e.length).toBeLessThanOrEqual(4000);
    expect(e).toContain("Final chapter");
  });
});

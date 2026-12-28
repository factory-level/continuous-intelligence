/**
 * Turns what the learner points at (a file, a folder, a repo, a web page, a YouTube link) into plain text that
 * DeepTutor's tutor can read. Text files are read here. Everything else goes through DeepTutor's own Reading
 * importer (PDF, Word, EPUB, web pages, YouTube transcripts), so this needs no parsers of its own.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { tryGit } from "../core/git.js";
import type { DeepTutor } from "../tutor/deeptutor.js";

export interface Doc { title: string; text: string }
export interface Material { /** Absolute path or URL: how `sync` finds it again. */ ref: string; label: string; docs: Doc[]; sha: string; skipped: string[]; notes?: string[] }
export interface LoadOptions { ws?: string; signal?: AbortSignal }
export interface Part { label: string; docs: Doc[]; excerpt: string }

/** DeepTutor's tutor reads at most 600,000 characters per topic (learning/topic_materials.py) from at most 16 sources. */
export const PART_CHARS = 36_000;
export const MAX_PARTS = 16;
/** DeepTutor's outline generator keeps 4,000 characters per source. */
const EXCERPT_CHARS = 4_000;
const MAX_FILE_BYTES = 1_000_000;
const MAX_DOWNLOAD_BYTES = 50_000_000;
const RICH_TYPES: Record<string, string> = {
  "application/pdf": ".pdf", "application/epub+zip": ".epub",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
};
const IMPORT_TIMEOUT_MS = 5 * 60_000;

const RICH = new Set([".pdf", ".docx", ".pptx", ".xlsx", ".epub"]);
const MEDIA = new Set([".mp3", ".mp4", ".m4a", ".m4v", ".mkv", ".mov", ".ogg", ".wav", ".webm", ".flac", ".aac"]);
const SKIP_DIRS = new Set(["node_modules", "dist", "build", "target", "vendor", "__pycache__", "venv"]);
const LOCKFILE = /^(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|cargo\.lock|poetry\.lock|uv\.lock|go\.sum|composer\.lock|gemfile\.lock)$/i;
/** Never sent to the tutor: files that usually hold credentials. A name filter can't catch everything, so it errs wide. */
const SECRET = new RegExp([
  String.raw`^\.env`, String.raw`\.env$`, String.raw`^\.(npmrc|netrc|pgpass|pypirc|htpasswd|git-credentials|vault-token|dockercfg)$`,
  String.raw`^id_(rsa|dsa|ecdsa|ed25519)`, String.raw`credentials?(\.|$)`, String.raw`^(secrets?|passwords?|passwd|kubeconfig|tokens?)(\.(json|ya?ml|toml|txt|env|ini|conf|cfg|properties|enc))?$`,
  String.raw`service[-_]?account.*\.json$`, String.raw`\.(pem|key|p12|pfx|keystore|jks|ppk|kdbx|tfvars|tfstate|kubeconfig)(\.\w+)?$`,
].join("|"), "i");
export const isSecretFile = (path: string) => {
  const parts = path.split("/"), b = parts.pop()!;
  if (/\.(example|sample|template|dist)$/i.test(b)) return false;
  return SECRET.test(b) || (parts.some((d) => /^\.?secrets?$/i.test(d)) && /\.(json|ya?ml|toml|txt|env|ini|conf|cfg|properties)$/i.test(b));
};
/** A file that can't be used, for a reason that won't change by trying again. */
class Unsupported extends Error {}
/** The first n characters, never half of an emoji (DeepTutor rejects those). */
export const clipText = (s: string, n: number) => s.slice(0, n).replace(/[\uD800-\uDBFF]$/, "");

export const isUrl = (s: string) => /^https?:\/\//i.test(s);
const sha = (docs: Doc[]) => createHash("sha256").update(JSON.stringify(docs)).digest("hex");
const material = (ref: string, label: string, docs: Doc[], skipped: string[] = []): Material => {
  const kept = docs.map((d) => ({ title: d.title, text: d.text.trim() })).filter((d) => d.text);
  // Undecoded binary would be taught as if it were the material, so refuse it.
  const all = kept.map((d) => d.text).join("");
  if ((all.match(/\uFFFD|[\u0000-\u0008\u000E-\u001F]/g)?.length ?? 0) > all.length / 100) throw new Error(`${ref} did not come through as readable text`);
  if (!kept.length) throw new Error(`${ref} has no readable text${skipped.length ? ` (skipped ${skipped.length} file(s), e.g. ${skipped[0]})` : ""}`);
  return { ref, label: clipText(label, 180), docs: kept, sha: sha(kept), skipped };
};

/** Reads UTF-8 text; undefined when the file is binary. */
function readText(path: string): string | undefined {
  const buf = readFileSync(path);
  if (buf.includes(0)) return undefined;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return undefined; }
}

/** Files of a folder. In a git repo: tracked and untracked, but not ignored ones. Symlinks are not followed. */
function walk(dir: string, skipped: Set<string>, notes: string[]): string[] {
  const skipDir = (name: string) => SKIP_DIRS.has(name) || name.startsWith(".");
  if (tryGit(dir, ["rev-parse", "--is-inside-work-tree"]).ok) {
    const ls = tryGit(dir, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
    // Never fall back to a plain walk here: it would send files git is told to ignore.
    if (!ls.ok) throw new Error(`git could not list the files in ${dir}: ${ls.err}`);
    if (ls.out) return [...new Set(ls.out.split("\0"))].filter((f) => {
      const dirs = f.split("/").slice(0, -1), i = dirs.findIndex(skipDir);
      if (i >= 0) skipped.add(`${dirs.slice(0, i + 1).join("/")}/`);
      return f && i < 0;
    }).sort();
    if (tryGit(dir, ["check-ignore", "-q", "."]).ok) notes.push("git ignores this folder, but you named it, so it was read");
  }
  const out: string[] = [];
  const visit = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const rel = relative(dir, join(d, e.name));
      if (e.isDirectory()) { if (skipDir(e.name)) skipped.add(`${rel}/`); else visit(join(d, e.name)); }
      else if (e.isFile()) out.push(rel);
      else skipped.add(rel);
    }
  };
  visit(dir);
  return out.sort();
}

export async function loadMaterial(dt: DeepTutor, input: string, o: LoadOptions = {}): Promise<Material> {
  if (isUrl(input)) return loadUrl(dt, input, o);
  if (!existsSync(input)) throw new Error(`no such file or folder: ${input} (web pages need http:// or https://)`);
  const path = realpathSync(input);
  if (statSync(path).isDirectory()) return loadDir(dt, path, o);
  if (isSecretFile(path) || isSecretFile(input)) throw new Error(`${input} looks like a credentials file, so it was not sent to DeepTutor`);
  return material(path, basename(path), await fileDocs(dt, path, basename(path), o));
}

async function fileDocs(dt: DeepTutor, path: string, title: string, o: LoadOptions): Promise<Doc[]> {
  const ext = extname(path).toLowerCase();
  if (RICH.has(ext)) return importFile(dt, readFileSync(path), basename(path), title, o);
  if (MEDIA.has(ext)) throw new Unsupported(`${title}: audio and video files aren't supported; pass a transcript, or a YouTube link`);
  if (statSync(path).size > MAX_FILE_BYTES) throw new Unsupported(`${title} is over ${MAX_FILE_BYTES / 1e6} MB of text; pass the part you want to learn`);
  const text = readText(path);
  if (text === undefined) throw new Unsupported(`${title} is not a text file, PDF, Word, PowerPoint, Excel or EPUB document`);
  return [{ title, text }];
}

async function loadDir(dt: DeepTutor, dir: string, o: LoadOptions): Promise<Material> {
  const docs: Doc[] = [], skipped = new Set<string>(), notes: string[] = [];
  for (const rel of walk(dir, skipped, notes)) {
    o.signal?.throwIfAborted();
    const path = join(dir, rel);
    // A tracked symlink resolves elsewhere, and a deleted tracked file no longer exists.
    if (!existsSync(path) || realpathSync(path) !== path || !statSync(path).isFile() || isSecretFile(rel) || LOCKFILE.test(basename(rel))) { skipped.add(rel); continue; }
    // Only skip what can never be read. If DeepTutor is failing, stop: skipping would delete the stored copy on sync.
    try { docs.push(...await fileDocs(dt, path, rel, o)); }
    catch (e) { if (e instanceof Unsupported || /→ 4(?!08|29)\d\d:/.test((e as Error).message)) skipped.add(rel); else throw e; }
  }
  return { ...material(dir, `${basename(dir)}/`, docs, [...skipped]), notes };
}

// ---------- DeepTutor's Reading importer ----------
interface ReadingMaterial { material_id: string; title: string; unit_count: number; outline?: Array<{ locator: number; title: string }> }

async function readUnits(dt: DeepTutor, id: string, fallback: string, ws?: string): Promise<{ title: string; docs: Doc[] }> {
  const m = await dt.api<ReadingMaterial>(`/api/reading/materials/${id}`, { ws });
  const docs: Doc[] = [];
  for (let i = 1; i <= m.unit_count; i++) {
    const u = await dt.api<{ text: string }>(`/api/reading/materials/${id}/units/${i}`, { ws });
    docs.push({ title: m.outline?.find((o) => o.locator === i)?.title || `${fallback}, part ${i}`, text: u.text });
  }
  return { title: m.title || fallback, docs };
}

/** The importer is only used to extract text, so an item it had to create is removed again; items already there stay. */
async function withImport<T>(dt: DeepTutor, ws: string | undefined, fn: (created: { materials: string[]; collections: string[] }) => Promise<T>): Promise<T> {
  const known = new Set((await dt.api<ReadingMaterial[]>("/api/reading/materials", { ws })).map((m) => m.material_id));
  const created = { materials: [] as string[], collections: [] as string[] };
  try { return await fn(created); } finally {
    for (const c of created.collections) await dt.api(`/api/reading/workspaces/${c}`, { method: "DELETE", ws }).catch(() => undefined);
    for (const m of created.materials) if (!known.has(m)) await dt.api(`/api/reading/materials/${m}`, { method: "DELETE", ws }).catch(() => undefined);
  }
}

function importFile(dt: DeepTutor, bytes: Uint8Array<ArrayBuffer>, filename: string, title: string, { ws }: LoadOptions): Promise<Doc[]> {
  return withImport(dt, ws, async (created) => {
    const body = new FormData();
    body.append("file", new Blob([bytes]), filename);
    const m = await dt.api<ReadingMaterial>("/api/reading/materials", { method: "POST", body, ws });
    created.materials.push(m.material_id);
    return (await readUnits(dt, m.material_id, title, ws)).docs.map((d) => ({ ...d, title: d.title === title ? title : `${title}: ${d.title}` }));
  });
}

/** DeepTutor's web importer reads pages, not documents: a linked PDF comes back as raw bytes. So fetch those here. */
async function linkedDocument(url: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; name: string } | undefined> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch(() => undefined);
  const LOGIN = /\/(log-?in|sign-?in|sign_in|sso|oauth2?|authorize)\b/i;
  if (res && LOGIN.test(new URL(res.url).pathname) && !LOGIN.test(new URL(url).pathname)) {
    await res.body?.cancel();
    throw new Error(`${url} asks you to sign in, so its content can't be read. Save the page as a file and pass that.`);
  }
  const ext = RICH_TYPES[res?.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? ""] ?? (res && [...RICH].find((e) => new URL(res.url).pathname.toLowerCase().endsWith(e)));
  if (!res?.ok || !ext || !res.body) { await res?.body?.cancel(); return undefined; }
  if (res.headers.get("content-type")?.startsWith("text/html")) { await res.body.cancel(); return undefined; } // a viewer page
  const chunks: Uint8Array[] = []; let size = 0;
  for await (const c of res.body) { size += c.length; if (size > MAX_DOWNLOAD_BYTES) throw new Error(`${url} is over ${MAX_DOWNLOAD_BYTES / 1e6} MB`); chunks.push(c); }
  let base = basename(new URL(res.url).pathname) || "document";
  try { base = decodeURIComponent(base); } catch { /* a bare % in the path */ }
  return { bytes: new Uint8Array(Buffer.concat(chunks)), name: base.toLowerCase().endsWith(ext) ? base : `${base}${ext}` };
}

/** DeepTutor's own markers for "there was more" and "there was nothing" (tools/web_fetch.py, reading/ingestion.py). */
const TRUNCATED = "…[truncated]", NO_TRANSCRIPT = "[Transcript unavailable for this video.]";

async function loadUrl(dt: DeepTutor, input: string, o: LoadOptions): Promise<Material> {
  const u = new URL(input);
  if (u.username || u.password) throw new Error("that link contains a password, which would be stored with your material. Save the page as a file and pass that.");
  if (!/^#[!/]/.test(u.hash)) u.hash = ""; // the same page; "#/" and "#!" are app routes
  const url = u.href, { ws } = o;
  const doc = await linkedDocument(url);
  if (doc) return material(url, doc.name, await importFile(dt, doc.bytes, doc.name, doc.name, o));
  const inLibrary = async () => (await dt.api<{ matches: Array<{ material: { material_id: string; status: string; error_detail?: string; error_code?: string } }> }>("/api/reading/library/duplicate-check",
    { method: "POST", ws, body: JSON.stringify({ urls: [url] }) })).matches[0]?.material;
  const have = await inLibrary();
  const read = have?.status === "ready" ? await readUnits(dt, have.material_id, url, ws) : await withImport(dt, ws, async (created) => {
    const r = await dt.api<{ materials: ReadingMaterial[]; workspace: { workspace_id: string } | null }>("/api/reading/library/import-urls",
      { method: "POST", ws, body: JSON.stringify({ urls: [url] }) });
    const id = r.materials[0].material_id;
    if (!have) created.materials.push(id); // an item that was already there, even a failed one, is the learner's
    if (r.workspace) created.collections.push(r.workspace.workspace_id);
    for (const end = Date.now() + IMPORT_TIMEOUT_MS; ;) {
      o.signal?.throwIfAborted();
      const s = await inLibrary();
      if (s?.status === "ready") break;
      if (!s || /fail|error/i.test(s.status)) throw new Error(`DeepTutor could not read ${url}: ${s?.error_detail || s?.error_code || "import failed"}`);
      if (Date.now() > end) throw new Error(`DeepTutor took too long to read ${url}`);
      await new Promise((r) => setTimeout(r, 1000));
    }
    return readUnits(dt, id, url, ws);
  });
  if (read.docs.at(-1)?.text.trimEnd().endsWith(TRUNCATED)) throw new Error(`${url} is too long: DeepTutor only read the first 500,000 characters. Pass the chapters you want as separate links or files.`);
  if (read.docs.every((d) => !d.text.trim() || d.text.includes(NO_TRANSCRIPT))) throw new Error(`${url} has no transcript DeepTutor can read`);
  const notes = have?.status === "ready" ? ["this page is in your DeepTutor Reading library, so that copy was used, not a fresh download"] : [];
  const text = read.docs.map((d) => d.text).join("");
  // DeepTutor asks YouTube for Chinese captions first and offers no setting for it.
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname) && (text.match(/\p{Script=Han}/gu)?.length ?? 0) > text.length / 5) notes.push("DeepTutor picked this video's Chinese captions. If the video is in another language, save its transcript as a file and pass that instead");
  return { ...material(url, read.title, read.docs), notes };
}

// ---------- fitting a material to DeepTutor's limits ----------
/** Splits at paragraph, then line, then anywhere. No text is dropped. */
export function splitText(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const window = rest.slice(0, max);
    let cut = window.lastIndexOf("\n\n");
    if (cut < max / 2) cut = window.lastIndexOf("\n");
    if (cut < max / 2) cut = max;
    if (cut === max && /[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--; // keep surrogate pairs together
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  out.push(rest);
  return out;
}

/** One part becomes one DeepTutor notebook, which the tutor reads in a single call. */
export function toParts(m: Material, max = PART_CHARS): Part[] {
  const pieces = m.docs.flatMap((d) => {
    const t = splitText(d.text, max - d.title.length - 20);
    return t.map((text, i) => ({ title: t.length > 1 ? `${d.title} (${i + 1}/${t.length})` : d.title, text }));
  });
  const groups: Doc[][] = [[]];
  let size = 0;
  for (const p of pieces) {
    const n = p.title.length + p.text.length + 6;
    if (size && size + n > max) { groups.push([]); size = 0; }
    groups.at(-1)!.push(p); size += n;
  }
  return groups.map((docs, i) => ({ docs, label: groups.length > 1 ? `${m.label} (part ${i + 1} of ${groups.length})` : m.label, excerpt: excerpt(docs) }));
}

/**
 * What the outline generator sees of a part. The first 4,000 characters of a long text would hide the rest of it,
 * so list every section and heading first, then give each section's opening an equal share of what is left.
 */
export function excerpt(docs: Doc[], limit = EXCERPT_CHARS): string {
  if (docs.length === 1 && docs[0].text.length <= limit) return docs[0].text;
  const toc: string[] = [];
  for (const d of docs) {
    toc.push(d.title);
    let fence = false;
    for (const line of d.text.split("\n")) {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence;
      const h = !fence && /^#{1,4}\s+(.+)/.exec(line);
      if (h && h[1].trim() !== d.title) toc.push(`  ${h[1].trim()}`);
    }
  }
  const contents = clipText(`Contents:\n${toc.join("\n")}`, limit / 2);
  const share = Math.floor((limit - contents.length) / docs.length) - 8;
  const openings = share < 60 ? "" : docs.map((d) => clipText(d.text, share)).join("\n…\n");
  return clipText(`${contents}\n\n${openings}`.trim(), limit);
}

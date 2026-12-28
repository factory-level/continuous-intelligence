/**
 * Backups of your learning record: DeepTutor's data, the App's records and `learn`'s own files, in one private archive.
 * The containers are paused only while the files are copied, so the databases are consistent. Every archive is unpacked
 * and its databases checked before it counts.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { appHome, backupHome, learnHome } from "./home.js";

const NAME = /^learning-\d{8}-\d{6}\.tar\.gz$/;
const container = () => process.env.CI_DEEPTUTOR_CONTAINER ?? "ci-deeptutor-deeptutor-1";
const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

interface Box { data: string; all: string[]; running: string[] }
/** DeepTutor's data folder on this machine, and the containers of its compose project. */
function deeptutor(): Box {
  let info: { Mounts: Array<{ Destination: string; Source: string }>; Config: { Labels: Record<string, string> } };
  try { info = JSON.parse(run("docker", ["inspect", container()]))[0]; } catch { throw new Error(`the DeepTutor container "${container()}" was not found. Set CI_DEEPTUTOR_CONTAINER if yours has another name.`); }
  const data = info.Mounts.find((m) => m.Destination === "/app/data")?.Source;
  if (!data) throw new Error("DeepTutor's container has no /app/data folder on this machine");
  const project = info.Config.Labels["com.docker.compose.project"];
  const ls = (...f: string[]) => run("docker", ["ps", "-a", "--format", "{{.Names}}", "--filter", `label=com.docker.compose.project=${project}`, ...f]).split("\n").filter(Boolean);
  return { data, all: project ? ls() : [container()], running: ls("--filter", "status=running") };
}

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));

/** Unpacks an archive next to it and checks every database. Returns what it holds. */
async function verify(archive: string): Promise<{ files: number; databases: number }> {
  const tmp = mkdtempSync(join(dirname(archive), ".check-"));
  try {
    run("tar", ["-xzf", archive, "-C", tmp]);
    if (!existsSync(join(tmp, "deeptutor"))) throw new Error("it has no DeepTutor data");
    const all = files(tmp), dbs = all.filter((f) => /\.(db|sqlite3?)$/.test(f) && statSync(f).size);
    const loud = process.emitWarning; process.emitWarning = () => {}; // Node calls its SQLite module experimental
    const { DatabaseSync } = await import("node:sqlite").finally(() => { process.emitWarning = loud; });
    for (const f of dbs) {
      const db = new DatabaseSync(f);
      try { const r = Object.values(db.prepare("PRAGMA integrity_check").get() ?? {})[0]; if (r !== "ok") throw new Error(`${f.slice(tmp.length + 1)}: ${r}`); } finally { db.close(); }
    }
    return { files: all.length, databases: dbs.length };
  } catch (e) { throw new Error(`the backup ${archive} is not usable: ${(e as Error).message}`); } finally { rmSync(tmp, { recursive: true, force: true }); }
}

export async function backup(o: { to?: string; keep?: number; now?: Date } = {}) {
  const dir = resolve(o.to ?? backupHome()); mkdirSync(dir, { recursive: true, mode: 0o700 });
  const box = deeptutor(), stage = mkdtempSync(join(dir, ".copy-"));
  const p = (n: number) => String(n).padStart(2, "0"), d = o.now ?? new Date();
  const out = join(dir, `learning-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.tar.gz`);
  try {
    try {
      if (box.running.length) run("docker", ["pause", ...box.running]);
      const cache = join(box.data, ".cache"); // downloads, which DeepTutor fetches again
      cpSync(box.data, join(stage, "deeptutor"), { recursive: true, preserveTimestamps: true, verbatimSymlinks: true, filter: (p) => p !== cache });
    } finally { if (box.running.length) run("docker", ["unpause", ...box.running]); }
    if (existsSync(appHome())) cpSync(appHome(), join(stage, "app"), { recursive: true, preserveTimestamps: true });
    if (existsSync(learnHome())) cpSync(learnHome(), join(stage, "learn"), { recursive: true, preserveTimestamps: true });
    run("tar", ["-czf", `${out}.part`, "-C", stage, ...readdirSync(stage)]);
    chmodSync(`${out}.part`, 0o600);
  } catch (e) { rmSync(`${out}.part`, { force: true }); throw e; } finally { rmSync(stage, { recursive: true, force: true }); }
  let checked; try { checked = await verify(`${out}.part`); } catch (e) { rmSync(`${out}.part`, { force: true }); throw e; }
  renameSync(`${out}.part`, out);
  // Only archives this command made, and only after a good new one exists.
  const old = readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse().slice(Math.max(1, o.keep ?? 14));
  for (const f of old) rmSync(join(dir, f));
  return { file: out, bytes: statSync(out).size, removed: old.length, ...checked };
}

/** Puts a backup back. What is there now is moved aside, never deleted. */
export async function restore(archive: string, log: (m: string) => void) {
  archive = resolve(archive);
  if (!existsSync(archive)) throw new Error(`no such backup: ${archive}`);
  await verify(archive);
  const box = deeptutor(), stamp = Date.now(), aside: string[] = [];
  const put = (from: string, to: string) => {
    if (!existsSync(from)) return;
    if (existsSync(to)) { renameSync(to, `${to}.before-restore-${stamp}`); aside.push(`${to}.before-restore-${stamp}`); }
    mkdirSync(dirname(to), { recursive: true }); renameSync(from, to);
  };
  // Unpacked beside DeepTutor's data, so putting it in place is a rename.
  const tmp = mkdtempSync(join(dirname(box.data), ".restore-"));
  const app = "continuous-intelligence-app.service", appRuns = (() => { try { return run("systemctl", ["--user", "is-active", app]) === "active"; } catch { return false; } })();
  try {
    run("tar", ["-xzf", archive, "-C", tmp]);
    if (appRuns) run("systemctl", ["--user", "stop", app]);
    if (box.running.length) { log("stopping DeepTutor"); run("docker", ["stop", ...box.running]); }
    try {
      put(join(tmp, "deeptutor"), box.data);
      for (const [n, to] of [["app", appHome()], ["learn", learnHome()]] as const) if (existsSync(join(tmp, n))) {
        const near = `${to}.restoring`; rmSync(near, { recursive: true, force: true }); mkdirSync(dirname(near), { recursive: true });
        cpSync(join(tmp, n), near, { recursive: true, preserveTimestamps: true }); put(near, to); // the homes may be on another disk
      }
    } finally {
      if (box.running.length) { log("starting DeepTutor"); run("docker", ["start", ...box.running]); }
      if (appRuns) run("systemctl", ["--user", "start", app]);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return aside;
}
export const backups = (dir = backupHome()) => (existsSync(dir) ? readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse().map((f) => join(dir, basename(f))) : []);

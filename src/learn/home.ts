/** Where `learn` keeps its own files, and the few settings it shares with the App. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const share = join(homedir(), ".local", "share", "continuous-intelligence");
export const CONFIG = join(homedir(), ".config", "continuous-intelligence", "app");
export const ENV_FILE = join(CONFIG, "env");
export const learnHome = () => resolve(process.env.CI_LEARN_HOME ?? join(share, "learn"));
export const appHome = () => resolve(process.env.CI_APP_HOME ?? join(share, "app"));
export const backupHome = () => resolve(process.env.CI_BACKUP_DIR ?? join(share, "backups"));

export function readJson<T>(file: string, fallback: T): T {
  if (!existsSync(file)) return fallback;
  try { return JSON.parse(readFileSync(file, "utf8")) as T; } catch (e) { throw new Error(`${file} is damaged (${(e as Error).message}). Fix it or move it away.`); }
}
export function writeJson(file: string, value: unknown) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(`${file}.${process.pid}.tmp`, JSON.stringify(value, null, 2), { mode: 0o600 });
  renameSync(`${file}.${process.pid}.tmp`, file);
}

export function parseEnv(text: string): Record<string, string> {
  return Object.fromEntries(text.split("\n").map((l) => /^([A-Z_]+)=(.*)$/.exec(l.trim())).filter((m) => !!m).map((m) => [m![1], m![2].replace(/^"(.*)"$/, "$1")]));
}
/** The App's settings that `learn` also needs. Never its secrets: they would be passed on to every program we start. */
const SHARED = ["CI_APP_OWNER", "CI_APP_URL", "CI_APP_HOME", "CI_DEEPTUTOR_WORKSPACES", "CI_DEEPTUTOR_API", "CI_DEEPTUTOR_UI", "CI_NTFY_URL", "CI_BACKUP_DIR"];
export function loadSharedEnv(file = ENV_FILE) {
  if (!existsSync(file)) return;
  const env = parseEnv(readFileSync(file, "utf8"));
  for (const k of SHARED) if (env[k] && !process.env[k]) process.env[k] = env[k];
}

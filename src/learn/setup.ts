/** Background jobs (systemd user units) and phone access. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { CONFIG, ENV_FILE, parseEnv } from "./home.js";

const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const quiet = (cmd: string, args: string[]) => { try { return run(cmd, args); } catch { return undefined; } };
const UNITS = join(homedir(), ".config", "systemd", "user"), P = "continuous-intelligence-";
/** systemd expands % and splits on spaces. */
const q = (s: string) => `"${s.replace(/%/g, "%%").replace(/(["\\])/g, "\\$1")}"`;

export function units(o: { node: string; cli: string; path: string; app?: { webhookUrl: string; port: number }; remindAt: string }): Record<string, string> {
  const exec = (...a: string[]) => [o.node, o.cli, ...a].map(q).join(" ");
  const service = (description: string, start: string, rest = "") => `[Unit]\nDescription=${description}\nAfter=network-online.target\n\n[Service]\nEnvironment=${q(`PATH=${o.path}`)}\nExecStart=${start}\n${rest}`;
  const timer = (description: string, when: string) => `[Unit]\nDescription=${description}\n\n[Timer]\nOnCalendar=${when}\n# Runs at the next chance if the computer was off.\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n`;
  const always = "Restart=always\nRestartSec=10\n\n[Install]\nWantedBy=default.target\n";
  return {
    ...(o.app ? {
      [`${P}app.service`]: service("continuous-intelligence GitHub App", exec("app"), `EnvironmentFile=${ENV_FILE.replace(/%/g, "%%")}\n${always}`),
      [`${P}smee.service`]: service("Forward GitHub webhooks to continuous-intelligence", [join(dirname(o.node), "npx"), "-y", "smee-client@5", "--url", o.app.webhookUrl, "--target", `http://127.0.0.1:${o.app.port}/webhook`].map(q).join(" "), always),
    } : {}),
    [`${P}remind.service`]: service("Tell me when a review is due", exec("learn", "remind"), "Type=oneshot\n"),
    [`${P}remind.timer`]: timer("Daily learning reminder", `*-*-* ${o.remindAt}:00`),
    [`${P}backup.service`]: service("Back up my learning record", exec("learn", "backup"), "Type=oneshot\n"),
    [`${P}backup.timer`]: timer("Nightly learning backup", "*-*-* 03:30:00"),
  };
}

export function setup(o: { owner?: string; remindAt?: string; log: (m: string) => void }) {
  if (process.platform !== "linux" || !quiet("systemctl", ["--user", "show-environment"])) throw new Error("setup needs Linux with systemd user services");
  const remindAt = o.remindAt ?? "09:00";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(remindAt)) throw new Error("--at must be a time like 09:00");
  const env = existsSync(ENV_FILE) ? parseEnv(readFileSync(ENV_FILE, "utf8")) : {};
  const owner = o.owner ?? env.CI_APP_OWNER ?? quiet("gh", ["api", "user", "-q", ".login"]);
  if (!owner) throw new Error("pass --owner <your GitHub login>");
  const reg = join(CONFIG, "app.json"), registered = existsSync(reg) && existsSync(join(CONFIG, "private-key.pem"));
  const port = Number(env.CI_APP_PORT ?? 7430);
  const workspaces = env.CI_DEEPTUTOR_WORKSPACES ?? quiet("docker", ["inspect", "-f", `{{range .Mounts}}{{if eq .Destination "/workspace"}}{{.Source}}{{end}}{{end}}`, process.env.CI_DEEPTUTOR_CONTAINER ?? "ci-deeptutor-deeptutor-1"]);
  if (!workspaces) throw new Error("DeepTutor's container was not found. Start it first (README, \"Run DeepTutor\").");
  let app: { id: number; webhook_url: string } | undefined;
  Object.assign(env, { CI_APP_OWNER: owner, CI_DEEPTUTOR_WORKSPACES: workspaces });
  if (registered) {
    app = JSON.parse(readFileSync(reg, "utf8"));
    Object.assign(env, { CI_APP_ID: String(app!.id), CI_APP_PRIVATE_KEY: join(CONFIG, "private-key.pem"), CI_WEBHOOK_SECRET: readFileSync(join(CONFIG, "webhook-secret"), "utf8").trim() });
  } else o.log("No GitHub App is registered yet, so pull requests are not covered. Run setup again after \"continuous-intelligence app register\".");
  writeEnv(env);
  const made = units({ node: process.execPath, cli: process.argv[1].replace(/learn(\.js)?$/, (m) => (m === "learn" ? "continuous-intelligence" : "cli.js")), path: process.env.PATH ?? "", remindAt, app: app && { webhookUrl: app.webhook_url, port } });
  mkdirSync(UNITS, { recursive: true });
  for (const [name, text] of Object.entries(made)) writeFileSync(join(UNITS, name), text);
  run("systemctl", ["--user", "daemon-reload"]);
  const start = Object.keys(made).filter((u) => u.endsWith(".timer") || u.endsWith("app.service") || u.endsWith("smee.service"));
  run("systemctl", ["--user", "enable", ...start]); run("systemctl", ["--user", "restart", ...start]);
  return start;
}
export function writeEnv(env: Record<string, string>) {
  mkdirSync(CONFIG, { recursive: true, mode: 0o700 });
  writeFileSync(ENV_FILE, Object.entries(env).map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });
}
export function removeSetup() {
  const names = ["app.service", "smee.service", "remind.service", "remind.timer", "backup.service", "backup.timer"].map((x) => P + x).filter((x) => existsSync(join(UNITS, x)));
  if (names.length) { quiet("systemctl", ["--user", "disable", "--now", ...names]); for (const x of names) rmSync(join(UNITS, x)); run("systemctl", ["--user", "daemon-reload"]); }
  return names;
}

export function notify(text: string) {
  try { run("notify-send", ["--app-name=learn", "Time to learn", text]); return true; } catch { return false; }
}

interface TsStatus { BackendState: string; Self: { DNSName: string; UserID: number }; Peer?: Record<string, { UserID: number; ShareeNode?: boolean }> | null }
/** Opens DeepTutor and the App to your own devices through Tailscale. Never to the internet. */
export function phone(o: { off?: boolean; yes?: boolean }) {
  const raw = quiet("tailscale", ["status", "--json"]);
  if (!raw) throw new Error(`Tailscale is not installed or not running. It gives your own devices a private network.
  1. Install it here:  curl -fsSL https://tailscale.com/install.sh | sh
  2. Sign in, and let your user manage it:  sudo tailscale up --operator=$USER
  3. Install the Tailscale app on your phone and sign in with the same account
  4. Run this again:  learn phone`);
  const st = JSON.parse(raw) as TsStatus;
  if (st.BackendState !== "Running") throw new Error("Tailscale is installed but not connected. Run: sudo tailscale up --operator=$USER");
  const env = existsSync(ENV_FILE) ? parseEnv(readFileSync(ENV_FILE, "utf8")) : {}, host = st.Self.DNSName.replace(/\.$/, "");
  const port = Number(env.CI_APP_PORT ?? 7430);
  const restart = () => { if (quiet("systemctl", ["--user", "is-active", `${P}app.service`]) === "active") run("systemctl", ["--user", "restart", `${P}app.service`]); };
  if (o.off) {
    for (const p of ["8443", "10000"]) quiet("tailscale", ["serve", `--https=${p}`, "off"]);
    delete env.CI_APP_URL; delete env.CI_DEEPTUTOR_UI; writeEnv(env); restart();
    return undefined;
  }
  const others = Object.values(st.Peer ?? {}).filter((p) => p.UserID !== st.Self.UserID).length;
  if (others && !o.yes) throw new Error(`${others} device(s) on this Tailscale network belong to someone else. DeepTutor has no login, so they could read and change everything in it. Restrict access in Tailscale first, then add --yes.`);
  if (/"AllowFunnel"\s*:\s*\{[^}]*:(8443|10000)"\s*:\s*true/.test(quiet("tailscale", ["serve", "status", "--json"]) ?? "")) throw new Error("Tailscale Funnel is on for these ports, which would open them to the whole internet. Turn it off first: tailscale funnel reset");
  try {
    run("tailscale", ["serve", "--bg", "--https=8443", "http://127.0.0.1:3782"]);
    run("tailscale", ["serve", "--bg", "--https=10000", `http://127.0.0.1:${port}`]);
  } catch (e) { throw new Error(`Tailscale refused: ${String((e as { stderr?: string }).stderr || (e as Error).message).trim()}`); }
  Object.assign(env, { CI_DEEPTUTOR_UI: `https://${host}:8443`, CI_APP_URL: `https://${host}:10000` }); writeEnv(env); restart();
  return { deeptutor: env.CI_DEEPTUTOR_UI, app: env.CI_APP_URL };
}

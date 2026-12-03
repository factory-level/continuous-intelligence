/**
 * Registers the real GitHub App with GitHub's App-manifest flow:
 *   1. a local page auto-submits the manifest to github.com/organizations/<org>/settings/apps/new
 *   2. you click "Create GitHub App" there
 *   3. GitHub redirects back here with a one-time code, exchanged for the App's id, private key and webhook secret
 *   4. they are saved (0600) under ~/.config/continuous-intelligence/app/, and you're sent to the install page
 */
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

export interface RegisterOptions {
  org: string;
  webhookUrl: string;
  name: string;
  homepage: string;
  port: number;
  outDir: string;
}

export interface Registered { id: number; slug: string; name: string; htmlUrl: string; dir: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function registerApp(o: RegisterOptions, onReady: (url: string) => void): Promise<Registered> {
  const state = randomBytes(16).toString("hex");
  const base = `http://127.0.0.1:${o.port}`;
  const manifest = {
    name: o.name,
    url: o.homepage,
    description: "Continuous Intelligence Continuous Development: a required check that passes when the PR's author has proven they understand the concepts it depends on.",
    hook_attributes: { url: o.webhookUrl, active: true },
    redirect_url: `${base}/callback`,
    public: false,
    default_permissions: { checks: "write", pull_requests: "read", contents: "read", metadata: "read" },
    default_events: ["pull_request", "check_run"],
  };
  return new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", base);
      if (url.pathname === "/") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end(`<!doctype html><meta charset="utf-8"><title>Register continuous-intelligence</title>
<body style="font:16px system-ui;max-width:640px;margin:40px auto">
<h1>Register the GitHub App</h1><p>Sending the App manifest to GitHub for <b>${esc(o.org)}</b>…</p>
<form id="f" method="post" action="https://github.com/organizations/${encodeURIComponent(o.org)}/settings/apps/new?state=${state}">
<input type="hidden" name="manifest" value="${esc(JSON.stringify(manifest))}"><button>Continue to GitHub</button></form>
<script>document.getElementById("f").submit()</script></body>`);
      }
      if (url.pathname === "/callback") {
        try {
          if (url.searchParams.get("state") !== state) throw new Error("state mismatch: this callback was not started here");
          const code = url.searchParams.get("code") ?? "";
          const r = await fetch(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, {
            method: "POST", headers: { accept: "application/vnd.github+json", "user-agent": "continuous-intelligence" } });
          if (!r.ok) throw new Error(`GitHub manifest conversion → ${r.status}: ${(await r.text()).slice(0, 300)}`);
          const app = (await r.json()) as { id: number; slug: string; name: string; html_url: string; pem: string; webhook_secret: string; client_id: string };
          mkdirSync(o.outDir, { recursive: true, mode: 0o700 }); chmodSync(o.outDir, 0o700);
          writeFileSync(join(o.outDir, "private-key.pem"), app.pem, { mode: 0o600 });
          writeFileSync(join(o.outDir, "webhook-secret"), app.webhook_secret, { mode: 0o600 });
          writeFileSync(join(o.outDir, "app.json"), JSON.stringify({ id: app.id, slug: app.slug, name: app.name, html_url: app.html_url, client_id: app.client_id,
            org: o.org, webhook_url: o.webhookUrl, created_at: new Date().toISOString() }, null, 2), { mode: 0o600 });
          const install = `https://github.com/apps/${app.slug}/installations/new`;
          res.writeHead(302, { location: install }); res.end();
          server.close();
          resolve({ id: app.id, slug: app.slug, name: app.name, htmlUrl: app.html_url, dir: o.outDir });
        } catch (e) {
          res.writeHead(500, { "content-type": "text/plain" }); res.end((e as Error).message);
          server.close(); reject(e);
        }
        return;
      }
      res.writeHead(404); res.end();
    });
    server.on("error", reject);
    server.listen(o.port, "127.0.0.1", () => onReady(`${base}/`));
  });
}

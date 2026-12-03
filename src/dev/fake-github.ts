/**
 * A local stand-in for github.com, covering what the continuous-intelligence App uses:
 *   - App JWT auth (RS256, verified against the App's public key) → installation tokens
 *   - GET  /repos/:o/:r/pulls/:n            (JSON, or the diff with Accept: application/vnd.github.diff)
 *   - GET  /repos/:o/:r/contents/:path?ref=  (files at a commit, base64)
 *   - POST /repos/:o/:r/check-runs, PATCH /repos/:o/:r/check-runs/:id, GET /repos/:o/:r/commits/:sha/check-runs
 *   - signed webhooks (X-Hub-Signature-256) to the App on PR changes, and check_run actions
 *   - a ruleset: a required check pinned to the App's id. GET /_fake/.../pulls/:n/merge-state says whether
 *     the PR can merge, the way GitHub's merge box would.
 * Control API (/_fake/...) lets tests and the e2e script open PRs, push commits, add labels and click buttons.
 */
import { createHash, createHmac, createVerify, randomBytes, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export interface FakeGitHubOptions { appId: string; publicKey: string; webhookUrl: string; webhookSecret: string; log?: (m: string) => void }

interface Pull {
  number: number; title: string; author: string; authorType: "User" | "Bot"; headRef: string; baseRef: string;
  headSha: string; baseSha: string; diff: string; labels: string[]; state: "open" | "closed"; draft: boolean;
}
interface CheckRun {
  id: number; app_id: string; name: string; head_sha: string; status: string; conclusion: string | null; details_url?: string;
  external_id?: string; output?: { title?: string; summary?: string }; actions?: unknown[]; started_at: string; completed_at?: string;
}
interface Repo {
  fullName: string; installationId: number; pulls: Map<number, Pull>; files: Map<string, Map<string, string>>;
  checks: CheckRun[]; required: Array<{ context: string; integration_id: string }>; nextPr: number;
}

const sha = (s: string) => createHash("sha1").update(s + randomBytes(4).toString("hex")).digest("hex");

export function createFakeGitHub(o: FakeGitHubOptions) {
  const log = o.log ?? ((m: string) => console.log(`[fake-github] ${m}`));
  const repos = new Map<string, Repo>();
  const tokens = new Map<string, { installationId: number; exp: number }>();
  let nextCheck = 1000, nextInstallation = 41;
  let webhookUrl = o.webhookUrl;
  const deliveries: Array<{ event: string; action?: string; status: number }> = [];

  function verifyJwt(auth?: string): boolean {
    const m = /^Bearer (.+)\.(.+)\.(.+)$/.exec(auth ?? "");
    if (!m) return false;
    const ok = createVerify("RSA-SHA256").update(`${m[1]}.${m[2]}`).verify(o.publicKey, Buffer.from(m[3], "base64url"));
    const claims = JSON.parse(Buffer.from(m[2], "base64url").toString()) as { iss: string; exp: number };
    return ok && String(claims.iss) === String(o.appId) && claims.exp > Date.now() / 1000;
  }
  function tokenRepo(auth: string | undefined, repo: Repo | undefined): boolean {
    const t = tokens.get((auth ?? "").replace(/^token /, ""));
    return !!t && !!repo && t.exp > Date.now() && t.installationId === repo.installationId;
  }

  async function webhook(event: string, payload: Record<string, unknown>) {
    const body = JSON.stringify(payload);
    const sig = `sha256=${createHmac("sha256", o.webhookSecret).update(body).digest("hex")}`;
    try {
      const r = await fetch(webhookUrl, { method: "POST", body, headers: { "content-type": "application/json", "x-github-event": event,
        "x-github-delivery": randomUUID(), "x-hub-signature-256": sig } });
      deliveries.push({ event, action: payload.action as string, status: r.status });
    } catch (e) { deliveries.push({ event, action: payload.action as string, status: 0 }); log(`webhook failed: ${(e as Error).message}`); }
  }
  const pullJson = (r: Repo, p: Pull) => ({ number: p.number, title: p.title, state: p.state, draft: p.draft, user: { login: p.author, type: p.authorType },
    head: { sha: p.headSha, ref: p.headRef }, base: { sha: p.baseSha, ref: p.baseRef }, labels: p.labels.map((name) => ({ name })),
    html_url: `https://github.example/${r.fullName}/pull/${p.number}` });
  const repoJson = (r: Repo) => ({ full_name: r.fullName, name: r.fullName.split("/")[1], owner: { login: r.fullName.split("/")[0] } });
  const prEvent = (r: Repo, p: Pull, action: string, extra: Record<string, unknown> = {}) =>
    webhook("pull_request", { action, number: p.number, pull_request: pullJson(r, p), repository: repoJson(r), installation: { id: r.installationId }, sender: { login: p.author }, ...extra });

  /** Latest run per check name on the PR head, and whether every required check allows merging. */
  function mergeState(r: Repo, p: Pull) {
    const latest = new Map<string, CheckRun>();
    for (const c of r.checks.filter((c) => c.head_sha === p.headSha)) latest.set(`${c.name}|${c.app_id}`, c);
    const required = r.required.map((q) => {
      const run = latest.get(`${q.context}|${q.integration_id}`);
      const ok = !!run && run.status === "completed" && ["success", "neutral", "skipped"].includes(run.conclusion ?? "");
      return { context: q.context, integration_id: q.integration_id, ok, status: run?.status ?? "expected", conclusion: run?.conclusion ?? null,
        title: run?.output?.title, details_url: run?.details_url };
    });
    return { number: p.number, head_sha: p.headSha, mergeable: required.every((q) => q.ok), required };
  }

  function readBody(req: IncomingMessage): Promise<string> {
    return new Promise((res, rej) => { const c: Buffer[] = []; req.on("data", (d) => c.push(d)); req.on("end", () => res(Buffer.concat(c).toString())); req.on("error", rej); });
  }
  const send = (res: ServerResponse, code: number, v: unknown, type = "application/json") => {
    res.writeHead(code, { "content-type": type }); res.end(typeof v === "string" ? v : JSON.stringify(v));
  };

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://gh");
    const path = url.pathname, method = req.method ?? "GET";
    const body = method === "GET" ? "" : await readBody(req);
    const j = () => (body ? JSON.parse(body) : {});
    let m: RegExpExecArray | null;

    // ----- App auth -----
    if (method === "POST" && (m = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(path))) {
      if (!verifyJwt(req.headers.authorization)) return send(res, 401, { message: "Bad credentials" });
      const id = Number(m[1]);
      if (![...repos.values()].some((r) => r.installationId === id)) return send(res, 404, { message: "Not Found" });
      const token = `ghs_${randomBytes(18).toString("hex")}`;
      tokens.set(token, { installationId: id, exp: Date.now() + 3600_000 });
      return send(res, 201, { token, expires_at: new Date(Date.now() + 3600_000).toISOString() });
    }

    // ----- REST used by the App -----
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/(.+)$/.exec(path))) {
      const r = repos.get(m[1]);
      if (!tokenRepo(req.headers.authorization, r)) return send(res, r ? 401 : 404, { message: r ? "Bad credentials" : "Not Found" });
      const rest = m[2];
      let k: RegExpExecArray | null;
      if (method === "GET" && (k = /^pulls\/(\d+)$/.exec(rest))) {
        const p = r!.pulls.get(Number(k[1]));
        if (!p) return send(res, 404, { message: "Not Found" });
        return String(req.headers.accept).includes("diff") ? send(res, 200, p.diff, "text/plain") : send(res, 200, pullJson(r!, p));
      }
      if (method === "GET" && (k = /^contents\/(.+)$/.exec(rest))) {
        const content = r!.files.get(url.searchParams.get("ref") ?? "")?.get(k[1]);
        return content === undefined ? send(res, 404, { message: "Not Found" }) : send(res, 200, { encoding: "base64", content: Buffer.from(content).toString("base64") });
      }
      if (method === "POST" && rest === "check-runs") {
        const b = j();
        const c: CheckRun = { id: nextCheck++, app_id: String(o.appId), name: b.name, head_sha: b.head_sha, status: b.status ?? "queued", conclusion: b.conclusion ?? null,
          details_url: b.details_url, external_id: b.external_id, output: b.output, actions: b.actions, started_at: new Date().toISOString() };
        r!.checks.push(c);
        log(`${r!.fullName} check ${c.id} created: ${c.status}${c.conclusion ? `/${c.conclusion}` : ""} ${c.output?.title ?? ""}`);
        return send(res, 201, c);
      }
      if (method === "PATCH" && (k = /^check-runs\/(\d+)$/.exec(rest))) {
        const c = r!.checks.find((x) => x.id === Number(k![1]));
        if (!c) return send(res, 404, { message: "Not Found" });
        if (c.app_id !== String(o.appId)) return send(res, 403, { message: "Only the App that created a check run can update it" });
        Object.assign(c, j()); if (c.status === "completed") c.completed_at = new Date().toISOString();
        log(`${r!.fullName} check ${c.id} → ${c.status}${c.conclusion ? `/${c.conclusion}` : ""} ${c.output?.title ?? ""}`);
        return send(res, 200, c);
      }
      if (method === "GET" && (k = /^commits\/([0-9a-f]{40})\/check-runs$/.exec(rest))) {
        const runs = r!.checks.filter((c) => c.head_sha === k![1]);
        return send(res, 200, { total_count: runs.length, check_runs: runs });
      }
      return send(res, 404, { message: "Not Found" });
    }

    // ----- control API -----
    if (method === "POST" && path === "/_fake/repos") {
      const b = j() as { fullName: string; files?: Record<string, string>; requireCheck?: string };
      const baseSha = sha(b.fullName);
      const r: Repo = { fullName: b.fullName, installationId: nextInstallation++, pulls: new Map(), files: new Map([[baseSha, new Map(Object.entries(b.files ?? {}))]]),
        checks: [], required: b.requireCheck ? [{ context: b.requireCheck, integration_id: String(o.appId) }] : [], nextPr: 1 };
      (r as Repo & { mainSha: string }).mainSha = baseSha;
      repos.set(r.fullName, r);
      return send(res, 201, { fullName: r.fullName, installationId: r.installationId, mainSha: baseSha });
    }
    if ((m = /^\/_fake\/repos\/([^/]+\/[^/]+)\/(.*)$/.exec(path))) {
      const r = repos.get(m[1]);
      if (!r) return send(res, 404, { message: "no such repo" });
      const rest = m[2];
      const mainSha = (r as Repo & { mainSha: string }).mainSha;
      let k: RegExpExecArray | null;
      if (method === "POST" && rest === "pulls") {
        const b = j() as { title: string; author: string; authorType?: "User" | "Bot"; diff: string; labels?: string[]; files?: Record<string, string>; headRef?: string };
        const p: Pull = { number: r.nextPr++, title: b.title, author: b.author, authorType: b.authorType ?? "User", headRef: b.headRef ?? `feature/${r.nextPr}`, baseRef: "main",
          headSha: sha(b.diff), baseSha: mainSha, diff: b.diff, labels: b.labels ?? [], state: "open", draft: false };
        r.files.set(p.headSha, new Map([...(r.files.get(mainSha) ?? new Map()), ...Object.entries(b.files ?? {})]));
        r.pulls.set(p.number, p);
        await prEvent(r, p, "opened");
        return send(res, 201, { number: p.number, headSha: p.headSha });
      }
      const p = (k = /^pulls\/(\d+)/.exec(rest)) ? r.pulls.get(Number(k[1])) : undefined;
      if (!p) return send(res, 404, { message: "no such pull" });
      if (method === "POST" && /^pulls\/\d+\/push$/.test(rest)) {
        const b = j() as { diff: string; files?: Record<string, string> };
        const before = p.headSha;
        p.diff = b.diff; p.headSha = sha(b.diff);
        r.files.set(p.headSha, new Map([...(r.files.get(before) ?? new Map()), ...Object.entries(b.files ?? {})]));
        await prEvent(r, p, "synchronize", { before, after: p.headSha });
        return send(res, 200, { headSha: p.headSha });
      }
      if (method === "POST" && /^pulls\/\d+\/labels$/.test(rest)) {
        const b = j() as { add?: string[]; remove?: string[] };
        for (const l of b.add ?? []) if (!p.labels.includes(l)) { p.labels.push(l); await prEvent(r, p, "labeled", { label: { name: l } }); }
        for (const l of b.remove ?? []) if (p.labels.includes(l)) { p.labels = p.labels.filter((x) => x !== l); await prEvent(r, p, "unlabeled", { label: { name: l } }); }
        return send(res, 200, { labels: p.labels });
      }
      if (method === "POST" && /^pulls\/\d+\/rerun$/.test(rest)) {
        // The "Re-evaluate" button on the check (requested_action), or "Re-run" (rerequested).
        const b = j() as { kind?: "requested_action" | "rerequested" };
        const run = [...r.checks].reverse().find((c) => c.head_sha === p.headSha);
        if (!run) return send(res, 404, { message: "no check run" });
        const kind = b.kind ?? "requested_action";
        await webhook("check_run", { action: kind, check_run: { id: run.id, head_sha: run.head_sha, external_id: run.external_id, name: run.name, app: { id: Number(o.appId) },
          pull_requests: [{ number: p.number }] }, ...(kind === "requested_action" ? { requested_action: { identifier: "reevaluate" } } : {}),
          repository: repoJson(r), installation: { id: r.installationId } });
        return send(res, 200, { ok: true });
      }
      if (method === "GET" && /^pulls\/\d+\/merge-state$/.test(rest)) return send(res, 200, mergeState(r, p));
      if (method === "GET" && /^pulls\/\d+\/checks$/.test(rest)) return send(res, 200, r.checks.filter((c) => c.head_sha === p.headSha));
    }
    if (method === "GET" && path === "/_fake/deliveries") return send(res, 200, deliveries);
    return send(res, 404, { message: "Not Found" });
  }

  const server = createServer((req, res) => { handle(req, res).catch((e) => { log(`error: ${(e as Error).stack}`); if (!res.headersSent) send(res, 500, { message: String(e) }); }); });
  return { server, repos, setWebhookUrl: (u: string) => { webhookUrl = u; } };
}

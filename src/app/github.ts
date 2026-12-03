/**
 * Minimal GitHub App client: App JWT (RS256), installation tokens, and the few REST calls the gate needs.
 * It works against api.github.com or the local fake (src/dev/fake-github.ts), which speaks the same subset.
 */
import { createHmac, createSign, timingSafeEqual } from "node:crypto";

export interface GitHubAppOptions {
  /** e.g. https://api.github.com or http://127.0.0.1:7431 for the fake. */
  apiUrl: string;
  appId: string;
  /** PEM private key of the App. */
  privateKey: string;
}

export interface PullInfo {
  number: number;
  title: string;
  author: string;
  authorType: string;
  headSha: string;
  headRef: string;
  baseSha: string;
  baseRef: string;
  labels: string[];
  state: string;
  draft: boolean;
}

export interface CheckOutput { title: string; summary: string; text?: string }
export interface CheckRunInput {
  name: string;
  head_sha: string;
  status: "queued" | "in_progress" | "completed";
  conclusion?: "success" | "failure" | "neutral" | "action_required" | "cancelled" | "skipped";
  details_url?: string;
  external_id?: string;
  output?: CheckOutput;
  actions?: Array<{ label: string; description: string; identifier: string }>;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function appJwt(appId: string, privateKey: string, now = Math.floor(Date.now() / 1000)): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  // GitHub allows at most 10 minutes; backdate 60s for clock drift.
  const body = b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey);
  return `${head}.${body}.${b64url(sig)}`;
}

/** Verifies GitHub's `X-Hub-Signature-256` header for a webhook body. */
export function verifyWebhook(secret: string, body: string, header: string | undefined): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const want = Buffer.from(`sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
  const got = Buffer.from(header);
  return want.length === got.length && timingSafeEqual(want, got);
}

export class GitHubApp {
  private tokens = new Map<number, { token: string; exp: number }>();
  constructor(readonly o: GitHubAppOptions) {}

  private async raw(path: string, init: RequestInit & { auth: string; accept?: string }): Promise<Response> {
    const res = await fetch(`${this.o.apiUrl.replace(/\/+$/, "")}${path}`, {
      ...init,
      headers: { authorization: init.auth, accept: init.accept ?? "application/vnd.github+json", "x-github-api-version": "2022-11-28",
        "user-agent": "continuous-intelligence", ...(init.body ? { "content-type": "application/json" } : {}) },
    });
    if (!res.ok && res.status !== 404) throw new Error(`GitHub ${init.method ?? "GET"} ${path} → ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res;
  }

  async installationToken(installationId: number): Promise<string> {
    const c = this.tokens.get(installationId);
    if (c && c.exp - Date.now() > 60_000) return c.token;
    const res = await this.raw(`/app/installations/${installationId}/access_tokens`, { method: "POST", auth: `Bearer ${appJwt(this.o.appId, this.o.privateKey)}` });
    if (res.status === 404) throw new Error(`installation ${installationId} not found`);
    const j = (await res.json()) as { token: string; expires_at: string };
    this.tokens.set(installationId, { token: j.token, exp: Date.parse(j.expires_at) });
    return j.token;
  }

  /** A client bound to one installation. */
  forInstallation(installationId: number) {
    const call = async (path: string, init: RequestInit & { accept?: string } = {}) =>
      this.raw(path, { ...init, auth: `token ${await this.installationToken(installationId)}` });
    return {
      async pull(repo: string, n: number): Promise<PullInfo> {
        const p = await (await call(`/repos/${repo}/pulls/${n}`)).json() as any;
        return { number: p.number, title: p.title ?? "", author: p.user?.login ?? "", authorType: p.user?.type ?? "User",
          headSha: p.head.sha, headRef: p.head.ref, baseSha: p.base.sha, baseRef: p.base.ref,
          labels: (p.labels ?? []).map((l: { name: string }) => l.name), state: p.state ?? "open", draft: !!p.draft };
      },
      async diff(repo: string, n: number): Promise<string> {
        return (await call(`/repos/${repo}/pulls/${n}`, { accept: "application/vnd.github.diff" })).text();
      },
      /** File contents at a ref, or undefined when it doesn't exist. */
      async content(repo: string, path: string, ref: string): Promise<string | undefined> {
        const res = await call(`/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`);
        if (res.status === 404) return undefined;
        const j = (await res.json()) as { content?: string; encoding?: string };
        return j.content ? Buffer.from(j.content, (j.encoding as BufferEncoding) ?? "base64").toString("utf8") : undefined;
      },
      async createCheckRun(repo: string, input: CheckRunInput): Promise<number> {
        const j = (await (await call(`/repos/${repo}/check-runs`, { method: "POST", body: JSON.stringify(input) })).json()) as { id: number };
        return j.id;
      },
      async updateCheckRun(repo: string, id: number, input: Partial<CheckRunInput>): Promise<void> {
        await call(`/repos/${repo}/check-runs/${id}`, { method: "PATCH", body: JSON.stringify(input) });
      },
    };
  }
}

export type InstallationClient = ReturnType<GitHubApp["forInstallation"]>;

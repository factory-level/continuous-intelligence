// Demo feature: "Implement OAuth authentication" (fixture for the act tests).
import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { getSigningKey } from "./jwks";

const AUTHORIZE_URL = "https://idp.example.com/oauth/authorize";
const TOKEN_URL = "https://idp.example.com/oauth/token";

export function loginRedirect(session: { state?: string }, redirectUri: string, clientId: string): string {
  session.state = randomBytes(16).toString("hex");
  const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, state: session.state, scope: "openid email" });
  return `${AUTHORIZE_URL}?${q}`;
}

export async function callback(session: { state?: string; user?: string }, query: { code: string; state: string }, cfg: { clientId: string; clientSecret: string; redirectUri: string }) {
  if (!session.state || query.state !== session.state) throw new Error("state mismatch");
  delete session.state;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: query.code, redirect_uri: cfg.redirectUri, client_id: cfg.clientId, client_secret: cfg.clientSecret }),
  });
  const { id_token: idToken } = await res.json();
  const claims = jwt.verify(idToken, await getSigningKey(idToken), { algorithms: ["RS256"], audience: cfg.clientId, issuer: "https://idp.example.com/" });
  session.user = String((claims as { sub: string }).sub);
}

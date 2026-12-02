// Third repo, for the overlap test: "Add SSO login to the admin portal".
// It reuses OAuth (state, PKCE) and SQL parameterization, and adds session cookies.
import crypto from "node:crypto";
import { db } from "../db";

const AUTHORIZE_URL = "https://idp.example.com/oauth2/authorize";
const TOKEN_URL = "https://idp.example.com/oauth2/token";

export function startSso(req: any, res: any) {
  const state = crypto.randomBytes(16).toString("hex");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  req.session.sso = { state, verifier };
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({ response_type: "code", client_id: process.env.SSO_CLIENT_ID!, redirect_uri: process.env.SSO_REDIRECT!,
    scope: "openid email", state, code_challenge: challenge, code_challenge_method: "S256" }).toString();
  res.redirect(url.toString());
}

export async function finishSso(req: any, res: any) {
  const pending = req.session.sso;
  if (!pending || req.query.state !== pending.state) return res.status(400).send("bad state");
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: String(req.query.code), redirect_uri: process.env.SSO_REDIRECT!,
      client_id: process.env.SSO_CLIENT_ID!, code_verifier: pending.verifier }) });
  if (!r.ok) return res.status(502).send("token exchange failed");
  const { id_token } = await r.json();
  const email = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString()).email;
  const admin = await db.query("SELECT id, role FROM admins WHERE email = $1 AND active = true", [email]);
  if (!admin.rows[0]) return res.status(403).send("not an admin");
  req.session.regenerate(() => {
    req.session.adminId = admin.rows[0].id;
    res.cookie("sid", req.sessionID, { httpOnly: true, secure: true, sameSite: "lax" });
    res.redirect("/admin");
  });
}

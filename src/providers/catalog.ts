/**
 * Offline concept catalog. Deterministic so CI and act runs are reproducible.
 * Free-text rubrics are lists of synonym groups; an answer covers a group when it
 * contains any of its terms.
 */
export interface CatalogEntry {
  id: string;
  title: string;
  summary: string;
  patterns: RegExp[];
  mcq: Array<{ prompt: string; choices: string[]; answerIndex: number }>;
  explain: { prompt: string; rubric: string[][] };
  debug: { prompt: string; rubric: string[][] };
  lesson: string;
}

export const CATALOG: CatalogEntry[] = [
  {
    id: "oauth2",
    title: "OAuth 2.0 authorization code flow",
    summary: "Redirect the user to the authorization server, receive a one-time code on the callback, and exchange it server-side for tokens.",
    patterns: [/oauth/i, /authorization_code/, /redirect_uri/, /access_token/, /\/callback\b/],
    mcq: [
      { prompt: "Why must the `state` parameter be checked on the OAuth callback?",
        choices: ["It speeds up the token exchange", "It prevents CSRF by binding the callback to the session that started the login", "It encrypts the authorization code", "It is required to refresh tokens"],
        answerIndex: 1 },
      { prompt: "Where should the authorization code be exchanged for tokens in a web app with a backend?",
        choices: ["In browser JavaScript, so the backend never sees tokens", "On the backend, using the client secret over a direct HTTPS call", "Inside the redirect URL query string", "It does not need to be exchanged"],
        answerIndex: 1 },
    ],
    explain: {
      prompt: "In your own words, walk through the authorization code flow this PR implements, from the login redirect to having a session. Include what `state` protects against and why the code exchange happens server-side.",
      rubric: [["redirect", "authorize"], ["code"], ["state", "csrf"], ["exchange", "token endpoint", "/token"], ["secret", "server", "backend"]],
    },
    debug: {
      prompt: "Users report 'invalid_grant' errors on about 5% of logins, mostly when they double-click 'Sign in' or refresh the callback page. What is happening and how would you fix it?",
      rubric: [["single-use", "one-time", "used once", "reuse", "replay"], ["code"], ["refresh", "double", "twice", "retry"], ["redirect", "idempotent", "consume", "mark"]],
    },
    lesson: "Authorization codes are single-use and short-lived. The `state` value ties the callback to the browser session that started login (CSRF defence). Exchange the code on the server with the client secret, then create your own session; never expose the client secret to the browser.",
  },
  {
    id: "jwt",
    title: "JSON Web Token verification",
    summary: "Validate signature, algorithm, issuer, audience and expiry before trusting any JWT claim.",
    patterns: [/\bjwt\b/i, /jsonwebtoken/, /\bjwks\b/i, /id_token/, /\bjose\b/],
    mcq: [
      { prompt: "Which check stops an attacker from submitting a token with `alg: none`?",
        choices: ["Checking `exp`", "Pinning the accepted algorithms when verifying", "Base64-decoding the header", "Storing the token in an HttpOnly cookie"],
        answerIndex: 1 },
      { prompt: "What does verifying the `aud` claim protect against?",
        choices: ["Tokens issued for a different application being accepted by yours", "Expired tokens", "Clock skew", "Token theft over HTTP"],
        answerIndex: 0 },
    ],
    explain: {
      prompt: "Explain which JWT checks this PR performs before trusting the user identity, and why decoding a JWT is not the same as verifying it.",
      rubric: [["signature", "sign"], ["exp", "expir"], ["aud", "audience"], ["iss", "issuer"], ["decode", "base64", "anyone can read"]],
    },
    debug: {
      prompt: "After the identity provider rotated its signing keys, every login fails with 'invalid signature' until the server restarts. Why, and what is the fix?",
      rubric: [["jwks", "public key", "keys"], ["cache", "cached", "stale"], ["kid", "key id"], ["refetch", "refresh", "rotate", "reload"]],
    },
    lesson: "A JWT is only base64; anyone can read it. Trust comes from verifying the signature with the issuer's current public key (JWKS, selected by `kid`), pinning algorithms, and checking `iss`, `aud` and `exp`. Cache JWKS but refetch on an unknown `kid`.",
  },
  {
    id: "pkce",
    title: "PKCE (Proof Key for Code Exchange)",
    summary: "Bind the authorization code to the client that requested it with a code verifier and challenge.",
    patterns: [/code_verifier/, /code_challenge/, /\bpkce\b/i],
    mcq: [{ prompt: "What does PKCE prevent?", choices: ["Token expiry", "An intercepted authorization code being redeemed by another client", "XSS", "Clock skew"], answerIndex: 1 }],
    explain: { prompt: "Explain how the code verifier and code challenge work together in this PR.", rubric: [["verifier"], ["challenge"], ["sha256", "s256", "hash"], ["intercept", "steal", "redeem"]] },
    debug: { prompt: "Token exchange fails with 'invalid code_verifier' only in production behind a load balancer. Why?", rubric: [["session", "store", "stored"], ["instance", "server", "node", "sticky"], ["verifier"]] },
    lesson: "Generate a random code_verifier per login, send its S256 hash as code_challenge, and present the verifier at token exchange. Store the verifier in shared session storage so any instance can complete the flow.",
  },
  {
    id: "sql-parameterization",
    title: "Parameterized SQL queries",
    summary: "Pass user input as bound parameters, never by string concatenation.",
    patterns: [/\bSELECT\b.+\bFROM\b/i, /\bINSERT\s+INTO\b/i, /\.query\(/, /\bprepare\(/],
    mcq: [{ prompt: "Why are bound parameters safe from SQL injection?", choices: ["They escape quotes", "The value is sent separately from the SQL text and is never parsed as SQL", "They are faster", "The ORM validates them"], answerIndex: 1 }],
    explain: { prompt: "Explain how the queries in this PR handle user input.", rubric: [["parameter", "placeholder", "bind", "$1", "?"], ["inject"], ["concat", "interpolat", "template"]] },
    debug: { prompt: "A search endpoint uses a bound parameter but `ORDER BY ${sort}` still allows injection. Why, and how do you fix it?", rubric: [["identifier", "column"], ["allowlist", "whitelist", "allowed"], ["cannot", "can't", "not bind", "only values"]] },
    lesson: "Placeholders bind values, not identifiers. For column names or sort directions, map user input through an allowlist.",
  },
  {
    id: "async-concurrency",
    title: "Async control flow and error handling",
    summary: "Await promises deliberately, run independent work concurrently, and never drop rejections.",
    patterns: [/Promise\.(all|race|allSettled|any)\(/],
    mcq: [{ prompt: "What happens to a rejected promise that is never awaited or caught?", choices: ["It is silently retried", "It becomes an unhandled rejection, which can crash Node", "It resolves to undefined", "Nothing"], answerIndex: 1 }],
    explain: { prompt: "Explain the async flow in this PR: what runs sequentially, what runs concurrently, and how errors propagate.", rubric: [["await"], ["concurren", "parallel", "promise.all"], ["error", "reject", "catch", "throw"]] },
    debug: { prompt: "A handler sometimes responds before its database write finishes. What is the likely bug?", rubric: [["await", "missing await", "not awaited"], ["promise"], ["return"]] },
    lesson: "Every promise needs an owner: await it, return it, or attach a catch. Use Promise.all for independent work and remember it fails fast.",
  },
  {
    id: "password-hashing",
    title: "Password hashing",
    summary: "Store passwords with a slow, salted, adaptive hash (argon2id, scrypt, bcrypt).",
    patterns: [/bcrypt/, /argon2/, /scrypt/, /password/i],
    mcq: [{ prompt: "Why is SHA-256 a poor choice for password storage?", choices: ["It is broken", "It is fast, so offline guessing is cheap", "It produces long hashes", "It cannot be salted"], answerIndex: 1 }],
    explain: { prompt: "Explain how this PR stores and checks passwords.", rubric: [["salt"], ["slow", "cost", "work factor", "adaptive"], ["argon2", "bcrypt", "scrypt"], ["compare", "verify", "constant"]] },
    debug: { prompt: "After raising the bcrypt cost, login p99 latency spikes and the event loop stalls. Why?", rubric: [["cpu", "sync", "synchronous", "blocking"], ["event loop"], ["async", "worker", "thread"]] },
    lesson: "Use argon2id or bcrypt with a tuned cost, the async API, and a constant-time comparison. Rehash on login when the cost changes.",
  },
];

export const GENERIC: CatalogEntry = {
  id: "change-intent",
  title: "Intent and design of this change",
  summary: "What the change does, why it is built this way, and how it could fail.",
  patterns: [],
  mcq: [{ prompt: "Before merging AI-written code, which matters most?", choices: ["That it compiles", "That you can explain what it does, why, and how it fails", "That it is short", "That the AI was confident"], answerIndex: 1 }],
  explain: { prompt: "Describe what this change does, the main design decision it makes, and one way it could fail in production.", rubric: [["because", "so that", "why"], ["fail", "error", "break", "risk", "edge"]] },
  debug: { prompt: "Pick the riskiest file in this diff. Describe a bug it could plausibly contain and how you would detect it.", rubric: [["test", "log", "monitor", "assert"], ["input", "null", "error", "race", "edge"]] },
  lesson: "Read the diff top to bottom and write a two-sentence summary for each file. If you cannot, ask the AI to explain that part, then verify the explanation against the code.",
};

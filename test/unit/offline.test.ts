import { describe, expect, it } from "vitest";
import { offlineProvider, rubricScore } from "../../src/providers/offline.js";

const diff = `diff --git a/src/auth.ts b/src/auth.ts
+++ b/src/auth.ts
+const url = \`https://idp/authorize?response_type=code&redirect_uri=\${cb}&state=\${state}\`;
+const claims = jwt.verify(idToken, key, { audience, issuer, algorithms: ["RS256"] });
`;

describe("offline provider", () => {
  it("extracts catalog concepts from added lines", async () => {
    const ids = (await offlineProvider.extractConcepts({ diff, files: ["src/auth.ts"] })).map((c) => c.id);
    expect(ids).toEqual(["oauth2", "jwt"]);
  });
  it("falls back to a generic concept", async () => {
    const ids = (await offlineProvider.extractConcepts({ diff: "+++ b/x.md\n+hello\n", files: ["x.md"] })).map((c) => c.id);
    expect(ids).toEqual(["change-intent"]);
  });
  it("sizes questions by level", async () => {
    const c = await offlineProvider.extractConcepts({ diff, files: [] });
    expect((await offlineProvider.generateQuestions(c, "light", { diff, files: [] })).length).toBe(4);
    expect((await offlineProvider.generateQuestions(c, "comprehensive", { diff, files: [] })).map((q) => q.id))
      .toEqual(["oauth2:mcq1", "oauth2:mcq2", "oauth2:explain1", "oauth2:debug1", "jwt:mcq1", "jwt:mcq2", "jwt:explain1", "jwt:debug1"]);
  });
  it("scores rubric coverage", () => {
    expect(rubricScore("nothing relevant", [["alpha"], ["beta"]]).score).toBe(0);
    expect(rubricScore("covers state and code", [["state"], ["code"], ["zzz"]]).score).toBe(1);
  });
});

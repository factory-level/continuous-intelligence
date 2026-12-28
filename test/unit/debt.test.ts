/** Weekly learning debt: the cadence math (pure) and the debt file store. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WEEKLY_DEFAULTS, DebtStore, accrue, debtStatus, formatDebtStatus, alwaysAllowed, dueDate, freezeBalance, freezeWouldNotHelp, instants, projectSlug, selectSession, standing, useFreeze, type Cadence } from "../../src/app/debt.js";
import { cadenceDiff, cadenceOf, gateMode, parsePolicy, projectOf } from "../../src/core/policy.js";

const at = (iso: string) => Date.parse(iso);
const C: Cadence = { ...WEEKLY_DEFAULTS };
const item = (concept: string, accruedIso: string, extra: Record<string, unknown> = {}) =>
  ({ concept, title: concept, summary: `${concept} summary`, repo: "o/r", pr: 1, headSha: "abc1234", level: "medium" as const, accruedAt: accruedIso, ...extra });

describe("policy: weekly settings", () => {
  it("defaults to weekly mode, the repo as the project, and WEEKLY_DEFAULTS", () => {
    const p = parsePolicy("");
    expect(gateMode(p)).toBe("weekly");
    expect(projectOf(p, "Me/App")).toBe("Me/App");
    expect(cadenceOf(p)).toEqual(WEEKLY_DEFAULTS);
    expect(p.warnings).toBeUndefined();
    expect(WEEKLY_DEFAULTS).toMatchObject({ reviewDay: 5, timezone: "UTC", minAgeDays: 2, graceDays: 7, maxDebt: 30, sessionSize: 12, maxNewPerSession: 8,
      freezesPerFourWeeks: 1, maxFreezes: 2, freezeDays: 7, warnWithinDays: 2, questionsPerConcept: 3, allowedLabels: ["hotfix", "revert"] });
  });
  it("reads every setting from the weekly: block; project and gate stay top-level", () => {
    const p = parsePolicy(`gate: per-pr
project: platform
weekly:
  reviewDay: monday
  timezone: Europe/London
  minAgeDays: 3
  graceDays: 1
  maxDebt: 10
  sessionSize: 6
  maxNewPerSession: 4
  freezesPerFourWeeks: 2
  maxFreezes: 3
  freezeDays: 5
  warnWithinDays: 1
  questionsPerConcept: 5
  allowedLabels: [urgent]
  allowedTitlePrefixes: "Rollback:"
  docsPaths: ["handbook/**"]
`);
    expect(gateMode(p)).toBe("per-pr");
    expect(projectOf(p, "o/r")).toBe("platform");
    expect(p.warnings).toBeUndefined();
    expect(cadenceOf(p)).toEqual({ reviewDay: 1, timezone: "Europe/London", minAgeDays: 3, graceDays: 1, maxDebt: 10, sessionSize: 6, maxNewPerSession: 4,
      freezesPerFourWeeks: 2, maxFreezes: 3, freezeDays: 5, warnWithinDays: 1, questionsPerConcept: 5, allowedLabels: ["urgent"], allowedTitlePrefixes: ["Rollback:"], docsPaths: ["handbook/**"] });
    const c = cadenceOf(p);
    expect(alwaysAllowed({ labels: ["urgent"], title: "x", files: ["src/a.ts"] }, c)).toMatch(/urgent/);
    expect(alwaysAllowed({ labels: ["hotfix"], title: "x", files: ["src/a.ts"] }, c)).toBeUndefined();
    expect(alwaysAllowed({ labels: [], title: "Rollback: OAuth", files: ["src/a.ts"] }, c)).toBeTruthy();
    expect(alwaysAllowed({ labels: [], title: "Docs", files: ["handbook/a/b.md"] }, c)).toMatch(/docs/);
    expect(alwaysAllowed({ labels: [], title: "Docs", files: ["README.md"] }, c)).toBeUndefined();
  });
  it("never throws on a bad weekly setting: it names the key and falls back to the default", () => {
    const p = parsePolicy("gate: sometimes\ngraceDays: 3\nweekly:\n  reviewDay: someday\n  timezone: Mars/Olympus\n  graceDays: -1\n  maxDebt: lots\n  colour: blue\n  sessionSize: 9\n");
    expect(gateMode(p)).toBe("weekly");
    expect(cadenceOf(p)).toEqual({ ...WEEKLY_DEFAULTS, sessionSize: 9 });
    expect(p.warnings).toEqual([
      'gate: must be weekly or per-pr, not "sometimes"; using weekly',
      "graceDays: belongs under weekly:, so it was ignored",
      'weekly.reviewDay: "someday" is not a weekday name; using the default (friday)',
      'weekly.timezone: "Mars/Olympus" is not a known timezone; using the default (UTC)',
      "weekly.graceDays: must be a whole number of at least 0, not -1; using the default (7)",
      'weekly.maxDebt: must be a whole number of at least 1, not "lots"; using the default (30)',
      "weekly.colour: unknown setting, ignored",
    ]);
    expect(parsePolicy("weekly: 3").warnings).toEqual(["weekly: must be a map of settings; using the defaults"]);
  });
  it("lists the settings that differ between two policies", () => {
    expect(cadenceDiff(WEEKLY_DEFAULTS, { ...WEEKLY_DEFAULTS, reviewDay: 1, maxDebt: 12 })).toEqual(["reviewDay friday → monday", "maxDebt 30 → 12"]);
  });
});

describe("due dates", () => {
  it("is the first review day at least minAgeDays after the concept accrued", () => {
    // 2026-12-07 is a Monday; 2026-12-11 a Friday.
    expect(dueDate(at("2026-12-07T10:00:00Z"), C)).toBe("2026-12-11"); // Mon → Fri, 4 days
    expect(dueDate(at("2026-12-09T10:00:00Z"), C)).toBe("2026-12-11"); // Wed → Fri, exactly 2 days
    expect(dueDate(at("2026-12-10T10:00:00Z"), C)).toBe("2026-12-18"); // Thu → the FOLLOWING Fri, not the next day
    expect(dueDate(at("2026-12-11T10:00:00Z"), C)).toBe("2026-12-18"); // Fri → next Fri
  });
  it("uses the configured review day and minimum age", () => {
    expect(dueDate(at("2026-12-10T10:00:00Z"), { ...C, reviewDay: 1 })).toBe("2026-12-14"); // Thu → Mon
    expect(dueDate(at("2026-12-10T10:00:00Z"), { ...C, reviewDay: 1, minAgeDays: 5 })).toBe("2026-12-21");
    expect(dueDate(at("2026-12-10T10:00:00Z"), { ...C, minAgeDays: 0 })).toBe("2026-12-11");
  });
  it("counts days in the policy's timezone", () => {
    const t = at("2026-12-09T20:00:00Z"); // Wed evening in UTC, Thu morning in Auckland (UTC+13)
    expect(dueDate(t, C)).toBe("2026-12-11");
    const nz = { ...C, timezone: "Pacific/Auckland" };
    expect(dueDate(t, nz)).toBe("2026-12-18");
    // Due at the END of the review day, local time: Sat 19 Dec 00:00 NZDT = Fri 18 Dec 11:00 UTC.
    expect(new Date(instants("2026-12-18", nz).dueEnd).toISOString()).toBe("2026-12-18T11:00:00.000Z");
    // Blocked once 7 days of grace have passed: Sat 26 Dec 00:00 NZDT.
    expect(new Date(instants("2026-12-18", nz).blockAt).toISOString()).toBe("2026-12-25T11:00:00.000Z");
  });
});

describe("accrual, standing and sessions", () => {
  it("dedupes by concept: one open item per (learner, project, concept)", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-12-01T00:00:00Z", used: [] } };
    expect(accrue(f, [item("oauth2", "2026-12-07T10:00:00Z"), item("jwt", "2026-12-07T10:00:00Z")], C).map((i) => i.concept)).toEqual(["oauth2", "jwt"]);
    expect(accrue(f, [item("oauth2", "2026-12-08T10:00:00Z", { repo: "o/other", pr: 4 })], C)).toEqual([]);
    expect(f.items.filter((i) => i.status === "open")).toHaveLength(2);
    // Paid concepts that are owed again (a lapse) open a new item.
    f.items[0].status = "paid";
    expect(accrue(f, [item("oauth2", "2026-12-09T10:00:00Z")], C)).toHaveLength(1);
    expect(f.items).toHaveLength(3);
  });

  it("is blocked only once an open item's due date plus grace has passed", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-12-01T00:00:00Z", used: [] } };
    accrue(f, [item("oauth2", "2026-12-07T10:00:00Z")], C); // due Fri 11 Dec, blocks from Sat 19 Dec 00:00 UTC (7 days' grace)
    expect(standing(f, C, at("2026-12-11T12:00:00Z"))).toMatchObject({ blocked: false, open: 1, warn: true, dueSoon: 1, nextDue: "2026-12-11" });
    expect(standing(f, C, at("2026-12-18T23:59:00Z")).blocked).toBe(false);
    const s = standing(f, C, at("2026-12-19T00:00:00Z"));
    expect(s).toMatchObject({ blocked: true, overdue: 1, overCap: false, oldest: "2026-12-07T10:00:00Z" });
    expect(standing(f, C, at("2026-12-01T00:00:00Z")).warn).toBe(false); // more than warnDays before due
    f.items[0].status = "paid";
    expect(standing(f, C, at("2026-12-20T00:00:00Z")).blocked).toBe(false);
  });

  it("is blocked while open debt is over maxDebt, and unblocks at the cap, not at zero", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-12-01T00:00:00Z", used: [] } };
    const small = { ...C, maxDebt: 3 };
    accrue(f, ["a", "b", "c", "d"].map((c) => item(c, "2026-12-10T10:00:00Z")), small);
    const now = at("2026-12-10T12:00:00Z"); // nothing is due yet
    expect(standing(f, small, now)).toMatchObject({ blocked: true, overCap: true, overdue: 0, open: 4 });
    f.items[0].status = "paid";
    expect(standing(f, small, now)).toMatchObject({ blocked: false, overCap: false, open: 3 });
  });

  it("a freeze pushes every open item back 7 days; 1 per 4 weeks, banked up to 2", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-11-01T00:00:00Z", used: [] as any[] } };
    accrue(f, [item("oauth2", "2026-12-07T10:00:00Z")], C);
    const now = at("2026-12-19T09:00:00Z");
    expect(freezeBalance(f, C, now)).toBe(2); // 1 + one 4-week period since Nov 1, capped at 2
    expect(freezeBalance(f, C, at("2027-06-01T00:00:00Z"))).toBe(2);
    expect(standing(f, C, now).blocked).toBe(true);
    expect(useFreeze(f, C, now)).toBe(true);
    expect(f.items[0].dueDate).toBe("2026-12-18");
    expect(f.freezes.used[0]).toMatchObject({ at: "2026-12-19T09:00:00.000Z", days: 7 });
    expect(f.freezes.used).toHaveLength(1);
    expect(standing(f, C, now).blocked).toBe(false);
    expect(useFreeze(f, C, now)).toBe(true);
    expect(useFreeze(f, C, now)).toBe(false); // none left
  });

  it("knows when a freeze would be wasted", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-12-01T00:00:00Z", used: [] as any[] } };
    accrue(f, [item("oauth2", "2026-12-07T10:00:00Z")], C); // blocks from 19 Dec
    expect(freezeWouldNotHelp(f, C, at("2026-12-20T00:00:00Z"))).toBe(false);
    expect(freezeWouldNotHelp(f, C, at("2026-12-27T00:00:00Z"))).toBe(true);
    expect(freezeWouldNotHelp(f, C, at("2026-12-10T00:00:00Z"))).toBe(false); // not blocked: freezing ahead is fine
  });

  it("a stricter PR raises the level of an open item, and never lowers it", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-12-01T00:00:00Z", used: [] as any[] } };
    accrue(f, [item("oauth2", "2026-12-07T10:00:00Z", { level: "light", questions: [{}], questionsLevel: "light" })], C);
    accrue(f, [item("oauth2", "2026-12-08T10:00:00Z", { level: "comprehensive" })], C);
    accrue(f, [item("oauth2", "2026-12-08T10:00:00Z", { level: "light" })], C);
    expect(f.items).toHaveLength(1);
    expect(f.items[0]).toMatchObject({ level: "comprehensive" });
    expect(f.items[0].questions).toBeUndefined();
  });

  it("takes the oldest items first, at most maxNewPerSession, then fills with due re-checks, interleaved", () => {
    const f = { learner: "dev", project: "p", items: [] as any[], freezes: { balance: 1, asOf: "2026-12-01T00:00:00Z", used: [] } };
    accrue(f, Array.from({ length: 10 }, (_, i) => item(`c${i}`, `2026-12-0${(i % 9) + 1}T10:00:00Z`, { repo: i % 2 ? "o/a" : "o/b" })), C);
    const s = selectSession(f, C, ["k1", "k2", "k3", "k4", "k5"]);
    expect(s.items).toHaveLength(8);
    // c8 accrued last (Dec 9) and c9 on Dec 1: the oldest eight are kept.
    expect(s.items.map((i) => i.concept)).not.toContain("c8");
    expect(s.items.map((i) => i.concept)).toContain("c9");
    expect(s.rechecks).toEqual(["k1", "k2", "k3", "k4"]);
    expect(s.order).toHaveLength(12);
    expect(new Set(s.order)).toEqual(new Set([...s.items.map((i) => i.concept), ...s.rechecks]));
  });

  it("allows hotfixes, reverts and docs-only changes while blocked", () => {
    expect(alwaysAllowed({ labels: ["hotfix"], title: "x", files: ["src/a.ts"] })).toMatch(/hotfix/);
    expect(alwaysAllowed({ labels: ["revert"], title: "x", files: ["src/a.ts"] })).toBeTruthy();
    expect(alwaysAllowed({ labels: [], title: 'Revert "Add OAuth"', files: ["src/a.ts"] })).toBeTruthy();
    expect(alwaysAllowed({ labels: [], title: "Docs", files: ["README.md", "docs/x/y.png"] })).toMatch(/docs/);
    expect(alwaysAllowed({ labels: [], title: "Docs", files: ["README.md", "src/a.ts"] })).toBeUndefined();
    expect(alwaysAllowed({ labels: [], title: "Nothing", files: [] })).toBeUndefined();
  });
});

describe("DebtStore", () => {
  it("keeps one JSON file per (project, learner) and reloads it", () => {
    const dir = mkdtempSync(join(tmpdir(), "ci-debt-"));
    const s = new DebtStore(dir);
    const f = s.load("Acme/Platform", "Dev");
    accrue(f, [item("oauth2", "2026-12-07T10:00:00Z")], C);
    s.save(f);
    expect(projectSlug("Acme/Platform")).toBe("Acme_Platform");
    const again = new DebtStore(dir);
    expect(again.load("Acme/Platform", "dev").items).toHaveLength(1);
    expect(again.all().map((x) => x.project)).toEqual(["Acme/Platform"]);
  });
});

describe("continuous-intelligence debt status", () => {
  const home = mkdtempSync(join(tmpdir(), "ci-status-"));
  const s = new DebtStore(join(home, "debt"));
  const f = s.load("platform", "dev", at("2026-12-01T00:00:00Z"));
  f.cadence = { ...C, reviewDay: 1, maxDebt: 10 }; f.cadenceFrom = "example/api";
  accrue(f, [item("oauth2", "2026-12-07T10:00:00Z"), item("jwt", "2026-12-08T10:00:00Z")], f.cadence);
  s.save(f);
  const g = s.load("example/web", "dev", at("2026-12-01T00:00:00Z"));
  accrue(g, [item("pkce", "2026-12-07T10:00:00Z")], C);
  s.save(g);

  it("reports each project's effective settings and state", () => {
    const rows = debtStatus(join(home, "debt"), { now: at("2026-12-23T09:00:00Z") });
    expect(rows.map((r) => r.project)).toEqual(["example/web", "platform"]);
    expect(rows[1]).toMatchObject({ open: 2, overdue: 2, blocked: true, nextDue: "2026-12-14", freezesLeft: 1, settingsFrom: "example/api" });
    expect(rows[1].settings).toMatchObject({ reviewDay: 1, maxDebt: 10, graceDays: 7 });
    const text = formatDebtStatus(rows);
    expect(text).toContain("platform  @dev  BLOCKED (2 past grace)");
    expect(text).toContain("open 2/10 · overdue 2 · paid 0");
    expect(text).toContain("reviewDay: monday  (default friday)");
    expect(text).toContain("settings (from example/api):");
    expect(text).toContain("example/web  @dev  BLOCKED (1 past grace)");
    expect(formatDebtStatus(debtStatus(join(home, "debt"), { project: "platform", now: at("2026-12-08T11:00:00Z") })))
      .toMatch(/platform {2}@dev {2}not blocked\n.*\n {2}next due Mon 14 Dec \(2 items\) · blocks after Mon 21 Dec if unpaid/);
  });

  it("runs from the CLI without changing anything", async () => {
    const { build } = await import("esbuild");
    const out = join(home, "cli.mjs");
    await build({ entryPoints: [join(import.meta.dirname, "../../src/cli/main.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent",
      banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });
    const { execFileSync } = await import("node:child_process");
    const { readdirSync } = await import("node:fs");
    const before = readdirSync(join(home, "debt"), { recursive: true }).sort();
    const text = execFileSync(process.execPath, [out, "debt", "status", "--home", home, "--project", "platform"], { encoding: "utf8" });
    expect(text).toContain("platform  @dev");
    expect(text).toContain("maxDebt: 10  (default 30)");
    expect(text).not.toContain("example/web");
    const json = JSON.parse(execFileSync(process.execPath, [out, "debt", "status", "--home", home, "--json"], { encoding: "utf8" }));
    expect(json).toHaveLength(2);
    expect(readdirSync(join(home, "debt"), { recursive: true }).sort()).toEqual(before);
  }, 30_000);
});

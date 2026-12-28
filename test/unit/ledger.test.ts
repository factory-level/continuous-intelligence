import { describe, expect, it } from "vitest";
import { DeepTutorLedger } from "../../src/app/ledger.js";
import type { DeepTutor, NotebookItem, PracticeState } from "../../src/tutor/deeptutor.js";

const DAY = 86_400;
const now = () => Date.now() / 1000;
const ctx = { repo: "o/r", pr: 1, headSha: "abcdef0123" };
const concept = [{ id: "pkce", title: "PKCE", summary: "s" }];

/** DeepTutor's notebook and practice scheduler (services/practice/scheduler.py), including its request de-duplication. */
function fakeDt() {
  const items = new Map<string, NotebookItem>(), seen = new Set<string>();
  const review = (p: PracticeState | null | undefined, rating: string): PracticeState => {
    const before = p?.interval_days ?? 1;
    const interval = rating === "again" ? 10 / 1440 : before <= 1 || !p?.review_count ? 3 : before * 2.5;
    return { entry_id: 1, is_mistake: false, interval_days: interval, due_at: now() + interval * DAY, last_review_at: now(), streak: rating === "again" ? 0 : (p?.streak ?? 0) + 1,
      lapses: (p?.lapses ?? 0) + (rating === "again" ? 1 : 0), review_count: (p?.review_count ?? 0) + 1, version: (p?.version ?? 0) + 1 };
  };
  const dt = {
    ensureNamedWorkspace: async () => "ws",
    listEntries: async (_: string, q: Record<string, string>) => [...items.values()].filter((i) => i.knowledge_point_id === q.knowledge_point_id),
    upsertEntry: async (_: string, e: Record<string, unknown>) => {
      const k = `${e.origin_ref}|${e.question_id}`;
      items.set(k, { id: items.size + 1, created_at: now(), practice: null, ...items.get(k), ...e } as NotebookItem);
      return { ...items.get(k)!, practice: undefined }; // the real response has no practice state; only the listing does
    },
    practiceReview: async (_: string, id: number, version: number, rating: string, rid: string) => {
      const it = [...items.values()].find((i) => i.id === id)!;
      if (seen.has(rid)) return it.practice!;
      if ((it.practice?.version ?? 0) !== version) throw new Error("409 version conflict");
      seen.add(rid);
      return (it.practice = review(it.practice, rating));
    },
  };
  return { ledger: new DeepTutorLedger(dt as unknown as DeepTutor), only: () => [...items.values()][0],
    lapse: () => { const i = [...items.values()][0]; i.practice = review(i.practice, "again"); } };
}
const status = async (l: DeepTutorLedger) => (await l.lookup("me", ["pkce"], "light")).get("pkce")!;

describe("spaced re-checks in DeepTutor", () => {
  it("passing an overdue re-check moves the due date out, further each time", async () => {
    const f = fakeDt();
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    f.only().practice!.due_at = now() - 1;
    expect((await status(f.ledger)).refresher).toBe(true);
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    expect(await status(f.ledger)).toMatchObject({ known: true, refresher: false });
    expect(f.only().practice!.interval_days).toBe(7.5);
  });

  it("passing after a lapse makes the concept known again", async () => {
    const f = fakeDt();
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    f.lapse();
    expect((await status(f.ledger)).lapsed).toBe(true);
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    expect(await status(f.ledger)).toMatchObject({ known: true, lapsed: false });
  });

  it("a missed re-check is a lapse on every record of the concept, so any later pass clears it", async () => {
    const f = fakeDt();
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    await f.ledger.recordPass("me", { ...ctx, pr: 2 }, concept, "light", 1);
    await f.ledger.recordLapse("me", "pkce");
    expect(await status(f.ledger)).toMatchObject({ known: false, lapsed: true });
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    expect(await status(f.ledger)).toMatchObject({ known: true, lapsed: false });
  });

  it("passing again before it is due does not stretch the interval", async () => {
    const f = fakeDt();
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    await f.ledger.recordPass("me", ctx, concept, "light", 1);
    expect(f.only().practice!.review_count).toBe(1);
  });
});

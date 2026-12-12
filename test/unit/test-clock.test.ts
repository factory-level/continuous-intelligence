/** The e2e-only clock: a file holding a day offset, read on every call. */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileClock } from "../../src/dev/test-clock.js";

describe("fileClock (tests only)", () => {
  it("adds the file's day offset to the real clock, re-reading it each call", () => {
    const file = join(mkdtempSync(join(tmpdir(), "ci-clock-")), "offset");
    const real = () => Date.parse("2026-12-12T00:00:00Z");
    const now = fileClock(file, real);
    expect(now()).toBe(real()); // no file yet: no offset
    writeFileSync(file, "16.5\n");
    expect(new Date(now()).toISOString()).toBe("2026-12-28T12:00:00.000Z");
    writeFileSync(file, "-1");
    expect(new Date(now()).toISOString()).toBe("2026-12-11T00:00:00.000Z");
  });
  it("refuses a file that isn't a number instead of guessing", () => {
    const file = join(mkdtempSync(join(tmpdir(), "ci-clock-")), "offset");
    writeFileSync(file, "next friday");
    expect(() => fileClock(file)()).toThrow(/test clock/);
  });
});

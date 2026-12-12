/**
 * A clock for live end-to-end tests ONLY (test/e2e/app-weekly.mjs): the real time plus a number of days read
 * from a file on every call, so a test can move the App's learning-debt clock while it runs.
 *
 * The App uses it only when started with `--test-clock-file <path>`, and says so loudly at startup. Production
 * never passes that flag. Exam deadlines always use the real clock; only learning-debt dates move.
 */
import { existsSync, readFileSync } from "node:fs";

const DAY = 86_400_000;

export function fileClock(file: string, real: () => number = Date.now) {
  return () => {
    if (!existsSync(file)) return real();
    const text = readFileSync(file, "utf8").trim();
    const days = Number(text);
    if (text === "" || !Number.isFinite(days)) throw new Error(`test clock ${file} must hold a number of days, not "${text}"`);
    return real() + days * DAY;
  };
}

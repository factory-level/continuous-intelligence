import { useCallback, useEffect, useRef, useState } from "react";
import { fetchGate, type GateView } from "./api";

/** Loads the check's view and keeps polling while the server is working (analyzing, writing a lesson or exam, grading). */
export function useGate() {
  const [gate, setGate] = useState<GateView | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** server clock − client clock, so the exam timer can't drift with a wrong local clock. */
  const [skew, setSkew] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    window.clearTimeout(timer.current);
    try {
      const g = await fetchGate();
      setGate(g); setError(null); setSkew(Date.parse(g.now) - Date.now());
      const busy = g.status === "analyzing" || g.course.status === "generating" || g.exam.status === "generating" || g.exam.status === "grading"
        || (g.exam.history.at(-1)?.passed === false && !g.exam.history.at(-1)?.remedialHtml && !g.exam.history.at(-1)?.remedialError && g.exam.status !== "error" && !g.exam.open);
      if (busy) timer.current = window.setTimeout(load, 1500);
      return g;
    } catch (e) {
      setError((e as Error).message);
      timer.current = window.setTimeout(load, 4000);
    }
  }, []);

  useEffect(() => { void load(); return () => window.clearTimeout(timer.current); }, [load]);
  return { gate, error, reload: load, skew };
}

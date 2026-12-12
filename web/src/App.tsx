import type React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppBar, ErrorDetails, Page } from "@/components/chrome";
import { Lesson } from "@/components/lesson";
import { Overview } from "@/components/overview";
import { ReviewOverview } from "@/components/review";
import { Grading, Results } from "@/components/results";
import { Rules } from "@/components/rules";
import { Runner } from "@/components/runner";
import { useGate } from "@/lib/use-gate";

type View = "overview" | "lesson" | "exam" | "results";

export default function App() {
  const { gate, error, reload, skew } = useGate();
  const [view, setView] = useState<View>("overview");
  /** Which attempt's results to show; set when an attempt finishes grading. */
  const [resultsFor, setResultsFor] = useState<number | null>(null);
  const [lastGraded, setLastGraded] = useState<number | null>(null);

  const go = (v: View) => { setView(v); window.scrollTo({ top: 0 }); };

  // Land where the author left off: an exam in progress, or grading.
  useEffect(() => {
    if (!gate) return;
    const graded = gate.exam.history.at(-1)?.n ?? 0;
    if (lastGraded === null) {
      setLastGraded(graded);
      if (gate.exam.open?.startedAt || gate.exam.status === "grading") setView("exam");
      return;
    }
    if (graded > lastGraded) { setLastGraded(graded); setResultsFor(graded); setView("results"); window.scrollTo({ top: 0 }); }
  }, [gate, lastGraded]);

  useEffect(() => { document.title = gate ? (gate.review ? gate.title : `${gate.title || "Pull request"} · Exam`) : "continuous-intelligence"; }, [gate]);

  if (!gate) return (
    <>
      <AppBar />
      <Page>
        {error
          ? <Alert variant="destructive"><AlertTriangle /><AlertTitle>This link doesn't work</AlertTitle><AlertDescription><p>Open the check's Details link from the pull request again.</p><ErrorDetails error={error} /></AlertDescription></Alert>
          : <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</div>}
      </Page>
    </>
  );

  const e = gate.exam;
  const inExam = view === "exam" && e.open?.startedAt && e.status === "ready";
  let body: React.ReactNode;
  if (view === "lesson") body = <Lesson gate={gate} reload={reload} onBack={() => go("overview")} onExam={() => go("exam")} />;
  else if (view === "results" && e.history.length) {
    const a = e.history.find((x) => x.n === resultsFor) ?? e.history.at(-1)!;
    body = <Results gate={gate} attempt={a} onBack={() => go("overview")} onRetake={() => go("exam")} onLesson={() => go("lesson")} reload={reload} />;
  } else if (view === "exam") {
    if (e.status === "grading") body = <Grading activity={e.activity} />;
    else if (inExam) body = <Runner key={e.open!.n} gate={gate} attempt={e.open!} skew={skew} reload={reload} />;
    else if (!e.open && e.history.length && (gate.status === "passed" || (e.history.at(-1)?.passed === false && !gate.review)))
      body = <Results gate={gate} attempt={e.history.at(-1)!} onBack={() => go("overview")} onRetake={() => go("exam")} onLesson={() => go("lesson")} reload={reload} />;
    else body = <Rules gate={gate} reload={reload} onBack={() => go("overview")} />;
  } else if (gate.review) body = <ReviewOverview gate={gate} reload={reload} onExam={() => go("exam")} onLesson={() => go("lesson")} onResults={(n) => { setResultsFor(n); go("results"); }} />;
  else body = <Overview gate={gate} onExam={() => go("exam")} onLesson={() => go("lesson")} onResults={(n) => { setResultsFor(n); go("results"); }} />;

  return (
    <TooltipProvider>
      <AppBar gate={gate} />
      <Page>{body}</Page>
    </TooltipProvider>
  );
}

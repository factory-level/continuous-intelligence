import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock, Loader2, RotateCcw, XCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { cleanFeedback, kindLabel, pct, post, prUrl, type Attempt, type GateView } from "@/lib/api";
import { ErrorDetails, Prose } from "./chrome";

const duration = (a: Attempt) => {
  if (!a.startedAt || !a.submittedAt) return undefined;
  const s = Math.round((Date.parse(a.submittedAt) - Date.parse(a.startedAt)) / 1000);
  return `${Math.floor(s / 60)} min ${s % 60} s`;
};

export function Grading({ activity }: { activity?: string }) {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <Loader2 className="mx-auto size-8 animate-spin text-muted-foreground" />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Grading your exam</h1>
      <p className="mt-2 text-muted-foreground">{activity ?? "Checking your answers"}… Written answers are read by DeepTutor, so this can take a minute.</p>
    </div>
  );
}

export function Results({ gate, attempt, onBack, onRetake, onLesson, reload }: { gate: GateView; attempt: Attempt; onBack: () => void; onRetake: () => void; onLesson: () => void; reload: () => Promise<unknown> }) {
  const practice = gate.exam.practice;
  const isLatest = gate.exam.history.at(-1)?.n === attempt.n;
  const retakeReady = !!gate.exam.open && !gate.exam.open.startedAt;
  const stalled = !gate.exam.open && (gate.exam.status === "error" || gate.exam.status === "none");
  const correct = attempt.results.filter((r) => r.score >= 0.7).length;
  const time = duration(attempt);

  return (
    <div className="space-y-10">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Overview</Button>

      <section className={cn("rounded-xl border p-6 sm:p-8", attempt.passed ? "border-success/30 bg-success/5" : "bg-card shadow-sm")}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{attempt.passed ? (practice ? "Practice passed" : "You passed") : "Not passed yet"}</h1>
          {attempt.passed
            ? <Badge className="gap-1.5 bg-success text-success-foreground"><CheckCircle2 /> Passed</Badge>
            : <Badge variant="outline" className="gap-1.5 border-destructive/30 text-destructive"><XCircle /> {gate.review ? "Some concepts still open" : isLatest && gate.status === "owed" ? "Merge blocked" : "Below the pass mark"}</Badge>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{practice ? "Practice" : "Attempt"} {attempt.n}</span>
          {attempt.autoSubmitted && <Badge variant="outline" className="gap-1"><Clock /> Submitted when time ran out</Badge>}
        </div>
        <div className="mt-6 flex flex-wrap items-end gap-x-10 gap-y-4">
          <div>
            <div className="tabular text-6xl font-semibold tracking-tighter sm:text-7xl">{pct(attempt.score)}</div>
            <div className="mt-1 text-sm text-muted-foreground">You needed {pct(gate.passMark)}</div>
          </div>
          <dl className="flex gap-8 pb-2 text-sm">
            <div><dt className="text-muted-foreground">Right</dt><dd className="tabular mt-0.5 text-lg font-medium">{correct} of {attempt.results.length}</dd></div>
            {time && <div><dt className="text-muted-foreground">Time</dt><dd className="tabular mt-0.5 text-lg font-medium">{time}</dd></div>}
          </dl>
        </div>
        {stalled && isLatest && gate.status === "owed" && (
          <div className="mt-4 text-sm"><p className="text-destructive">Your retake couldn't be prepared. Try again.</p><ErrorDetails error={gate.exam.error} /></div>
        )}
        <p className="mt-6 max-w-prose">
          {attempt.passed
            ? practice ? "Nice. That's recorded in DeepTutor and pushes your next review date out."
              : gate.review ? "Every concept in this session is paid and recorded. Pull requests blocked on this review re-check by themselves." : "The check on your pull request is green. You can merge."
            : gate.review ? "Concepts you got right are paid. The ones below stay open and come back in your next session, which is being prepared now."
            : `Below are the questions you missed, with feedback.${isLatest && !stalled && !attempt.remedialError && gate.status === "owed" ? " A short lesson on them is next, then a retake with fresh questions." : ""}`}
          {attempt.shortConcepts?.length ? ` Your written answer was too short for: ${attempt.shortConcepts.join(", ")}.` : ""}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {attempt.passed && !practice && !gate.review && <Button size="lg" asChild><a href={prUrl(gate)} target="_blank" rel="noreferrer">Back to the pull request <ArrowRight /></a></Button>}
          {!attempt.passed && isLatest && gate.status === "owed" && stalled && (
            <Button size="lg" onClick={() => post("exam").then(reload)}><RotateCcw /> Prepare the retake</Button>
          )}
          {!attempt.passed && isLatest && gate.status === "owed" && !stalled && (
            <Button size="lg" onClick={onRetake} disabled={!retakeReady}>
              {retakeReady ? <RotateCcw /> : <Loader2 className="animate-spin" />}{retakeReady ? "Start the retake" : (gate.exam.activity ?? "Preparing your retake") + "…"}
            </Button>
          )}
          {!attempt.passed && <Button size="lg" variant="outline" onClick={onLesson}><BookOpen /> Full lesson</Button>}
        </div>
      </section>

      {!attempt.passed && (
        <section>
          <h2 className="text-lg font-semibold tracking-tight">What you missed</h2>
          {attempt.remedialHtml
            ? <Prose lesson className="mt-4" html={attempt.remedialHtml} />
            : attempt.remedialError || !isLatest || gate.exam.open || stalled
            ? <p className="mt-3 text-sm text-muted-foreground">The lesson on what you missed couldn't be written this time. The feedback below covers each question, and the full lesson is still available.</p>
            : <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> DeepTutor is writing a short lesson on the questions you missed…</p>}
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold tracking-tight">Question by question</h2>
        <Accordion type="multiple" defaultValue={attempt.results.map((r, n) => (r.score < 0.7 ? `q${n}` : "")).filter(Boolean)} className="mt-4 rounded-xl border px-4">
          {attempt.results.map((r, n) => {
            const ok = r.score >= 0.7;
            return (
              <AccordionItem key={n} value={`q${n}`}>
                <AccordionTrigger className="min-w-0 gap-3 hover:no-underline">
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    {ok ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <XCircle className="size-4 shrink-0 text-destructive" />}
                    <span className="tabular w-5 text-muted-foreground">{n + 1}</span>
                    <span className="min-w-0"><span className="line-clamp-2">{r.conceptTitle}<span className="hidden text-muted-foreground sm:inline"> · {kindLabel[r.kind]}</span></span><span className="block text-xs text-muted-foreground sm:hidden">{kindLabel[r.kind]}</span></span>
                  </span>
                  <span className={cn("tabular text-sm", ok ? "text-success" : "text-destructive")}>{pct(r.score)}</span>
                </AccordionTrigger>
                <AccordionContent className="space-y-4 pb-5">
                  <Prose html={r.promptHtml} className="text-sm" />
                  <div className="rounded-lg border bg-muted/40 p-4">
                    <div className="text-xs font-medium text-muted-foreground">Your answer</div>
                    <p className={cn("mt-1 whitespace-pre-wrap", r.kind === "debug" && "font-mono text-sm")}>{r.answer?.trim() ? r.answer.replace(/`/g, "") : <span className="text-muted-foreground italic">No answer</span>}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Feedback</div>
                    <p className="mt-1 leading-relaxed">{cleanFeedback(r.feedback)}</p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </section>
    </div>
  );
}

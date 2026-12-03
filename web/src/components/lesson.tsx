import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { post, type GateView } from "@/lib/api";
import { ErrorDetails, Prose } from "./chrome";

export function Lesson({ gate, reload, onBack, onExam }: { gate: GateView; reload: () => Promise<unknown>; onBack: () => void; onExam: () => void }) {
  const c = gate.course;
  // Opening the lesson asks DeepTutor to write it (once).
  useEffect(() => { if (c.status === "none") void post("course").then(reload); }, [c.status, reload]);
  const examLabel = gate.status === "owed" ? "I'm ready for the exam" : "Practice exam";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Overview</Button>
        {c.status === "ready" && <Button size="sm" onClick={onExam}>{examLabel} <ArrowRight /></Button>}
      </div>
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl"><BookOpen className="size-6" /> Lesson</h1>
        <p className="mt-2 max-w-prose text-muted-foreground">Written from your diff by DeepTutor, covering {gate.status === "owed" ? "the ideas you haven't been tested on" : "this pull request's ideas"}. Optional: you can go straight to the exam.</p>
      </div>

      {(c.status === "none" || c.status === "generating") && (
        <div className="space-y-6 rounded-xl border p-6">
          <div className="flex items-center gap-2 font-medium"><Loader2 className="size-4 animate-spin" /> DeepTutor is writing your lesson…</div>
          <p className="text-sm text-muted-foreground">This usually takes a minute or two. You can leave this page open, or start the exam now.</p>
          <div className="space-y-3"><Skeleton className="h-6 w-2/5" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-4/5" /></div>
          <div className="space-y-3"><Skeleton className="h-6 w-1/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></div>
        </div>
      )}
      {c.status === "error" && (
        <Alert variant="destructive"><AlertTitle>The lesson couldn't be written</AlertTitle>
          <AlertDescription><p>Something stopped DeepTutor from writing it. Try again in a moment.</p><ErrorDetails error={c.error} /><Button className="mt-3" size="sm" variant="outline" onClick={() => post("course").then(reload)}>Try again</Button></AlertDescription></Alert>
      )}
      {c.status === "ready" && (
        <>
          {c.lessons.map((l, i) => (
            <article key={i} className="border-t pt-8 first-of-type:border-t-0 first-of-type:pt-0">
              <h2 className="text-xl font-semibold tracking-tight">{l.title}</h2>
              <Prose lesson className="mt-4" html={l.html} />
            </article>
          ))}
          <div className="flex flex-col gap-3 border-t pt-8 sm:flex-row sm:items-center sm:justify-between">
            {gate.deeptutor
              ? <a className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" href={gate.deeptutor} target="_blank" rel="noreferrer">Keep learning in DeepTutor <ExternalLink className="size-3.5" /></a>
              : <span />}
            <Button size="lg" onClick={onExam}>{examLabel} <ArrowRight /></Button>
          </div>
        </>
      )}
    </div>
  );
}

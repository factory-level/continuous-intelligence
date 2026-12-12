import { AlertTriangle, ArrowRight, BookOpen, CalendarClock, CheckCircle2, CircleDashed, Clock, History, Loader2, RefreshCcw, Snowflake, XCircle } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { lastDayBefore, pct, post, shortDate, type GateView } from "@/lib/api";
import { ErrorDetails } from "./chrome";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The weekly review page: what is owed on this learning project, when it is due, and the session's exam. */
export function ReviewOverview({ gate, onExam, onLesson, onResults, reload }:
  { gate: GateView; onExam: () => void; onLesson: () => void; onResults: (n: number) => void; reload: () => unknown }) {
  const r = gate.review!;
  const [err, setErr] = useState<string | null>(null);
  const [freezing, setFreezing] = useState(false);
  const session = gate.concepts.filter((c) => c.owed);
  const preparing = gate.exam.status === "generating";
  const freeze = async () => {
    setFreezing(true); setErr(null);
    try { await post("freeze"); await reload(); } catch (e) { setErr((e as Error).message); } finally { setFreezing(false); }
  };

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">Weekly review: {r.project}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <span>@{r.learner}</span>
          <span>Reviews on {WEEKDAYS[r.reviewDay]}s ({r.timezone})</span>
          {gate.level !== "exempt" && <Badge variant="outline">{gate.level[0].toUpperCase() + gate.level.slice(1)} level</Badge>}
        </div>
      </div>

      <section className={`rounded-xl border p-6 sm:p-8 ${r.blocked ? "bg-card shadow-sm" : r.open ? "bg-card" : "border-success/30 bg-success/5"}`}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {r.blocked ? "Your review is overdue" : r.open ? `${r.open} concept${r.open === 1 ? "" : "s"} to review` : "All paid up"}
          </h2>
          {r.blocked
            ? <Badge variant="outline" className="gap-1.5 border-destructive/30 text-destructive"><XCircle /> Merges blocked in {r.project}</Badge>
            : <Badge className="gap-1.5 bg-success text-success-foreground"><CheckCircle2 /> Merges open</Badge>}
        </div>
        <p className="mt-2 max-w-prose text-muted-foreground">
          {r.blocked
            ? r.overdue
              ? `${r.overdue} concept${r.overdue === 1 ? " is" : "s are"} past due and the grace period. Pass them and pull requests in ${r.project} unblock by themselves.`
              : `${r.open} concepts are open, more than the cap of ${r.maxDebt}. Bring it to ${r.maxDebt} or fewer to unblock.`
            : r.open && r.nextDue
              ? `Open debt ${r.open}/${r.maxDebt}; ${r.dueSoon} due ${shortDate(r.nextDue)}${r.blocksAt ? `, blocking after ${lastDayBefore(r.blocksAt, r.timezone)} if unpaid` : ""}.`
              : "Nothing is owed on this project. New concepts from your pull requests land here."}
        </p>
        {session.length > 0 && (
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button size="lg" onClick={onExam} disabled={preparing && !gate.exam.open}>
              {preparing && !gate.exam.open ? <Loader2 className="animate-spin" /> : null}
              {gate.exam.open?.startedAt ? "Resume the review" : preparing ? (gate.exam.activity ?? "Preparing your review") + "…" : `Start this session (${session.length})`}
              {!preparing && <ArrowRight />}
            </Button>
            <Button size="lg" variant="outline" onClick={onLesson}><BookOpen /> Read the lessons first</Button>
          </div>
        )}
        {gate.exam.status === "error" && <div className="mt-4 text-sm"><p className="text-destructive">The review couldn't be prepared. Try again.</p><ErrorDetails error={gate.exam.error} /></div>}
      </section>

      {session.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">This session</h2>
            <span className="text-sm text-muted-foreground">{session.length} topic{session.length === 1 ? "" : "s"} · about {gate.timeLimitMin} min</span>
          </div>
          <ul className="mt-4 divide-y rounded-xl border">
            {session.map((t) => {
              const item = r.items.find((i) => i.concept === t.id);
              const recheck = r.rechecks.includes(t.id);
              return (
                <li key={t.id} className="flex gap-3 p-4">
                  {recheck ? <RefreshCcw className="mt-0.5 size-4 shrink-0 text-warning" /> : item?.overdue ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" /> : <CircleDashed className="mt-0.5 size-4 shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-medium">{t.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {recheck ? "Spaced re-check" : item ? `${item.repo}#${item.pr} · due ${shortDate(item.dueDate)}${item.overdue ? " · overdue" : ""}${item.attempts ? ` · ${item.attempts} earlier session${item.attempts === 1 ? "" : "s"}` : ""}` : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{t.summary.replace(/`/g, "")}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          {r.open > session.filter((t) => !r.rechecks.includes(t.id)).length && (
            <p className="mt-3 text-sm text-muted-foreground">{r.open - session.filter((t) => !r.rechecks.includes(t.id)).length} more open concept(s) come in later sessions, oldest first.</p>
          )}
        </section>
      )}

      {r.open > 0 && (
        <section className="rounded-xl border p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium"><Snowflake className="size-4" /> Freezes: {r.freezes} left</div>
            <Button variant="outline" size="sm" onClick={freeze} disabled={freezing || r.freezes < 1}>
              {freezing ? <Loader2 className="animate-spin" /> : <CalendarClock />} Push every due date back a week
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">You earn one every four weeks and can bank a few. Use one for a busy week; it's recorded.
            {r.freezesUsed.length ? ` Used ${r.freezesUsed.length}, last on ${new Date(r.freezesUsed.at(-1)!.at).toLocaleDateString()}.` : ""}</p>
          {err && <Alert variant="destructive" className="mt-3"><AlertTriangle /><AlertTitle>Couldn't freeze</AlertTitle><AlertDescription>{err}</AlertDescription></Alert>}
        </section>
      )}

      {gate.exam.history.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><History className="size-4" /> Past sessions</h2>
          <ul className="mt-4 divide-y rounded-xl border">
            {[...gate.exam.history].reverse().map((a) => (
              <li key={a.n}><button type="button" onClick={() => onResults(a.n)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/50">
                {a.passed ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-destructive" />}
                <span className="font-medium">Session {a.n}</span>
                <span className="tabular text-muted-foreground">{pct(a.score)}</span>
                {a.autoSubmitted && <Badge variant="outline" className="gap-1"><Clock /> Time ran out</Badge>}
                <span className="ml-auto text-muted-foreground">{a.passed ? "All paid" : "Some still open"} · See results</span>
              </button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

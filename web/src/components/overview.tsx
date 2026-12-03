import { AlertTriangle, ArrowRight, BookOpen, CheckCircle2, ChevronDown, CircleDashed, Clock, History, Info, Loader2, RefreshCcw, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { pct, prUrl, type GateView, type Topic } from "@/lib/api";
import { ErrorDetails, PrHeading } from "./chrome";

function topicStatus(t: Topic, gate: GateView): { label: string; tone: "todo" | "done" | "info" | "muted" } {
  if (!t.required) return { label: "Not part of this exam", tone: "muted" };
  if (t.passedHere) return { label: "Passed in this PR", tone: "done" };
  if (t.owed) return { label: t.lapsed ? "Needs a re-test" : "New to you", tone: "todo" };
  if (t.known) return { label: t.refresher ? "Proven · refresher due" : `Proven in ${t.where?.split("#")[0] ?? "another repo"}`, tone: t.refresher ? "info" : "done" };
  return { label: gate.status === "passed" ? "Passed in this PR" : "Proven", tone: "done" };
}

const toneIcon = { todo: CircleDashed, done: CheckCircle2, info: RefreshCcw, muted: Info } as const;
const toneClass = { todo: "text-foreground", done: "text-success", info: "text-warning", muted: "text-muted-foreground" } as const;

function Hero({ gate, onExam, onLesson }: { gate: GateView; onExam: () => void; onLesson: () => void }) {
  const owed = gate.concepts.filter((c) => c.owed);
  const last = gate.exam.history.at(-1);
  if (gate.status === "analyzing") return (
    <section className="rounded-xl border bg-muted/40 p-6 sm:p-8">
      <div className="flex items-center gap-3 text-lg font-medium"><Loader2 className="size-5 animate-spin" /> Reading your changes…</div>
      <p className="mt-2 text-muted-foreground">Working out which ideas this pull request depends on. This takes about a minute.</p>
    </section>
  );
  if (gate.status === "owed") return (
    <section className="rounded-xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Take a short exam to merge</h2>
        <Badge variant="outline" className="gap-1.5 border-destructive/30 text-destructive"><XCircle /> Merge blocked</Badge>
      </div>
      <p className="mt-2 max-w-prose text-muted-foreground">
        This pull request uses {owed.length === 1 ? "one idea" : `${owed.length} ideas`} you haven't been tested on yet.
        Pass a {gate.timeLimitMin}-minute exam and the check turns green.{gate.exam.history.length ? ` You've had ${gate.exam.history.length} attempt${gate.exam.history.length === 1 ? "" : "s"} so far${last ? ` (last: ${pct(last.score)})` : ""}.` : ""}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button size="lg" onClick={onExam}>{gate.exam.open?.startedAt ? "Resume exam" : gate.exam.history.length ? "Go to the retake" : "Start the exam"} <ArrowRight /></Button>
        <Button size="lg" variant="outline" onClick={onLesson}><BookOpen /> Read the lesson first</Button>
      </div>
    </section>
  );
  if (gate.status === "passed" || gate.status === "satisfied") return (
    <section className="rounded-xl border border-success/30 bg-success/5 p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{gate.status === "passed" ? `You passed${last?.passed ? ` with ${pct(last.score)}` : ""}` : "Nothing new to learn"}</h2>
        <Badge className="gap-1.5 bg-success text-success-foreground"><CheckCircle2 /> Ready to merge</Badge>
      </div>
      <p className="mt-2 max-w-prose text-muted-foreground">
        {gate.status === "passed"
          ? "The check on this pull request is green. What you proved is saved, so later pull requests won't ask about it again."
          : "You've already proven every idea this pull request depends on, so the check is green. A practice exam is optional."}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button size="lg" asChild><a href={prUrl(gate)} target="_blank" rel="noreferrer">Back to the pull request <ArrowRight /></a></Button>
        <Button size="lg" variant="outline" onClick={onExam}>{gate.status === "passed" ? "See your results" : "Practice exam"}</Button>
      </div>
    </section>
  );
  return null;
}

export function Overview({ gate, onExam, onLesson, onResults }: { gate: GateView; onExam: () => void; onLesson: () => void; onResults: (n: number) => void }) {
  const required = gate.concepts.filter((c) => c.required);
  const extra = gate.concepts.filter((c) => !c.required);
  return (
    <div className="space-y-10">
      <PrHeading gate={gate} />
      <StateAlerts gate={gate} />
      <Hero gate={gate} onExam={onExam} onLesson={onLesson} />

      {required.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">What this exam covers</h2>
            <span className="text-sm text-muted-foreground">{required.length} topic{required.length === 1 ? "" : "s"}</span>
          </div>
          <ul className="mt-4 divide-y rounded-xl border">
            {required.map((t) => <TopicRow key={t.id} t={t} gate={gate} />)}
          </ul>
          {extra.length > 0 && (
            <p className="mt-3 text-sm text-muted-foreground">
              Also in this change, but not tested at the {gate.level} level: {extra.map((t) => t.title).join(", ")}.
            </p>
          )}
        </section>
      )}

      {gate.exam.history.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><History className="size-4" /> Attempts</h2>
          <ul className="mt-4 divide-y rounded-xl border">
            {[...gate.exam.history].reverse().map((a) => (
              <li key={a.n}><button type="button" onClick={() => onResults(a.n)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/50">
                {a.passed ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-destructive" />}
                <span className="font-medium">Attempt {a.n}</span>
                <span className="tabular text-muted-foreground">{pct(a.score)}</span>
                {a.autoSubmitted && <Badge variant="outline" className="gap-1"><Clock /> Time ran out</Badge>}
                <span className="ml-auto text-muted-foreground">{a.passed ? "Passed" : "Not yet"} · See results</span>
              </button></li>
            ))}
          </ul>
        </section>
      )}

      <Details gate={gate} />
    </div>
  );
}

function TopicRow({ t, gate }: { t: Topic; gate: GateView }) {
  const s = topicStatus(t, gate);
  const Icon = toneIcon[s.tone];
  return (
    <li className="flex gap-3 p-4">
      <Icon className={`mt-0.5 size-4 shrink-0 ${toneClass[s.tone]}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium">{t.title}</span>
          <span className={`text-xs ${s.tone === "todo" ? "font-medium" : ""} ${toneClass[s.tone]}`}>{s.label}</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t.summary.replace(/`/g, "")}</p>
      </div>
    </li>
  );
}

export function StateAlerts({ gate }: { gate: GateView }) {
  return (
    <>
      {gate.status === "superseded" && (
        <Alert variant="destructive"><AlertTriangle /><AlertTitle>A newer commit was pushed</AlertTitle>
          <AlertDescription>This page is for an older commit. Open the check on the pull request's latest commit.</AlertDescription></Alert>
      )}
      {gate.status === "not_applicable" && (
        <Alert><Info /><AlertTitle>No exam needed</AlertTitle><AlertDescription>
          <p>{(gate.reason ?? "").replace(/^No exam needed: (.)/, (_, c: string) => c.toUpperCase())}</p>
          {gate.scope.skipped.length > 0 && (gate.scope.paths.length > 0 || gate.scope.ignorePaths.length > 0) && (
            <p>Examined paths: <code className="font-mono text-xs text-foreground">{gate.scope.paths.length ? gate.scope.paths.join(", ") : "any file"}</code>
              {gate.scope.ignorePaths.length > 0 && <> except <code className="font-mono text-xs text-foreground">{gate.scope.ignorePaths.join(", ")}</code></>}.</p>
          )}
          <p>This check won't block the merge.</p>
        </AlertDescription></Alert>
      )}
      {gate.status === "not_applicable" && (
        <Button size="lg" asChild><a href={prUrl(gate)} target="_blank" rel="noreferrer">Back to the pull request <ArrowRight /></a></Button>
      )}
      {gate.status === "error" && (
        <Alert variant="destructive"><AlertTriangle /><AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription><p>The check couldn't finish reading this pull request. Click <strong>Re-evaluate</strong> on the check in GitHub to try again.</p><ErrorDetails error={gate.error} /></AlertDescription></Alert>
      )}
    </>
  );
}

function Details({ gate }: { gate: GateView }) {
  if (!gate.concepts.length) return null;
  return (
    <Collapsible>
      <Separator />
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="mt-3 text-muted-foreground"><ChevronDown /> Details</Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-3 px-3 text-sm text-muted-foreground">
        <p>Level <strong className="text-foreground">{gate.level}</strong>: {gate.levelDescription.toLowerCase()} (set by {gate.levelReason}). Score needed: {pct(gate.passMark)}. Written answers: at least {gate.minChars} characters.</p>
        <ul className="space-y-1">
          {gate.concepts.map((c) => (
            <li key={c.id} className="flex flex-wrap gap-x-2"><code className="font-mono text-xs">{c.id}</code>
              <span>{c.required ? (c.owed ? "owed" : c.known ? `known at ${c.knownLevel} (${c.where})` : "passed here") : "beyond this level's topics"}</span></li>
          ))}
        </ul>
        {(gate.scope.paths.length > 0 || gate.scope.ignorePaths.length > 0) && (
          <p>Examined paths: <code className="font-mono text-xs text-foreground">{gate.scope.paths.length ? gate.scope.paths.join(", ") : "any file"}</code>
            {gate.scope.ignorePaths.length > 0 && <> except <code className="font-mono text-xs text-foreground">{gate.scope.ignorePaths.join(", ")}</code></>}
            {gate.scope.skipped.length > 0 && <>. Not part of this exam: {gate.scope.skipped.join(", ")}</>}.</p>
        )}
        {gate.learnerLink && <p><a className="underline underline-offset-4 hover:text-foreground" href={gate.learnerLink} target="_blank" rel="noreferrer">Your learning record in DeepTutor</a></p>}
        {gate.localhost && <p>These pages are served from this computer and only open here.</p>}
      </CollapsibleContent>
    </Collapsible>
  );
}

import { ArrowLeft, CheckCircle2, Clock, FileText, ListChecks, Loader2, RotateCcw, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorDetails } from "./chrome";
import { kindLabel, pct, post, type GateView, type Kind } from "@/lib/api";

/** The exam's start screen: what's on it, the clock, what passing takes. Questions are prepared in the background. */
export function Rules({ gate, reload, onBack }: { gate: GateView; reload: () => Promise<unknown>; onBack: () => void }) {
  const e = gate.exam;
  const open = e.open;
  const practice = gate.status !== "owed";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open && (e.status === "none" || e.status === "ready")) void post("exam").then(reload).catch((x) => setErr(x.message));
  }, [open, e.status, reload]);

  const begin = async () => {
    if (!open) return;
    setBusy(true);
    try { await post("begin", { attempt: open.n }); await reload(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  const topics = open?.topics ?? gate.concepts.filter((c) => (practice ? c.required : c.owed)).map((c) => c.title);
  const kinds = open ? (Object.entries(open.kinds) as [Kind, number][]) : [];
  const retake = gate.exam.history.length > 0 && !practice;

  return (
    <div className="space-y-8">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Overview</Button>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{practice ? "Practice exam" : retake ? `Retake · attempt ${open?.n ?? gate.exam.history.length + 1}` : "Exam"}</h1>
        <p className="mt-2 max-w-prose text-muted-foreground">
          {practice ? "Your check is already green. This doesn't change it; it refreshes what you know." : retake ? "Fresh questions on the same topics." : "Questions written from your own diff."}
        </p>
      </div>

      <dl className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
        <Fact icon={Clock} label="Time limit" value={`${gate.timeLimitMin} minutes`} note="Submits itself when time runs out" />
        <Fact icon={ListChecks} label="Questions" value={open ? `${open.count}` : "…"} note={open ? kinds.map(([k, n]) => `${n} ${kindLabel[k].toLowerCase()}`).join(" · ") : "Being written now"} />
        <Fact icon={Target} label="To pass" value={pct(gate.passMark)} note={`Written answers: ${gate.minChars}+ characters`} />
      </dl>

      <section className="space-y-3">
        <h2 className="font-semibold">Topics</h2>
        <ul className="space-y-2">{topics.map((t) => <li key={t} className="flex items-center gap-2 text-sm"><FileText className="size-4 text-muted-foreground" />{t}</li>)}</ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">How it works</h2>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />One question at a time. Move back and forth freely and flag questions to revisit.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />Your answers save as you go. If the time runs out, what you've written is graded.</li>
          <li className="flex gap-2"><RotateCcw className="mt-0.5 size-4 shrink-0" />Don't pass? You get a short lesson on what you missed, then a retake with new questions.</li>
        </ul>
      </section>

      {(err || e.status === "error") && (
        <Alert variant="destructive"><AlertTitle>The exam couldn't be prepared</AlertTitle>
          <AlertDescription><p>Something stopped the questions from being written. Try again in a moment.</p><ErrorDetails error={err ?? e.error} /><Button className="mt-3" size="sm" variant="outline" onClick={() => { setErr(null); void post("exam").then(reload); }}>Try again</Button></AlertDescription></Alert>
      )}

      <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {open ? <>The {gate.timeLimitMin}-minute timer starts when you press <strong className="text-foreground">Begin</strong>.</>
            : <span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" />{e.activity ?? "Preparing your questions"}… about a minute.</span>}
        </p>
        <Button size="lg" disabled={!open || busy} onClick={begin} className="sm:min-w-40">
          {busy ? <Loader2 className="animate-spin" /> : null}{open ? "Begin" : "Preparing…"}
        </Button>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, label, value, note }: { icon: typeof Clock; label: string; value: string; note: string }) {
  return (
    <div className="bg-card p-5">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" />{label}</dt>
      <dd className="tabular mt-2 text-2xl font-semibold tracking-tight">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}

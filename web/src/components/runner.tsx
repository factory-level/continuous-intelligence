import { AlertTriangle, ArrowLeft, ArrowRight, Check, Clock, Flag, Loader2, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { kindLabel, post, type GateView, type OpenAttempt } from "@/lib/api";
import { Prose } from "./chrome";

type Answers = Record<string, string | number>;
const store = (k: string) => ({
  get: <T,>(d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } },
  set: (v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
});

function useCountdown(deadline: string | undefined, skew: number) {
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now() + skew), 250); return () => window.clearInterval(t); }, [skew]);
  return deadline ? Math.max(0, Date.parse(deadline) - now) : 0;
}
const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function Runner({ gate, attempt, skew, reload }: { gate: GateView; attempt: OpenAttempt; skew: number; reload: () => Promise<unknown> }) {
  const qs = attempt.questions;
  const key = `ci:${gate.id}:a${attempt.n}`;
  const [answers, setAnswers] = useState<Answers>(() => ({ ...attempt.draft, ...store(`${key}:answers`).get<Answers>({}) }));
  const [flags, setFlags] = useState<string[]>(() => store(`${key}:flags`).get<string[]>([]));
  const [i, setI] = useState(() => store(`${key}:i`).get(0));
  const [reviewing, setReviewing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submitting, setSubmitting] = useState(false);
  const left = useCountdown(attempt.deadline, skew);
  const q = qs[Math.min(i, qs.length - 1)];

  const answered = useCallback((id: string) => {
    const v = answers[id];
    return typeof v === "number" || (typeof v === "string" && v.trim().length > 0);
  }, [answers]);
  const done = useMemo(() => qs.filter((x) => answered(x.id)).length, [qs, answered]);

  // Autosave: locally at once, to the server shortly after typing stops (what's graded if time runs out).
  const saveTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    store(`${key}:answers`).set(answers);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      setSaving("saving");
      post("answers", { attempt: attempt.n, answers }).then(() => setSaving("saved")).catch(() => setSaving("error"));
    }, 600);
    return () => window.clearTimeout(saveTimer.current);
  }, [answers, attempt.n, key]);
  useEffect(() => store(`${key}:flags`).set(flags), [flags, key]);
  useEffect(() => store(`${key}:i`).set(i), [i, key]);

  // Time's up: the server grades the saved answers; just follow along.
  useEffect(() => { if (attempt.deadline && left === 0) { const t = window.setTimeout(reload, 1200); return () => window.clearTimeout(t); } }, [left, attempt.deadline, reload]);

  const go = (n: number) => { setReviewing(false); setI(Math.max(0, Math.min(qs.length - 1, n))); window.scrollTo({ top: 0 }); };
  const next = () => (i >= qs.length - 1 ? setReviewing(true) : go(i + 1));
  const set = (v: string | number) => setAnswers((a) => ({ ...a, [q.id]: v }));
  const toggleFlag = () => setFlags((f) => (f.includes(q.id) ? f.filter((x) => x !== q.id) : [...f, q.id]));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (reviewing || confirm || (e.target as HTMLElement).closest("textarea, input")) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (q.kind === "mcq" && /^[1-9]$/.test(e.key) && Number(e.key) <= (q.choices?.length ?? 0)) set(Number(e.key) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const submit = async () => {
    setSubmitting(true);
    try { await post("submit", { attempt: attempt.n, answers }); } catch { /* time ran out: the server grades the saved draft */ }
    await reload();
  };

  const warn = left < 30_000 ? "destructive" : left < 120_000 ? "warning" : "normal";
  const unanswered = qs.length - done;

  if (left === 0 && attempt.deadline) return (
    <div className="mx-auto max-w-md py-24 text-center">
      <Clock className="mx-auto size-8 text-destructive" />
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Time's up</h1>
      <p className="mt-2 text-muted-foreground">Your saved answers have been submitted and are being graded.</p>
      <Loader2 className="mx-auto mt-6 size-5 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="pb-28">
      {/* Exam bar: where you are and how long is left. */}
      <div className="sticky top-14 z-20 -mx-4 border-b bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate font-medium">{reviewing ? "Review your answers" : `Question ${i + 1} of ${qs.length}`}</span>
              <span className="tabular shrink-0 text-muted-foreground">{done}/{qs.length} answered</span>
            </div>
            <Progress className="mt-2" value={(done / qs.length) * 100} />
          </div>
          <div role="timer" aria-live={warn === "normal" ? "off" : "polite"} aria-label={`${clock(left)} left`}
            className={cn("tabular flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-lg font-medium transition-colors",
              warn === "warning" && "border-warning/50 bg-warning/10 text-warning", warn === "destructive" && "animate-pulse border-destructive/50 bg-destructive/10 text-destructive")}>
            <Clock className="size-4" />{clock(left)}
          </div>
        </div>
        <Navigator qs={qs} cur={reviewing ? -1 : i} answered={answered} flags={flags} onGo={go} />
      </div>

      {reviewing ? (
        <section className="mt-8 space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Before you submit</h1>
            <p className="mt-2 text-muted-foreground">{unanswered ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} unanswered.` : "Every question has an answer."} {flags.length ? `${flags.length} flagged for review.` : ""}</p>
          </div>
          <ol className="divide-y rounded-xl border">
            {qs.map((x, n) => (
              <li key={x.id}>
                <button type="button" onClick={() => go(n)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/50">
                  <span className="tabular w-6 text-muted-foreground">{n + 1}</span>
                  <span className="min-w-0 flex-1"><span className="line-clamp-2">{x.conceptTitle}</span><span className="block text-xs text-muted-foreground sm:hidden">{kindLabel[x.kind]}</span></span><span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">{kindLabel[x.kind]}</span>
                  {flags.includes(x.id) && <Flag className="size-4 text-warning" />}
                  {answered(x.id) ? <Badge variant="secondary" className="gap-1"><Check />Answered</Badge> : <Badge variant="outline" className="text-destructive">Unanswered</Badge>}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section className="mt-8" aria-labelledby="q-title">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{q.conceptTitle}</span><span aria-hidden>·</span><span>{kindLabel[q.kind]}</span>
          </div>
          <h1 id="q-title" className="sr-only">Question {i + 1}</h1>
          <Prose className="mt-3 prose-p:text-base sm:prose-p:text-lg prose-p:leading-relaxed prose-p:text-foreground" html={q.promptHtml} />

          {q.kind === "mcq" ? (
            <RadioGroup className="mt-6 gap-3" value={answers[q.id] === undefined ? "" : String(answers[q.id])} onValueChange={(v) => set(Number(v))}>
              {(q.choices ?? []).map((c, n) => {
                const on = answers[q.id] === n;
                return (
                  <label key={n} htmlFor={`${q.id}-${n}`}
                    className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:bg-muted/50", on && "border-foreground bg-muted/60 ring-1 ring-foreground")}>
                    <RadioGroupItem id={`${q.id}-${n}`} value={String(n)} className="mt-0.5" />
                    <span className="flex-1 leading-relaxed">{c.replace(/`/g, "")}</span>
                    <kbd className="hidden rounded border px-1.5 font-mono text-xs text-muted-foreground sm:inline">{n + 1}</kbd>
                  </label>
                );
              })}
            </RadioGroup>
          ) : (
            <div className="mt-6">
              <Textarea value={String(answers[q.id] ?? "")} onChange={(e) => set(e.target.value)} rows={q.kind === "debug" ? 12 : 8}
                placeholder={q.kind === "debug" ? "What's wrong, why, and how you'd fix it…" : "Explain in your own words…"}
                className={cn("min-h-48 text-base leading-relaxed", q.kind === "debug" && "font-mono text-sm")} aria-describedby="chars" />
              <CharCount id="chars" n={String(answers[q.id] ?? "").trim().length} min={gate.minChars} />
            </div>
          )}
        </section>
      )}

      {/* Footer controls stay put so the hands don't hunt. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6">
          {reviewing ? (
            <>
              <Button variant="outline" onClick={() => go(qs.length - 1)}><ArrowLeft /> Back</Button>
              <SaveState s={saving} />
              <Button className="ml-auto" size="lg" onClick={() => (unanswered ? setConfirm(true) : submit())} disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" /> : <Send />} Submit exam
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous question"><ArrowLeft /><span className="hidden sm:inline">Back</span></Button>
              <Button variant={flags.includes(q.id) ? "secondary" : "ghost"} onClick={toggleFlag} aria-pressed={flags.includes(q.id)}>
                <Flag className={cn(flags.includes(q.id) && "fill-warning text-warning")} /><span className="hidden sm:inline">{flags.includes(q.id) ? "Flagged" : "Flag"}</span>
              </Button>
              <SaveState s={saving} />
              <Button className="ml-auto" size="lg" onClick={next}>{i >= qs.length - 1 ? "Review answers" : "Next"} <ArrowRight /></Button>
            </>
          )}
        </div>
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit with {unanswered} unanswered?</AlertDialogTitle>
            <AlertDialogDescription>Unanswered questions score zero. You still have {clock(left)} left.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep working</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Submit anyway</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Navigator({ qs, cur, answered, flags, onGo }: { qs: OpenAttempt["questions"]; cur: number; answered: (id: string) => boolean; flags: string[]; onGo: (n: number) => void }) {
  return (
    <nav aria-label="Questions" className="mt-3 flex flex-wrap gap-1.5">
      {qs.map((x, n) => (
        <button key={x.id} type="button" onClick={() => onGo(n)} aria-current={n === cur ? "step" : undefined}
          aria-label={`Question ${n + 1}${answered(x.id) ? ", answered" : ""}${flags.includes(x.id) ? ", flagged" : ""}`}
          className={cn("tabular relative grid size-8 place-items-center rounded-md border text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            answered(x.id) ? "border-transparent bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted",
            n === cur && "border-foreground bg-foreground text-background hover:bg-foreground")}>
          {n + 1}
          {flags.includes(x.id) && <span className="absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-background bg-warning" />}
        </button>
      ))}
    </nav>
  );
}

function CharCount({ id, n, min }: { id: string; n: number; min: number }) {
  const ok = n >= min;
  return (
    <p id={id} className={cn("tabular mt-2 flex items-center gap-1.5 text-sm", ok ? "text-success" : "text-muted-foreground")}>
      {ok ? <Check className="size-4" /> : null}{n} / {min} characters{ok ? "" : " minimum"}
    </p>
  );
}

function SaveState({ s }: { s: "idle" | "saving" | "saved" | "error" }) {
  if (s === "idle") return null;
  return (
    <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex" aria-live="polite">
      {s === "saving" ? <><Loader2 className="size-3 animate-spin" /> Saving</> : s === "saved" ? <><Check className="size-3" /> Saved</> : <><AlertTriangle className="size-3 text-warning" /> Saved on this device only</>}
    </span>
  );
}

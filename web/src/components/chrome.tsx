import { ChevronDown, ExternalLink, GitPullRequest, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { prUrl, type GateView } from "@/lib/api";

/** Thin app bar: product mark, the PR it gates, and a way back to GitHub. */
export function AppBar({ gate, right }: { gate?: GateView | null; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2 font-medium">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground"><ShieldCheck className="size-4" /></span>
          <span className="hidden sm:inline">continuous-intelligence</span>
        </div>
        {gate?.review && (
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <span className="text-border">/</span><span className="truncate">Weekly review · {gate.review.project}</span>
          </span>
        )}
        {gate && !gate.review && (
          <a href={prUrl(gate)} target="_blank" rel="noreferrer"
            className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <span className="text-border">/</span>
            <GitPullRequest className="size-3.5 shrink-0" />
            <span className="truncate">{gate.repo}</span>
            <span className="tabular shrink-0">#{gate.pr}</span>
          </a>
        )}
        <div className="ml-auto flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}

export function PrHeading({ gate }: { gate: GateView }) {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{gate.title || "Pull request"}</h1>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
        <span>@{gate.author}</span>
        <span className="font-mono text-xs">{gate.headSha.slice(0, 7)}</span>
        {gate.level !== "exempt" && gate.status !== "not_applicable" && <Badge variant="outline">{gate.level[0].toUpperCase() + gate.level.slice(1)} exam</Badge>}
        <a href={prUrl(gate)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-foreground">
          Open on GitHub <ExternalLink className="size-3" />
        </a>
      </div>
    </div>
  );
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <main className={`mx-auto w-full ${wide ? "max-w-5xl" : "max-w-3xl"} px-4 py-8 sm:px-6 sm:py-12`}>{children}</main>;
}

/** Lesson and question bodies are server-rendered Markdown. */
export function Prose({ html, className = "", lesson }: { html: string; className?: string; lesson?: boolean }) {
  // Lesson headings sit below the page's own section headings.
  const size = lesson ? "prose-h1:text-xl prose-h2:text-lg prose-h3:text-base" : "";
  return (
    <div className={`${size} prose prose-neutral max-w-none dark:prose-invert prose-pre:bg-muted prose-pre:text-foreground prose-code:before:content-none prose-code:after:content-none prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-normal prose-pre:prose-code:bg-transparent prose-pre:prose-code:p-0 prose-headings:tracking-tight ${className}`}
      dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/** A plain sentence for the person; the raw error, for whoever debugs it, one click away. */
export function ErrorDetails({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <Collapsible className="mt-2">
      <CollapsibleTrigger className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ChevronDown className="size-3" /> Details</CollapsibleTrigger>
      <CollapsibleContent className="mt-1 font-mono text-xs break-words text-muted-foreground">{error}</CollapsibleContent>
    </Collapsible>
  );
}

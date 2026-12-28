/** Wires the App for its two modes: live (DeepTutor + your Claude subscription) and offline (deterministic, for tests). */
import { getProvider } from "../providers/index.js";
import { deepTutorProvider } from "../providers/deeptutor.js";
import { offlineProvider } from "../providers/offline.js";
import { DeepTutor, type DeepTutorOptions } from "../tutor/deeptutor.js";
import { MimicExamService, providerExamService } from "./exam.js";
import { GitHubApp } from "./github.js";
import { DeepTutorLedger, MemoryLedger, type Ledger } from "./ledger.js";
import { claudeRegistryExtractor, providerExtractor } from "./registry.js";
import { heldOut, readRetention } from "./retention.js";
import { createApp, type AppOptions } from "./server.js";

export interface ComposeOptions {
  githubApi: string; appId: string; privateKey: string; webhookSecret: string; publicUrl: string; home: string; owner?: string;
  mode: "live" | "offline";
  deeptutor?: DeepTutorOptions;
  /** Offline mode: share a ledger across app instances (tests). */
  ledger?: Ledger;
  /** Overrides each level's exam time limit (tests and demos). */
  timeLimitMs?: number;
  /** Clock for learning-debt dates, and the sweep interval (0 = off); both for tests. */
  now?: () => number;
  sweepMs?: number;
  log?: (m: string) => void;
}

export function composeApp(c: ComposeOptions) {
  const github = new GitHubApp({ apiUrl: c.githubApi, appId: c.appId, privateKey: c.privateKey });
  const common = { github, appId: c.appId, webhookSecret: c.webhookSecret, publicUrl: c.publicUrl, home: c.home, owner: c.owner, log: c.log, timeLimitMs: c.timeLimitMs, now: c.now, sweepMs: c.sweepMs,
    heldOut: (learner: string, concept: string, passedAt?: string) => heldOut(readRetention(c.home), learner, concept, passedAt, c.now?.() ?? Date.now()) };
  let o: AppOptions;
  if (c.mode === "offline") {
    o = { ...common, extractor: providerExtractor(offlineProvider), ledger: c.ledger ?? new MemoryLedger(), exams: providerExamService(offlineProvider),
      providerFor: () => offlineProvider };
  } else {
    if (!c.deeptutor) throw new Error("live mode needs DeepTutor options");
    const dt = new DeepTutor(c.deeptutor);
    const base = getProvider("claude");
    o = { ...common, extractor: claudeRegistryExtractor, ledger: c.ledger ?? new DeepTutorLedger(dt), exams: new MimicExamService(dt, base, c.log),
      providerFor: (g, save) => deepTutorProvider(dt, base, { repo: g.repo, pr: g.pr, title: g.title }, g, save) };
  }
  return { ...createApp(o), options: o };
}

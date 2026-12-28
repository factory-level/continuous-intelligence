/** The everyday `learn` commands: today, review, later, check, remind, backup, phone. */
import { DeepTutorLedger } from "../app/ledger.js";
import { formatRetention, MIN_AGE_DAYS, pickForCheck, readRetention } from "../app/retention.js";
import { backup, restore } from "../learn/backup.js";
import { appHome } from "../learn/home.js";
import { addToInbox, dropFromInbox, formatInbox, inbox, inboxItem } from "../learn/inbox.js";
import { LEARN, type Learn, type Topic } from "../learn/learn.js";
import { isUrl } from "../learn/materials.js";
import { askConcepts, Prompt, reviewTopic, saveRetention } from "../learn/review.js";
import { suggestFromSessions } from "../learn/sessions.js";
import { notify, phone, removeSetup, setup } from "../learn/setup.js";
import { formatToday, gather, owner, reminder } from "../learn/today.js";
import { claudeCliProvider } from "../providers/claude-cli.js";

export interface DailyOptions { json?: boolean; yes?: boolean; small?: boolean; full?: boolean; name?: string; to?: string; keep?: string; owner?: string; at?: string; off?: boolean; start?: boolean; remove?: boolean }
interface Ctx { opt: DailyOptions; rest: string[]; learn: Learn; topicLine: (t: Topic) => void; online: () => Promise<void> }
const say = (m: string) => console.error(m);
const learner = () => { const o = owner(); if (!o) throw new Error(`I don't know your GitHub login. Run: ${LEARN} setup`); return o; };

export const DAILY: Record<string, (c: Ctx) => unknown> = {
  async today({ opt, learn, online }) {
    await online();
    const t = await gather(learn, new DeepTutorLedger(learn.dt));
    console.log(opt.json ? JSON.stringify(t, null, 2) : formatToday(t, learn, LEARN));
  },

  async review({ learn, online }) {
    await online();
    const ledger = new DeepTutorLedger(learn.dt), t = await gather(learn, ledger);
    for (const p of t.problems) say(`Could not check ${p}`);
    if (!t.topics.length && !t.rechecks.length) return console.log(`No reviews are due.${t.debts.length ? ` Your weekly review is separate: ${LEARN} today` : ""}`);
    console.log("Answer in your own words, then press Enter. Type q to stop at any time; what you've answered is saved.");
    const io = new Prompt();
    try {
      for (const x of t.topics) if (!(await reviewTopic(learn, x.topic, io))) return console.log("\nStopped. The rest stays due.");
      if (!t.rechecks.length) return;
      const asked = t.rechecks.slice(0, 5), done = await askConcepts(asked, claudeCliProvider, ledger, learner(), io);
      console.log(`\n${done.filter((d) => d.remembered).length} of ${done.length} remembered.${t.rechecks.length > done.length ? ` ${t.rechecks.length - done.length} still due.` : ""}`);
    } finally { io.close(); }
  },

  later({ rest }) {
    const text = rest.join(" ").trim();
    if (!text) return console.log(formatInbox(inbox(), LEARN));
    const [i] = addToInbox([{ text, from: "you" }]);
    console.log(i ? `Saved. ${inbox().length} in your inbox.` : "That's already in your inbox.");
  },
  inbox({ opt }) { console.log(opt.json ? JSON.stringify(inbox(), null, 2) : formatInbox(inbox(), LEARN)); },
  drop({ rest }) { const i = inboxItem(rest[0]); dropFromInbox(i); console.log(`Dropped: ${i.text}`); },
  async start({ rest, opt, learn, topicLine, online }) {
    const i = inboxItem(rest[0]);
    await online(); await learn.checkModel();
    const url = isUrl(i.text);
    const t = await learn.create(url ? `Understand the main ideas of ${i.text}` : i.text, { name: opt.name, from: url ? [i.text] : undefined, small: !opt.full });
    dropFromInbox(i); topicLine(t);
  },

  async sessions({ learn }) {
    const topics = await learn.list().then((x) => x.map((t) => t.name), () => []);
    const found = await suggestFromSessions({ topics, log: say });
    console.log(found.length ? `Added to your inbox:\n${found.map((f) => `  ${f.text}\n     ${f.why}`).join("\n")}` : "Nothing new to suggest.");
  },

  /** What the daily timer runs. */
  async remind({ learn }) {
    const topics = await learn.list().then((x) => x.map((t) => t.name), () => []);
    await suggestFromSessions({ topics, log: say }).catch((e: Error) => say(`sessions not read: ${e.message}`));
    const t = await gather(learn, new DeepTutorLedger(learn.dt)), text = reminder(t);
    for (const p of t.problems) say(p);
    if (!text) return console.log("Nothing is due, so no reminder was sent.");
    const sent = [notify(text) && "desktop"];
    if (process.env.CI_NTFY_URL) {
      const r = await fetch(process.env.CI_NTFY_URL, { method: "POST", body: text, headers: { title: "Time to learn" }, signal: AbortSignal.timeout(15_000) }).catch((e: Error) => { say(`phone: ${e.message}`); return undefined; });
      if (r && !r.ok) say(`phone: the push service answered ${r.status}`);
      sent.push(!!r?.ok && "phone");
    }
    const ok = sent.filter(Boolean);
    if (!ok.length) throw new Error(`no notification could be shown: ${text}`);
    console.log(`Reminder sent (${ok.join(", ")}): ${text}`);
  },

  async check({ opt, learn, online }) {
    let f = readRetention(appHome());
    if (opt.start) {
      if (f) return console.log(`Already on, since ${f.startedAt.slice(0, 10)}.`);
      f = { startedAt: new Date().toISOString(), learner: learner(), checks: [] }; saveRetention(f);
      return console.log("On. From now, one in four concepts you prove in pull requests is left out of re-checks for eight weeks, so there is something to compare with.");
    }
    if (!f) return console.log(`The memory check is off. It compares what you remember with and without re-checks, by leaving one in four concepts out of re-checks for eight weeks.\nTurn it on: ${LEARN} check --start`);
    await online();
    const ledger = new DeepTutorLedger(learn.dt), due = pickForCheck(f, await ledger.all(f.learner), Date.now());
    if (!due.length) return console.log(`Nothing to check yet: concepts are tested ${MIN_AGE_DAYS} days or more after you prove them.\n\n${formatRetention(f)}`);
    console.log("Answer from memory: no notes, no code. Type q to stop.");
    const io = new Prompt(), held = new Map(due.map((d) => [d.conceptId, d.held]));
    try {
      await askConcepts(due.sort(() => Math.random() - 0.5), claudeCliProvider, ledger, f.learner, io, (o) => {
        f!.checks.push({ concept: o.concept.conceptId, heldOut: held.get(o.concept.conceptId)!, passedAt: o.concept.passedAt!, at: new Date().toISOString(), score: o.score, remembered: o.remembered });
        saveRetention(f!);
      });
    } finally { io.close(); }
    console.log(`\n${formatRetention(f)}`);
  },

  async backup({ opt }) {
    const keep = opt.keep === undefined ? undefined : Number(opt.keep);
    if (keep !== undefined && !(Number.isInteger(keep) && keep > 0)) throw new Error("--keep must be a whole number, 1 or more");
    const r = await backup({ to: opt.to, keep });
    console.log(`Backed up and checked: ${r.file}\n  ${(r.bytes / 1e6).toFixed(1)} MB, ${r.files} files, ${r.databases} databases${r.removed ? `; removed ${r.removed} old` : ""}`);
  },
  async restore({ rest, opt }) {
    if (!rest[0]) throw new Error(`usage: ${LEARN} restore <backup file> --yes`);
    if (!opt.yes) throw new Error("this replaces DeepTutor's data and your learning records with the backup, and restarts DeepTutor. What's there now is moved aside, not deleted. Add --yes to go ahead.");
    const aside = await restore(rest[0], say);
    console.log(`Restored.${aside.length ? ` The previous data is in:\n${aside.map((a) => `  ${a}`).join("\n")}` : ""}`);
  },

  setup({ opt }) {
    if (opt.remove) return console.log(removeSetup().map((u) => `removed ${u}`).join("\n") || "Nothing was set up.");
    console.log(`Running in the background:\n${setup({ owner: opt.owner, remindAt: opt.at, log: say }).map((u) => `  ${u}`).join("\n")}`);
  },
  phone({ opt }) {
    const r = phone({ off: opt.off, yes: opt.yes });
    console.log(r ? `On your phone (signed in to the same Tailscale account):\n  DeepTutor      ${r.deeptutor}\n  Weekly review  ${r.app}\nLinks from learn now use these addresses. Turn it off: ${LEARN} phone --off` : "Phone access is off.");
  },
};

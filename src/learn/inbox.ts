/** Things to learn later: a list you fill in seconds and sort when you have time. */
import { join } from "node:path";
import { learnHome, readJson, writeJson } from "./home.js";

export interface InboxItem { text: string; why?: string; from: "you" | "session"; addedAt: string }
const file = () => join(learnHome(), "inbox.json");
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export const inbox = (): InboxItem[] => readJson<InboxItem[]>(file(), []);

/** Adds what isn't there yet; returns what was added. */
export function addToInbox(items: Array<Omit<InboxItem, "addedAt">>, now = new Date()): InboxItem[] {
  const have = inbox(), seen = new Set(have.map((i) => norm(i.text)));
  const added = items.map((i) => ({ ...i, text: i.text.trim(), addedAt: now.toISOString() })).filter((i) => i.text && !seen.has(norm(i.text)) && seen.add(norm(i.text)));
  if (added.length) writeJson(file(), [...have, ...added]);
  return added;
}
/** By its number in the list, counted from 1. */
export function inboxItem(n: string): InboxItem {
  const all = inbox(), i = all[Number(n) - 1];
  if (!i) throw new Error(all.length ? `there is no item ${n}; the inbox has 1 to ${all.length}` : "your inbox is empty");
  return i;
}
/** Matched by text, because the numbers may have moved while a topic was being created. */
export function dropFromInbox(item: InboxItem) { writeJson(file(), inbox().filter((i) => i.text !== item.text)); }

export function formatInbox(items: InboxItem[], learn: string) {
  if (!items.length) return `Your inbox is empty. Save something for later: ${learn} later "<idea or link>"`;
  return `${items.map((i, n) => `${String(n + 1).padStart(3)}  ${i.text}${i.why ? `\n     ${i.why}` : ""}${i.from === "session" ? "\n     (suggested from your coding sessions)" : ""}`).join("\n")}\n\n${learn} start <number>   ·   ${learn} drop <number>`;
}

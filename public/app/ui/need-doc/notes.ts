/* The notes of a need, kept in its document: the Notes tab reads, writes and ticks them here. */
import { APP } from "../../_kit/app.ts";
import { AppStore } from "../store.ts";
import { when } from "./kinds.ts";
import { changed, docFor, persist } from "./store.ts";
import type { DocNote } from "./types.ts";

const uid = () => Math.random().toString(36).slice(2, 9);

/** the name a note is signed with */
function whoName() {
  if (APP?.H?.member) return String(APP.H.member);
  const m = AppStore?.me?.();
  if (!m?.email) return "You";
  return String(m.email)
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

/** a task written alone is a note with no words and its to-do */
export function addNote(needId: unknown, text: unknown, tag?: string, extra?: Partial<DocNote>): DocNote | null {
  const t = String(text || "").trim();
  if (!t && !extra?.todos) return null;
  const note: DocNote = {
    id: uid(),
    who: whoName(),
    by: whoName(),
    uid: AppStore?.me?.()?.userId || null,
    at: new Date().toISOString(),
    text: t,
    tag: tag === "Client" ? "Client" : "",
    ...extra
  };
  docFor(needId).notes.push(note);
  changed(needId);
  void persist(needId);
  return note;
}

/** newest first, each with the time in words */
export const notes = (needId: unknown) =>
  docFor(needId)
    .notes.slice()
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .map(n => Object.assign({ when: when(n.at), by: n.by || n.who }, n));

export function noteBook(needId: unknown) {
  const d = docFor(needId);
  return { notes: d.notes, files: d.files, me: whoName(), save: () => void persist(needId) };
}

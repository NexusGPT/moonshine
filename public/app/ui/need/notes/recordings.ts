/* The recordings a need keeps: blocks of type "rec" in its document, written by hand by their link or given by a meeting recorder. An
   older version kept some of them under other names (todos, date, len): they are read as they are and written anew once changed. */
import { keyOf } from "../../need-doc/keys.ts";
import { docFor } from "../../need-doc/store.ts";
import type { DocAction, DocBlock } from "../../need-doc/types.ts";
import { AppStore } from "../../store.ts";

export type Recording = {
  id: string;
  title: string;
  link: string;
  startedAt: string;
  durationSec: number;
  summary: string;
  actions: DocAction[];
  /** written by the meeting recorder: its words are not changed by hand, its action points are ticked */
  fromRecorder: boolean;
};

export const asRecording = (b: DocBlock): Recording => ({
  id: b.id,
  title: b.title || "",
  link: b.link || "",
  startedAt: b.startedAt ?? b.date ?? "",
  durationSec: b.durationSec ?? (Number.parseInt(b.len || "", 10) || 0) * 60,
  summary: b.summary || "",
  actions: b.actions ?? (b.todos ?? []).map((t, i) => ({ id: t.id || `${b.id}-${i}`, text: t.x, done: !!t.c })),
  fromRecorder: b.source === "nexus-recorder"
});

const newId = () => crypto.randomUUID().slice(0, 8);

/** the recordings with something to show */
export const recordings = (need: string | number) =>
  docFor(need)
    .blocks.filter(b => b.t === "rec")
    .map(asRecording)
    .filter(r => r.link || r.title || r.summary || r.actions.length);

const save = (need: string | number) => {
  if (!AppStore.off) AppStore.save(keyOf(need));
};

/** writes a change to one recording, under the names of today */
export function change(need: string | number, id: string, next: Partial<Omit<Recording, "id" | "fromRecorder">>) {
  const b = docFor(need).blocks.find(x => x.id === id && x.t === "rec");
  if (!b) return;
  const now = asRecording(b);
  Object.assign(b, { startedAt: now.startedAt, durationSec: now.durationSec, actions: now.actions }, next);
  delete b.todos;
  delete b.date;
  delete b.len;
  save(need);
}

export function addRecording(need: string | number, link: string): string {
  const d = docFor(need),
    id = newId(),
    at = d.blocks.findIndex(b => b.t === "notes");
  d.blocks.splice(at < 0 ? d.blocks.length : at, 0, {
    id,
    t: "rec",
    source: "manual",
    link,
    title: "",
    startedAt: "",
    durationSec: 0,
    summary: "",
    actions: []
  });
  save(need);
  return id;
}

export const newPoint = (): DocAction => ({ id: newId(), text: "", done: false });

/** takes a recording off the need and gives back the way to put it where it was */
export function removeRecording(need: string | number, id: string): (() => void) | null {
  const d = docFor(need),
    i = d.blocks.findIndex(b => b.id === id && b.t === "rec");
  if (i < 0) return null;
  const [gone] = d.blocks.splice(i, 1);
  save(need);
  return () => {
    const now = docFor(need);
    if (now.blocks.some(b => b.id === gone.id)) return;
    now.blocks.splice(Math.min(i, now.blocks.length), 0, gone);
    save(need);
  };
}

/** "2 December · 25 min" */
export const recordingSaid = (r: Recording) =>
  [r.startedAt, r.durationSec ? `${Math.round(r.durationSec / 60)} min` : ""].filter(Boolean).join(" · ");

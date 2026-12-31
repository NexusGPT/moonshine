/* The list of sequences as the table of the app reads it: its columns, views and actions. list.tsx draws it. */

import type { App } from "../../../../src/screen-types.ts";
import { notReady } from "../not-connected.ts";
import { SEQ } from "../screen-sequences.ts";
import { type Col, type Model, tableModel } from "../table/model.ts";
import { readsOf } from "./figures.ts";
import { type Counts, contactedIn, type Period, rateIn, repliedIn } from "./funnel.ts";
import { subOf } from "./signs.tsx";
import type { Seq } from "./types.ts";

export const STATE_NAME: { [state: string]: string } = {
  active: "Running",
  paused: "Paused",
  draft: "Draft",
  archived: "Archived"
};
export const LANGUAGE: { [lang: string]: string } = { EN: "English", FR: "French", NL: "Dutch" };

/** the period the band and the lines of the list count in */
export const shown: { period: Period } = { period: 30 };

/** what the figures of a sequence say, worked out once per draw */
export function figure(K: App, s: Seq) {
  const rep = repliedIn(readsOf(K), s, shown.period),
    people = SEQ.people(K, s),
    next = people.map(p => SEQ.where(K, s, p)).filter(w => w.next && w.day),
    days = next.map(w => String(w.day)).sort(),
    today = next.filter(w => w.next.startsWith("Today")).length;
  return {
    rep,
    contacted: contactedIn(readsOf(K), s, shown.period),
    rate: rateIn(readsOf(K), s, shown.period),
    due: today,
    next: days[0] ?? "",
    nextSaid: next.find(w => String(w.day) === days[0])?.next ?? ""
  };
}

export const channelsOf = (s: Seq) => [...new Set(s.steps.map(x => SEQ.CH[x.ch].s))];
export const needName = (K: App, s: Seq) => SEQ.needOf(K, s)?.need ?? "No need";
export const clientName = (K: App, s: Seq) => SEQ.needOf(K, s)?.client ?? "No client";
export const ownerNames = (K: App, s: Seq) => SEQ.owners(K, s).map(m => m.n);

type Doing = {
  open(s: Seq): void;
  redraw(): void;
  archive(ss: Seq[], on: boolean): void;
  /** running and paused, several at once */
  start(ss: Seq[]): void;
  pause(ss: Seq[]): void;
  /** the server's counts per step, once read */
  counts(): Counts | null;
};

export function listModel(K: App, does: Doing): Model<Seq> {
  const by = () => new Map((SEQ.Q.seqs ?? []).map(s => [s.id, figure(K, s)]));
  let seen = by(),
    at = SEQ.Q.seqs,
    over = shown.period;
  const of = (s: Seq) => {
    if (at !== SEQ.Q.seqs || over !== shown.period) {
      at = SEQ.Q.seqs;
      over = shown.period;
      seen = by();
    }
    return seen.get(s.id) ?? figure(K, s);
  };
  const col = (
    id: string,
    l: string,
    w: number,
    icon: string,
    v: Col<Seq>["v"],
    more: Partial<Col<Seq>> = {}
  ): Col<Seq> => ({
    id,
    g: "Sequence",
    l,
    w,
    icon,
    t: "text",
    kind: "text",
    v,
    ...more
  });
  const num = (id: string, l: string, w: number, icon: string, v: (s: Seq) => number, more: Partial<Col<Seq>> = {}) =>
    col(id, l, w, icon, v, { t: "num", kind: "num", dir: ["Low first", "High first"], ...more });
  const WORD: { [id: string]: string } = {
    path: "path",
    own: "owners",
    chn: "chans",
    cln: "client",
    ned: "need",
    stt: "statecol",
    sent: "sentcol",
    stp: "steps",
    len: "length",
    lng: "language"
  };
  /* the next day's cell says which sequence it is the day of */
  const next = (s: Seq) => ({ say: "sequences:next", line: s.name });
  const said = (all: Col<Seq>[]) =>
    all.map(c => ({
      ...c,
      ...(WORD[c.id] ? { say: `sequences:${WORD[c.id]}` } : {}),
      ...(c.id === "due" ? { sayCell: next } : {})
    }));
  const cols = (): Col<Seq>[] => [
    col("act", "Active", 76, "power", s => (s.state === "active" ? "Yes" : "No"), {
      t: "enum",
      kind: "one",
      from: "Press the switch to start or pause.",
      say: "sequences:active",
      options: () => ["Yes", "No"],
      dir: ["Paused first", "Running first"]
    }),
    col("path", "Path", 200, "route", s => s.steps.map(x => SEQ.CH[x.ch].s).join(", "), {
      from: "Open the sequence to change its steps."
    }),
    num("ppl", "People", 172, "users-round", s => s.people, {
      from: "The people of this sequence. Add some from its menu.",
      say: "sequences:added"
    }),
    col("rate", "Reply rate", 112, "reply", s => of(s).rate, {
      t: "num",
      dir: ["Low first", "High first"],
      kind: "pct",
      from: "People who answered, of those messaged.",
      say: "sequences:rate"
    }),
    num(
      "int",
      "Interested",
      98,
      "thumbs-up",
      s =>
        does
          .counts()
          ?.get(s.id)
          ?.reduce((a, x) => a + x.interested, 0) ?? 0,
      {
        from: "Replies the messaging service read as interested.",
        say: "sequences:interested"
      }
    ),
    col("due", "Next", 106, "clock", s => of(s).next, {
      from: "The next day a message leaves. See them in the queue.",
      say: "sequences:next"
    }),
    col("own", "Owners", 104, "user-check", s => ownerNames(K, s), {
      t: "list",
      kind: "many",
      from: "Who last changed what it sends."
    }),
    col("chn", "Channels", 150, "radio-tower", s => channelsOf(s), {
      t: "list",
      kind: "many",
      from: "The channels come from the steps."
    }),
    col("cln", "Client", 170, "building-2", s => clientName(K, s), { from: "The client comes from the need." }),
    col("ned", "Need", 180, "briefcase", s => needName(K, s), {
      from: "The need is picked when the sequence is made."
    }),
    col("stt", "State", 98, "circle-dot", s => STATE_NAME[s.state] ?? s.state, {
      t: "enum",
      kind: "one",
      group: true,
      options: () => Object.values(STATE_NAME)
    }),
    num("sent", "Messages sent", 124, "send", s => s.sent, { from: "All messages that left, over all steps." }),
    num("stp", "Steps", 80, "list-ordered", s => s.steps.length, {
      from: "Open the sequence to add or remove a step."
    }),
    num("len", "Length", 96, "ruler", s => SEQ.dayAt(s), { from: "Days from the first message to the last one." }),
    col("lng", "Language", 106, "languages", s => LANGUAGE[s.lang || "EN"], { from: "Changed in the step's editor." })
  ];
  const hide = ["chn", "cln", "ned", "stt", "sent", "stp", "len", "lng"],
    view = (id: string, name: string, f: { c: string; op: string; v: string | string[] }[] = []) => ({
      id,
      name,
      say: `sequences:v${id}`,
      st: { f, sort: [{ k: "ppl", d: -1 }], group: null, hide }
    });
  const T: Model<Seq> = tableModel<Seq>({
    id: "sequences",
    title: "Sequences",
    file: "sequences",
    noun: ["sequence", "sequences"],
    findIn: "Search, or describe the sequences you look for",
    cells: true,
    cols: () => said(cols()),
    name: {
      say: "sequences:name",
      l: "Sequence",
      g: "Sequence",
      w: 262,
      v: s => s.name,
      q: s => `${s.name} ${subOf(K, s)} ${s.state}`
    },
    rows: () => SEQ.Q.seqs ?? [],
    key: s => s.id,
    /* a draft and an archived sequence show only where a view asks for them */
    hidden: (s, f) => (s.state === "draft" || s.state === "archived") && !f.some(x => x.c === "stt"),
    views: [
      view("all", "In use"),
      view("mine", "Mine", [{ c: "own", op: "in", v: [SEQ.me(K).n] }]),
      view("low", "Few replies", [{ c: "rate", op: "lte", v: "33" }]),
      view("dr", "Drafts", [{ c: "stt", op: "in", v: ["Draft"] }]),
      view("ar", "Archived", [{ c: "stt", op: "in", v: ["Archived"] }])
    ],
    menu: rows => [
      ...(rows.some(s => s.state === "active")
        ? [
            {
              label: "Pause",
              icon: "pause",
              on: () => does.pause(rows.filter(s => s.state === "active"))
            }
          ]
        : []),
      ...(rows.some(s => s.state === "paused") && !notReady("messaging")
        ? [
            {
              label: "Start",
              icon: "play",
              on: () => does.start(rows.filter(s => s.state === "paused"))
            }
          ]
        : []),
      ...(rows.every(s => s.state === "archived")
        ? [{ label: "Restore", icon: "archive-restore", on: () => does.archive(rows, false) }]
        : [{ label: "Archive", icon: "archive", on: () => does.archive(rows, true) }])
    ],
    open: id => {
      const s = SEQ.Q.seqs?.find(x => x.id === id);
      if (s) does.open(s);
    },
    redraw: does.redraw,
    say: words => K.toast(words)
  });
  return T;
}

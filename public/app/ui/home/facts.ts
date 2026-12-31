/* What every chart of Home is made of: one row per need, per person of a need, per week, per reply and per task, each read
   from the function the other screens use, so a number on Home is the number of its own screen. */
import type { App, Need, Needs, Person } from "../../../../src/screen-types.ts";
import { daysLeft, dueOf } from "../need-dates.ts";
import { isMine } from "../need-owner.ts";
import { addedOf } from "../need-people.ts";
import { byWeek, weeksIn } from "../needs/angles.ts";
import { O01SEQ } from "../screen-sequences.ts";
import { figuresOf, sentByWeek } from "../sequence-figures.ts";
import { firstTalk } from "../replies-waiting.ts";
import { DASH } from "../screen-dash.ts";
import * as home from "../screen-home.ts";
import { INBOX } from "../screen-inbox.ts";
import { type CopyLine, O01NEEDPPL } from "../screen-need.ts";
import { O01TEAM, ownsNeed } from "../screen-team.ts";
import { selectedOn } from "../step-days.ts";
import { APPSENDING, APPWORDS } from "../words.ts";

export const PALETTE = ["#2f5cf2", "#262b3a", "#7db4f5", "#8a6df0", "#27a08f", "#b7bdca"];
export const stages = (): string[] => APPWORDS.stages;

export type NeedFact = {
  /** the need's own id: two needs may carry one title */
  key: string;
  i: number;
  title: string;
  /** its title, with its client where two needs share it */
  need: string;
  client: string;
  team: string;
  mine: boolean;
  owners: string[];
  paused: boolean;
  /** days to the closing day; null with no closing day */
  left: number | null;
  closes: string;
  colour: string;
  /** how many people stand at each step now */
  now: number[];
  /** how many reached each step */
  cum: number[];
  n: Need;
};
export type Row = { [dim: string]: string | number; v: number };
export type Reply = {
  id: string;
  person: Person;
  need: NeedFact | null;
  channel: string;
  words: string;
  /** minutes waited; undefined for an unknown time */
  waited: number | undefined;
  time: string;
  /** false when the reader may not answer it: it is a colleague's */
  mine: boolean;
};
export type Task = { at: number; title: string; about: string; due: string; tone: string; go: string; done: boolean };
/** A member as the Members page reads them: who they are and their week. */
export type Mate = {
  n: string;
  lead: boolean;
  you: boolean;
  /** messages sent this week, and today against the day's limit */
  sends: number;
  today: number;
  dayLimit: number;
  replies: number;
  interviews: number;
  /** interviews asked of them each week; 0 for a lead and for one who is not active */
  target: number;
  last: string;
};
const noWeek = { sends: 0, today: 0, dayLimit: 0, replies: 0, interviews: 0, target: 0, last: "" };

export type Facts = {
  needs: NeedFact[];
  /** every client with a need, in the order of the needs: its colour is its place */
  clients: string[];
  /** one row per person at each step of each need */
  people: Row[];
  /** one row per person selected, with the week it happened */
  picks: { need: NeedFact; week: number; source: string; person: string }[] | null;
  weekNames: string[];
  /** the people who joined each need in each of the last eight weeks */
  adds: { need: NeedFact; week: number; v: number }[];
  /** the steps of sequences that went, or are planned, on each of the last and next seven days */
  steps: { day: string; kind: "Sent" | "Planned"; v: number }[];
  /** what each sequence sent in the last seven days */
  sent: { sequence: string; v: number }[];
  /** what waits on the reader, by the Inbox's own rule: the number of the menu */
  replies: Reply[];
  /** the need of every conversation that waits on anyone of the team, for the team's table */
  waiting: (NeedFact | null)[];
  tasks: Task[];
  requests: { title: string; client: string; date: string; line: CopyLine }[];
  members: string[];
  /** the team as the Team screen lists it, its lead first */
  team: Mate[];
  sample: boolean;
};

export const clientColour = (clients: string[], name: string) =>
  PALETTE[Math.min(Math.max(0, clients.indexOf(name)), 5)];

export function readFacts(K: App): Facts {
  const X = home.data(K);
  DASH.read(K);
  const open = X.needs.filter(n => n && X.needOpen(n));
  const clients = [...new Set(open.map(n => n.client))];
  const label = labels(open);
  const needs: NeedFact[] = open.map((n, at) => {
    const c = DASH.counted(n);
    return {
      key: String(n.id ?? X.needs.indexOf(n)),
      i: X.needs.indexOf(n),
      title: n.need,
      need: label[at],
      client: n.client,
      team: n.clientTeam || "No team",
      mine: isMine(X, n),
      owners: home.owners(n).map(b => b.n),
      paused: n.state === "paused",
      left: daysLeft(n.closes),
      closes: n.closes || "",
      colour: clientColour(clients, n.client),
      now: c.now,
      cum: c.c,
      n
    };
  });
  return {
    needs,
    clients,
    people: needs.flatMap(f => peopleRows(X, f)),
    ...picks(K, X, needs),
    adds: needs.flatMap(f =>
      weeksIn(f.n, X.real)
        .map((v, week) => ({ need: f, week, v }))
        .filter(a => a.v > 0)
    ),
    ...sending(),
    ...waitingOn(K, needs),
    tasks: tasks(X),
    requests: (X.real ? X.crm.filter(c => !c.on) : X.crm).map(c => ({
      title: c.t,
      client: c.c,
      date: c.d,
      line: { ...c, si: X.crm.indexOf(c) }
    })),
    members: [...new Set(needs.flatMap(n => n.owners))],
    team: team(K, X),
    sample: !X.real
  };
}

/** What the sequences sent and will send, from their own document. */
function sending(): Pick<Facts, "steps" | "sent"> {
  const D = O01SEQ?.kept();
  if (!D) return { steps: [], sent: [] };
  const f = figuresOf(D, APPSENDING.zone);
  return {
    steps: f.labels.flatMap((day, i) => [
      { day, kind: "Sent" as const, v: f.sent[i] ?? 0 },
      { day, kind: "Planned" as const, v: f.due[i] ?? 0 }
    ]),
    sent: D.list.map(s => ({ sequence: s.name, v: sentByWeek(D.runs[s.id] ?? {}, Date.now(), 1)[0] ?? 0 }))
  };
}

/** What each need is called on Home: its title, and more only where another carries the same one. */
export function labels(open: { need: string; client: string }[]) {
  const long = open.map(n => (open.filter(o => o.need === n.need).length > 1 ? `${n.need} · ${n.client}` : n.need));
  return long.map((l, i) => (long.indexOf(l) === i ? l : `${l} (${long.slice(0, i + 1).filter(x => x === l).length})`));
}

/** What a need gives to a row, whatever the row counts. */
export const about = (f: NeedFact) => ({
  nid: f.key,
  need: f.need,
  client: f.client,
  team: f.team,
  owner: f.mine ? "My needs" : "Other needs",
  state: f.paused ? "Paused" : "Active"
});

const band = (s: number) => (s >= 80 ? "80 or more" : s >= 60 ? "60 to 79" : s >= 40 ? "40 to 59" : "Under 40");

function team(K: App, X: Needs): Facts["team"] {
  try {
    const limit = O01TEAM.rules().lim.msg ?? 0;
    const of: Mate[] = O01TEAM.rows(K).map(m => ({
      n: m.b.n,
      lead: !!m.b.partner,
      you: !!m.b.me,
      sends: m.sends,
      today: m.today.msg ?? 0,
      dayLimit: limit,
      replies: m.b.rep ?? 0,
      interviews: m.b.int,
      target: m.b.active && !m.b.partner ? m.b.target : 0,
      last: m.last
    }));
    /* an owner of a need who is not on the Team screen keeps their line */
    for (const o of X.needs.flatMap(n => n.own ?? []))
      if (!of.some(b => b.n === o.n)) of.push({ n: o.n, lead: false, you: false, ...noWeek });
    return of;
  } catch (e) {
    console.info(`[app home] team: ${e}`);
    return [];
  }
}

/** Who a need counts for, by the Team screen's rule: its owners, and every need for a lead. */
export const membersOf = (F: Facts, nid: unknown): string[] => {
  const f = F.needs.find(n => n.key === nid);
  return f ? F.team.filter(b => ownsNeed(f.n, b.n, b.lead)).map(b => b.n) : [];
};

function peopleRows(X: Needs, f: NeedFact): Row[] {
  const S = stages(),
    c = DASH.counted(f.n),
    base = about(f),
    week = new Set<string>(
      (f.n.added || []).flatMap(a =>
        a && typeof a === "object" && byWeek([a.at ?? ""], Date.now(), 1)[0] ? [String(a.who || a.id || "")] : []
      )
    );
  /* a sample need holds its figures and no people: one row per step, with as many as stand there */
  if (!c.people.length || c.people.reduce((a, p) => a + (p.out ? 0 : 1), 0) !== c.now.reduce((a, b) => a + b, 0))
    return c.now.map((v, k) => ({ ...base, stage: S[k], k, reached: k, v, out: 0 }));
  return c.people.map(({ p, step, out }) => {
    const score = X.scoreOf(p, f.n);
    return {
      ...base,
      stage: S[step],
      k: step,
      reached: step,
      v: out ? 0 : 1,
      out: out ? 1 : 0,
      pid: p.id,
      person: p.short || p.name,
      source: p.src === "crm" || p.bo ? "CRM" : "People search",
      added: week.has(p.id) || week.has(O01NEEDPPL.who(p) || "") ? "This week" : "Earlier",
      place: p.location ? p.location.split(",")[0] : "Not stated",
      score: score ?? "",
      band: score == null ? "Not scored" : band(score),
      years: p.years_total ?? ""
    };
  });
}

/** The people selected in each of the last eight weeks, each with the need and where they came from. */
function picks(K: App, X: Needs, needs: NeedFact[]) {
  const W = home.weeks(K, X),
    weekNames = W ? W.all.map(w => w.day) : [];
  if (!X.real) {
    if (!W) return { picks: null, weekNames };
    /* the sample holds totals per week and no people: the needs share each of them by the people they kept */
    const out: NonNullable<Facts["picks"]> = [];
    let turn = 0;
    const kept = needs.flatMap(f => Array<NeedFact>(Math.max(1, Number(f.n.kept) || 0)).fill(f));
    W.all.forEach((w, i) => {
      for (let j = 0; j < w.n; j++, turn++)
        if (kept.length)
          out.push({
            need: kept[(turn * 7) % kept.length],
            week: i,
            source: j < w.crm ? "CRM" : "People search",
            person: ""
          });
    });
    return { picks: out, weekNames };
  }
  const out: NonNullable<Facts["picks"]> = [];
  for (const f of needs)
    for (const p of O01NEEDPPL.of(f.n).all) {
      if (O01NEEDPPL.step(f.n, p) < 1) continue;
      const add = addedOf(f.n, p),
        on =
          selectedOn(p, String(f.n.id ?? f.i), add && typeof add === "object" ? add : undefined) ||
          firstTalk(K, p, f.n.i),
        week = byWeek([on]).indexOf(1);
      if (week >= 0)
        out.push({
          need: f,
          week,
          source: p.src === "crm" || p.bo ? "CRM" : "People search",
          person: p.short || p.name
        });
    }
  return { picks: out, weekNames: weekNames.length ? weekNames : eightWeeks() };
}
const eightWeeks = () =>
  Array.from({ length: 8 }, (_, i) => {
    const d = new Date(Date.now() - (7 - i) * 7 * 864e5 - 6 * 864e5);
    return `${d.getDate()} ${d.toLocaleString("en-US", { month: "short" })}`;
  });

function waitingOn(K: App, needs: NeedFact[]): Pick<Facts, "replies" | "waiting"> {
  try {
    INBOX.data(K);
    return waitingReplies(K, needs);
  } catch (e) {
    console.info(`[app home] replies: ${e}`);
    return { replies: [], waiting: [] };
  }
}
function waitingReplies(K: App, needs: NeedFact[]): Pick<Facts, "replies" | "waiting"> {
  const open = INBOX.lines(K).filter(l => l.wait && !l.closed);
  const waiting = open.map(l => {
    const t = INBOX.thread(l.id),
      at = t ? INBOX.needOf(t) : null;
    return needs.find(f => f.n === at) ?? null;
  });
  const replies = open
    .filter(l => l.myTurn)
    .flatMap(l => {
      const t = INBOX.thread(l.id);
      if (!t) return [];
      const at = INBOX.needOf(t);
      return [
        {
          id: l.id,
          person: K.P[l.p],
          need: needs.find(f => f.n === at) ?? null,
          channel: l.channel,
          words: saidLast(t.msgs, l.messages.filter(m => m.them).at(-1)?.text ?? l.last),
          waited: INBOX.waited(t),
          time: l.time,
          mine: !INBOX.locked(t)
        }
      ];
    })
    .sort((a, b) => (b.waited ?? 0) - (a.waited ?? 0));
  return { replies, waiting };
}

/** What the person said last: their words, or with a file and no words, the file's name; "" when there is neither. */
function saidLast(msgs: { by?: string | number; file?: string[] }[], text: string) {
  const last = msgs.findLast(m => m.by === "them");
  return text.trim() || last?.file?.[0] || "";
}

function tasks(X: Needs): Task[] {
  return X.tasks.flatMap((t, at) => {
    const { said, tone } = dueOf(t);
    return [{ at, title: t.t, about: t.s, due: said, tone, go: t.go, done: !!t.done }];
  });
}

/** The page narrowed to the needs of a person: "mine", or a member's name. */
export function narrow(F: Facts, who: string): Facts {
  if (!who) return F;
  const needs = F.needs.filter(n => (who === "mine" ? n.mine : n.owners.includes(who))),
    ids = new Set(needs.map(n => n.key)),
    titles = new Set(needs.map(n => n.title)),
    clients = F.clients.filter(c => needs.some(n => n.client === c));
  return {
    ...F,
    needs,
    clients,
    people: F.people.filter(r => ids.has(String(r.nid))),
    picks: F.picks?.filter(p => ids.has(p.need.key)) ?? null,
    adds: F.adds.filter(a => ids.has(a.need.key)),
    replies: F.replies.filter(r => !r.need || ids.has(r.need.key)),
    waiting: F.waiting.filter(n => !n || ids.has(n.key)),
    /* a task names its need by title alone */
    tasks: F.tasks.filter(t => !F.needs.some(n => n.title === t.about) || titles.has(t.about))
  };
}

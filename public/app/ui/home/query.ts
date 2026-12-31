/* One question in (figure, split, colour, filters, weeks), one answer out, for every chart of Home. The figures a person
   may choose are the ones the app has a source for. */
import { APPWORDS } from "../words.ts";
import { about, clientColour, type Facts, membersOf, PALETTE, type Row, stages } from "./facts.ts";

export type Kind =
  | "flow"
  | "steps"
  | "figure"
  | "cols"
  | "bars"
  | "tiles"
  | "line"
  | "area"
  | "ring"
  | "share"
  | "dots"
  | "table";
export type Spec = {
  m: string;
  k: Kind;
  by?: string;
  c?: string;
  /** weeks shown */
  per?: number;
  cmp?: number;
  val?: number;
  sm?: number;
  run?: number;
  goal?: number;
  ord?: string;
  top?: number;
  col?: string;
  n?: string;
  f?: { [dim: string]: string[] };
  /** the columns of the team's table a person chose */
  cols?: string[];
};

export type Dim = { n: string; i: string; ord?: (F: Facts) => string[]; hidden?: boolean };
export const DIM: { [id: string]: Dim } = {
  stage: { n: "Stage", i: "list-filter", ord: () => stages() },
  client: { n: "Client", i: "building-2" },
  need: { n: "Need", i: "briefcase" },
  team: { n: "Team", i: "users-round" },
  owner: { n: "Owner", i: "user-round", ord: () => ["My needs", "Other needs"] },
  state: { n: "State", i: "circle-pause", ord: () => ["Active", "Paused"] },
  week: { n: "Week", i: "calendar-days", ord: F => F.weekNames },
  source: { n: "Source", i: "search", ord: () => ["People search", "CRM"] },
  added: { n: "Added", i: "calendar-plus", ord: () => ["This week", "Earlier"] },
  channel: { n: "Channel", i: "message-square" },
  wait: { n: "Waiting time", i: "clock", ord: () => ["One day or more", "Today"] },
  place: { n: "Place", i: "map-pin" },
  band: { n: "Score range", i: "gauge", ord: () => ["80 or more", "60 to 79", "40 to 59", "Under 40", "Not scored"] },
  person: { n: "Person", i: "user-round" },
  day: { n: "Day", i: "calendar" },
  kind: { n: "Sent or planned", i: "send", ord: () => ["Sent", "Planned"] },
  sequence: { n: "Sequence", i: "workflow" },
  member: { n: "Team member", i: "user-round", ord: F => F.team.map(b => b.n) }
};

export type Measure = {
  n: string;
  i: string;
  g: "People" | "Answers" | "Needs" | "Clients";
  d: string[];
  /** parts make a whole */
  add?: boolean;
  /** counts things, so it can be a share of a total or a square each */
  count?: boolean;
  /** a split it cannot do without */
  must?: string;
  unit?: string;
  top?: number;
  time?: boolean;
  /** only one kind of chart reads it, and its columns add up to nothing */
  only?: boolean;
  rows(F: Facts, staged: boolean): Row[];
  agg?(l: Row[]): number;
  def: Partial<Spec> & { k: Kind };
};

const num = (v: unknown) => Number(v) || 0;
const sum = (l: Row[]) => l.reduce((a, r) => a + r.v, 0);
const mean = (key: string) => (l: Row[]) =>
  l.length ? Math.round(l.reduce((a, r) => a + num(r[key]), 0) / l.length) : 0;
const needDims = ["client", "need", "team", "owner", "state", "member"];
const peopleDims = ["stage", ...needDims, "source", "added", "place", "band", "person"];

/* a person counts at every step they reached */
const reachRows = (F: Facts, staged: boolean): Row[] => {
  const S = stages(),
    all = F.people.flatMap(r =>
      S.slice(0, num(r.reached) + 1).map((stage, k) => ({ ...r, stage, k, v: num(r.v) || num(r.out) }))
    );
  return staged ? all : all.filter(r => !num(r.k));
};
const scored = (F: Facts, key: "score" | "years") =>
  F.people.filter(r => r[key] !== "" && r[key] !== undefined).map(r => ({ ...r, v: 1 }));
const replyRows = (F: Facts): Row[] =>
  F.replies.map(r => ({
    ...(r.need
      ? about(r.need)
      : {
          nid: "",
          need: "No need yet",
          client: "No client yet",
          team: "No team",
          owner: "Other needs",
          state: "Active"
        }),
    channel: r.channel,
    wait: (r.waited ?? 0) >= 1440 ? "One day or more" : "Today",
    person: r.person.short || r.person.name,
    v: 1
  }));

export const MS: { [id: string]: Measure } = {
  reach: {
    n: "People reached",
    i: "users-round",
    g: "People",
    d: peopleDims,
    count: true,
    rows: reachRows,
    def: { by: "stage", c: "client", k: "flow" }
  },
  now: {
    n: "People now",
    i: "users",
    g: "People",
    d: peopleDims,
    count: true,
    add: true,
    rows: F => F.people.filter(r => r.v > 0),
    def: { by: "stage", c: "client", k: "cols" }
  },
  rev: {
    n: "To review",
    i: "user-round-check",
    g: "People",
    d: [...needDims, "source", "added", "place", "band", "person"],
    count: true,
    add: true,
    rows: F => F.people.filter(r => r.v > 0 && !num(r.k)),
    def: { by: "need", k: "bars" }
  },
  rate: {
    n: "Share moved on",
    i: "trending-down",
    g: "People",
    d: ["stage", ...needDims],
    must: "stage",
    unit: "%",
    rows: F => {
      const all = reachRows(F, true),
        S = stages();
      return all
        .filter(r => num(r.k))
        .map(r => ({ ...r, den: 0 }))
        .concat(
          all
            .filter(r => num(r.k) < S.length - 1)
            .map(r => ({ ...r, v: 0, den: r.v, k: num(r.k) + 1, stage: S[num(r.k) + 1] }))
        );
    },
    agg: l => {
      const b = l.reduce((a, r) => a + num(r.den), 0);
      return b ? Math.round((100 * sum(l)) / b) : 0;
    },
    def: { by: "stage", k: "cols" }
  },
  sel: {
    n: APPWORDS.stage(1),
    i: "user-round-plus",
    g: "People",
    d: ["week", "source", ...needDims],
    count: true,
    add: true,
    time: true,
    rows: F =>
      (F.picks ?? []).map(p => ({
        ...about(p.need),
        week: F.weekNames[p.week],
        source: p.source,
        person: p.person,
        i: p.week,
        v: 1
      })),
    def: { by: "week", k: "tiles", per: 4, cmp: 1 }
  },
  added: {
    n: "People added",
    i: "user-plus",
    g: "People",
    d: ["week", "client", "need"],
    count: true,
    add: true,
    time: true,
    rows: F => F.adds.map(a => ({ ...about(a.need), week: F.weekNames[a.week], i: a.week, v: a.v })),
    def: { by: "week", k: "cols", per: 8 }
  },
  steps: {
    n: "Steps per day",
    i: "send",
    g: "Answers",
    d: ["day", "kind"],
    count: true,
    add: true,
    rows: F => F.steps,
    def: { by: "day", c: "kind", k: "cols" }
  },
  sent: {
    n: "Sent this week",
    i: "send-horizontal",
    g: "Answers",
    d: ["sequence"],
    count: true,
    add: true,
    rows: F => F.sent,
    def: { by: "sequence", k: "bars" }
  },
  int: {
    n: "Interviews",
    i: "calendar",
    g: "People",
    d: [...needDims, "source", "place", "person"],
    count: true,
    add: true,
    rows: F => reachRows(F, true).filter(r => num(r.k) === 4),
    def: { by: "client", k: "figure" }
  },
  score: {
    n: "Average score",
    i: "gauge",
    g: "People",
    d: ["person", "stage", "place", "band", "client", "need", "source"],
    rows: F => scored(F, "score"),
    agg: mean("score"),
    top: 100,
    def: { by: "person", k: "bars", top: 8 }
  },
  years: {
    n: "Experience",
    i: "history",
    g: "People",
    d: ["person", "stage", "place", "band", "client", "need"],
    unit: " years",
    rows: F => scored(F, "years"),
    agg: mean("years"),
    def: { by: "band", k: "cols" }
  },
  rep: {
    n: "Replies waiting",
    i: "reply",
    g: "Answers",
    d: ["channel", "wait", "client", "need", "person", "member"],
    count: true,
    add: true,
    rows: replyRows,
    def: { by: "channel", k: "ring" }
  },
  late: {
    n: "Late replies",
    i: "clock-alert",
    g: "Answers",
    d: ["channel", "client", "need", "person", "member"],
    count: true,
    add: true,
    rows: F => replyRows(F).filter(r => r.wait !== "Today"),
    def: { by: "channel", k: "figure" }
  },
  task: {
    n: "Tasks",
    i: "list-checks",
    g: "Answers",
    d: ["day", "need"],
    count: true,
    add: true,
    rows: F =>
      F.tasks
        .filter(t => !t.done)
        .map(t => ({ day: t.due, need: t.about, nid: F.needs.find(n => n.title === t.about)?.key ?? "", v: 1 })),
    def: { by: "day", k: "bars" }
  },
  need: {
    n: "Open needs",
    i: "briefcase",
    g: "Needs",
    d: ["client", "state", "team", "owner", "member"],
    count: true,
    add: true,
    rows: F => F.needs.map(f => ({ ...about(f), v: 1 })),
    def: { by: "client", k: "figure" }
  },
  left: {
    n: "Days left",
    i: "hourglass",
    g: "Needs",
    d: ["need", "client", "team"],
    unit: " days",
    rows: F => F.needs.filter(f => f.left != null).map(f => ({ ...about(f), v: f.left ?? 0 })),
    agg: l => (l.length ? Math.min(...l.map(r => r.v)) : 0),
    def: { by: "need", k: "bars", ord: "small" }
  },
  team: {
    n: "Team",
    i: "users-round",
    g: "People",
    d: ["member"],
    count: true,
    add: true,
    only: true,
    rows: F => F.team.map(b => ({ member: b.n, v: 1 })),
    def: { by: "member", k: "table" }
  },
  crm: {
    n: "CRM requests",
    i: "database",
    g: "Clients",
    d: ["client"],
    count: true,
    add: true,
    rows: F => F.requests.map(r => ({ client: r.client, v: 1 })),
    def: { by: "client", k: "figure" }
  }
};

export const KINDS: { [k in Kind]: [string, string] } = {
  flow: ["Flow", "chart-no-axes-gantt"],
  steps: ["Steps", "chart-bar-decreasing"],
  figure: ["Figure", "hash"],
  cols: ["Columns", "chart-column"],
  bars: ["Bars", "chart-bar"],
  tiles: ["Squares", "grid-3x3"],
  line: ["Line", "chart-line"],
  area: ["Area", "chart-area"],
  ring: ["Ring", "chart-pie"],
  share: ["Shares", "rectangle-horizontal"],
  dots: ["People", "chart-scatter"],
  table: ["Table", "table-2"]
};
export const KIND_IDS: Kind[] = [
  "flow",
  "steps",
  "figure",
  "cols",
  "bars",
  "tiles",
  "line",
  "area",
  "ring",
  "share",
  "dots",
  "table"
];

/** What the page itself is narrowed to: every chart follows it. */
export type Page = { client: string; need: string };

export type Item = { v: string; n: string; col: string; old?: boolean };
export type Result = {
  m: Measure;
  by: string;
  c: string;
  xs: Item[];
  cs: Item[];
  /** a value per split and colour part */
  V: number[][];
  /** a value per split */
  W: number[];
  tot: number;
  prev: number | null;
  max: number;
  n: number;
};

const passes = (r: Row, page: Page) =>
  (!page.client || r.client === undefined || r.client === page.client) &&
  (!page.need || r.nid === undefined || r.nid === page.need);

export function rowsOf(F: Facts, sp: { m: string; by?: string; c?: string; f?: Spec["f"] }, page: Page | null): Row[] {
  const m = MS[sp.m];
  let l = m.rows(F, sp.by === "stage" || sp.c === "stage" || !!sp.f?.stage?.length);
  /* a need counts for each of its members: the rows are repeated only when members are asked for */
  if (!m.only && m.d.includes("member") && (sp.by === "member" || sp.c === "member" || !!sp.f?.member?.length))
    l = l.flatMap(r => membersOf(F, r.nid).map(member => ({ ...r, member })));
  if (page) l = l.filter(r => passes(r, page));
  for (const [d, v] of Object.entries(sp.f ?? {}))
    if (v.length && m.d.includes(d)) l = l.filter(r => v.includes(String(r[d])));
  return l;
}

export function vals(F: Facts, d: string, l: Row[]): string[] {
  const seen = [...new Set(l.map(r => String(r[d])))],
    ord = DIM[d]?.ord?.(F);
  return ord ? ord.filter(v => seen.includes(v)) : seen;
}

export const hue = (F: Facts, d: string, v: string, i: number) =>
  d === "client"
    ? clientColour(F.clients, v)
    : d === "need"
      ? PALETTE[
          Math.min(
            5,
            F.needs.findIndex(n => n.need === v)
          )
        ] || PALETTE[5]
      : (d === "state" && v === "Paused") || v === "Other"
        ? PALETTE[5]
        : d === "wait"
          ? v === "Today"
            ? PALETTE[0]
            : "#dd7f16"
          : PALETTE[Math.min(i, 5)];

export function run(F: Facts, sp: Spec, page: Page): Result {
  const m = MS[sp.m];
  let l = rowsOf(F, sp, page),
    older: string[] = [],
    prev: number | null = null,
    tot: number | null = null;
  const by = sp.by && m.d.includes(sp.by) ? sp.by : "",
    c = sp.c && m.d.includes(sp.c) && sp.c !== by ? sp.c : "";
  const agg = (x: Row[]) => (m.agg ? m.agg(x) : sum(x));
  if (m.time) {
    const per = sp.per || 8,
      N = F.weekNames.length,
      cur = l.filter(r => num(r.i) >= N - per),
      old = l.filter(r => num(r.i) < N - per);
    if (per <= 4) prev = agg(old.filter(r => num(r.i) >= N - 2 * per));
    if (sp.cmp && per <= 4 && by === "week") older = F.weekNames.slice(0, N - per);
    l = older.length ? l : cur;
    tot = agg(cur);
  }
  let xs = by ? vals(F, by, l) : [""];
  const cs = c ? vals(F, c, l) : [""];
  if (by === "stage" && m.count && !sp.f?.stage?.length) xs = stages();
  if (by === "week") xs = older.length ? F.weekNames : F.weekNames.slice(-(sp.per || 8));
  const at = (x: string, k: string) => agg(l.filter(r => (!by || r[by] === x) && (!c || r[c] === k))),
    whole = (x: string) => agg(l.filter(r => !by || r[by] === x));
  let W = xs.map(whole);
  if (by && !DIM[by].ord) {
    const o = xs
      .map((_, i) => i)
      .sort((a, b) =>
        sp.ord === "small" ? W[a] - W[b] : sp.ord === "name" ? xs[a].localeCompare(xs[b]) : W[b] - W[a]
      );
    xs = o.map(i => xs[i]);
    W = o.map(i => W[i]);
  }
  let V = xs.map(x => cs.map(k => at(x, k)));
  if (sp.top && xs.length > sp.top && by && !DIM[by].ord) {
    xs = xs.slice(0, sp.top);
    if (m.count && m.add) {
      W = [...W.slice(0, sp.top), W.slice(sp.top).reduce((p, q) => p + q, 0)];
      V = [...V.slice(0, sp.top), cs.map((_, j) => V.slice(sp.top).reduce((p, q) => p + q[j], 0))];
      xs.push("Other");
    } else {
      W = W.slice(0, sp.top);
      V = V.slice(0, sp.top);
    }
  }
  if (sp.run && m.time && by === "week") {
    let a = cs.map(() => 0);
    V = V.map(r => (a = a.map((z, j) => z + r[j])));
    W = V.map(r => r.reduce((p, q) => p + q, 0));
  }
  const own = sp.col || PALETTE[0],
    same = by && !c && (["client", "state", "wait"].includes(by) || ["ring", "share", "figure"].includes(sp.k));
  return {
    m,
    by,
    c,
    xs: xs.map((v, i) => ({ v, n: v, old: older.includes(v), col: same && !sp.col ? hue(F, by, v, i) : own })),
    cs: cs.map((v, i) => ({ v, n: v, col: c ? hue(F, c, v, i) : "" })),
    V,
    W,
    /* someone who shares a need counts in each line and once in the total */
    tot: tot ?? agg(by === "member" || c === "member" ? rowsOf(F, { ...sp, by: "", c: "" }, page) : l),
    prev,
    max: Math.max(m.top || 0, ...W, 1),
    n: l.length
  };
}

export const fmt = (m: Measure, v: number) => (m.unit === "%" ? `${v}%` : String(v));
export const nameOf = (sp: Spec) =>
  sp.n ||
  (sp.m === "team" ? MS.team.n : "") ||
  (sp.m === "reach" && sp.by === "stage" ? "Funnel" : MS[sp.m].n + (sp.by ? ` by ${DIM[sp.by].n.toLowerCase()}` : ""));
export const colourable = (k: Kind) =>
  ["cols", "bars", "tiles", "line", "area", "steps", "flow", "table", "dots"].includes(k);

/** Whether a chart can show these data: {} yes, sw: it switches the split, no: why not. */
export function fits(sp: Spec, k: Kind): { no?: string; sw?: string } {
  const m = MS[sp.m],
    has = (d: string) => m.d.includes(d);
  if (m.only) return k === m.def.k ? {} : { no: "Needs the table" };
  if (k === "figure") return m.must ? { no: "Needs one total" } : {};
  if (k === "flow" || k === "steps")
    return sp.m !== "reach" ? { no: "Needs people reached" } : sp.by === "stage" ? {} : { sw: "stage" };
  if (k === "dots") return ["score", "years"].includes(sp.m) ? {} : { no: "Needs people with a score" };
  if (k === "line" || k === "area") {
    if (sp.by === "week" || sp.by === "stage") return {};
    const d = ["week", "stage"].find(has);
    return d ? { sw: d } : { no: "Needs weeks or stages" };
  }
  if (k === "ring" || k === "share") {
    if (!m.count) return { no: "Needs parts of a total" };
    if (sp.by && sp.by !== "week" && (m.add || sp.by !== "stage")) return {};
    const d = m.d.find(x => x !== "week" && (x !== "stage" || m.add));
    return { sw: d };
  }
  if (k === "tiles" && !m.count) return { no: "Needs people to count" };
  return sp.by ? {} : { sw: m.def.by };
}

/** Change one thing and keep what still works. */
export function set(sp: Spec, ch: Partial<Spec>): Spec {
  const o: Spec = { ...sp, ...ch },
    m = MS[o.m];
  if (ch.m && ch.m !== sp.m) {
    delete o.n;
    delete o.goal;
    if (!o.by || !m.d.includes(o.by)) o.by = m.def.by;
    if (!o.c || !m.d.includes(o.c)) o.c = m.def.c || "";
    o.f = Object.fromEntries(Object.entries(o.f ?? {}).filter(([d]) => m.d.includes(d)));
    if (m.time && !o.per) {
      o.per = 4;
      o.cmp = 1;
    }
    const f = fits(o, o.k);
    if (f.no || f.sw) o.k = m.def.k;
  }
  if (m.must) o.by = m.must;
  if (m.only) return { ...o, ...m.def, m: o.m };
  if (ch.k) {
    const f = fits(o, o.k);
    if (f.sw) {
      o.by = f.sw;
      if (o.c === f.sw) o.c = sp.by && m.d.includes(sp.by) && sp.by !== f.sw ? sp.by : "";
    }
  } else if ("by" in ch) {
    const f = fits(o, o.k);
    if (f.sw || f.no) o.k = !o.by ? "figure" : ["week", "stage"].includes(o.by) ? "cols" : "bars";
  }
  if (o.k === "figure" && (o.by === "stage" || o.by === "week") && !m.must)
    o.by = m.time ? "" : m.d.find(d => d !== "stage" && d !== "week") || "";
  if (["ring", "share", "figure"].includes(o.k) || o.c === o.by || !o.c || !m.d.includes(o.c)) o.c = "";
  return o;
}

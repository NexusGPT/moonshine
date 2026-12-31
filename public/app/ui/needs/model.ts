/* The needs as one table: its columns, views and words, without their drawing (table.tsx). The same model filters, sorts and
   groups the cards. */
import type { App, Need, Needs } from "../../../../src/screen-types.ts";
import { factOf } from "../need/facts.ts";
import { daysLeft } from "../need-dates.ts";
import { isMine } from "../need-owner.ts";
import * as list from "../needs-list.ts";
import { O01NEEDLIST as need, O01NEED, O01NEEDCLOSE, O01NEEDMADE, O01NEEDTPL } from "../screen-need.ts";
import { O01TEAM } from "../screen-team.ts";
import { type Col, type Model, tableModel } from "../table/model.ts";
import type { TSaved, TView } from "../table/rules.ts";
import { APPWORDS } from "../words.ts";

/** the needs the person sees: the page sets this before each drawing */
let now: { K: App; X: Needs } | undefined;
export const use = (K: App, X: Needs) => {
  now = { K, X };
};
export const here = () => {
  if (!now) throw new Error("the needs are not read yet");
  return now;
};
/** a need is a line by its place in the document, as every page names it */
export const idOf = (n: Need) => here().X.needs.indexOf(n);
export const needAt = (id: number | string): Need | undefined => here().X.needs[Number(id)];
export const needsAt = (ids: (number | string)[]) => ids.flatMap(id => needAt(id) ?? []);

export const stateOf = (n: Need) =>
  n.state === "filled" ? "Filled" : (O01NEEDCLOSE.said(n)?.label ?? (n.state === "paused" ? "Paused" : "Open"));
/** the closing day as the page of a need reads it, "" when none is set */
const closing = (n: Need) => factOf(n, "closes").value;
/** days to its closing day, below 0 once it has passed ("past" on the page of a need); null on a closed need or one with no day */
export const leftOf = (n: Need) => (closing(n) && !need.shut(n) ? daysLeft(closing(n)) : null);
export const closesSaid = (n: Need) => factOf(n, "closes").said.replace(` ${new Date().getFullYear()}`, "");

export const counts = (n: Need) => need.counts(n);
/** the people who wait for a yes or a no, as the page of the need counts them, closed or not */
export const review = (n: Need) => need.review(n);
export const weeks = (n: Need) => list.weeksOf(n);
export const owners = (n: Need) => need.owners(n);

const NO_DAY = 99999;
/** pause or start again, with the way back */
export function pause(ns: Need[], on: boolean) {
  const { K } = here();
  need.pause(K, ns, on);
  if (!ns.every(n => (n.state === "paused") === on && !need.shut(n))) return;
  K.toast(`${ns.length === 1 ? "Need" : `${ns.length} needs`} ${on ? "paused" : "running again"}`, () =>
    need.pause(K, ns, !on)
  );
}
const members = () => here().K.T.members;
const save = () => here().X.save("needs");

/** today's figure of a column, over the open needs */
function lineOf(id: string) {
  const open = here().X.needs.filter((n, i) => !need.shut(n) && !here().X.isHidden(here().X.needs, i)),
    sum = (f: (n: Need) => number) => `${open.reduce((a, n) => a + f(n), 0)} across the open needs`,
    step = (i: number) => sum(n => counts(n)[i] ?? 0);
  if (id === "rev") return sum(review);
  if (id === "rep") return step(3);
  if (id === "sub") return step(5);
  if (id === "sel") return step(1);
  if (id === "con") return step(2);
  if (id === "wks") return sum(n => weeks(n).at(-1) ?? 0) + " this week";
  return undefined;
}

function columns(): Col<Need>[] {
  const read = (id: string, l: string, w: number, more: Partial<Col<Need>>, g = "Need"): Col<Need> => ({
    id,
    l,
    w,
    g,
    v: () => "",
    say: `needs:col-${id}`,
    sayLine: lineOf(id),
    ...more
  });
  const num = (id: string, l: string, w: number, icon: string, v: (n: Need) => number, from: string): Col<Need> =>
    read(id, l, w, { t: "num", kind: "num", icon, v, from }, "People");
  const step = (i: number) => (n: Need) => counts(n)[i] ?? 0;
  return [
    read("co", "Client", 168, {
      t: "enum",
      kind: "one",
      icon: "building-2",
      group: true,
      v: n => n.client || "No client",
      from: "The client is chosen when the need is made."
    }),
    read("tm", "Team", 128, {
      t: "enum",
      kind: "one",
      icon: "users-round",
      group: true,
      free: true,
      options: (): string[] => [
        ...new Set(
          here()
            .X.needs.map(n => n.clientTeam)
            .filter(Boolean)
        )
      ],
      v: n => n.clientTeam || "",
      set: (n, v) => {
        n.clientTeam = String(v);
      },
      save
    }),
    read("fun", "Steps", 112, {
      t: "num",
      icon: "chart-no-axes-column-decreasing",
      v: n => counts(n).reduce((a, b) => a + b, 0),
      dir: ["Most people first", "Fewest people first"],
      from: "The bars count the people in each step, from the first to the last."
    }),
    num("rev", "To review", 100, "eye", review, "The search finds these people. Open the need to review them."),
    num("rep", APPWORDS.stage(3), 88, "reply", step(3), "The replies come from the Inbox."),
    num("sub", APPWORDS.stage(5), 106, "send", step(5), "A person counts here when the client has the profile."),
    num("sel", APPWORDS.stage(1), 96, "user-check", step(1), "The people you said yes to."),
    num("con", APPWORDS.stage(2), 104, "message-square", step(2), "The people who got a message."),
    read(
      "wks",
      "Last 8 weeks",
      132,
      {
        t: "num",
        icon: "chart-no-axes-column",
        v: n => weeks(n).at(-1) ?? 0,
        dir: ["Most first", "Fewest first"],
        from: "New people found in each of the last 8 weeks."
      },
      "People"
    ),
    read("own", "Owners", 112, {
      t: "list",
      kind: "many",
      icon: "user-check",
      options: () => members().map(m => m.n),
      v: n => owners(n).map(o => o.n),
      set: (n, v) => {
        const names = [v].flat().map(String);
        if (names.length) n.own = members().flatMap(m => (names.includes(m.n) ? [{ n: m.n, i: m.i, ind: [] }] : []));
      },
      save
    }),
    read("end", "Closes", 126, {
      t: "text",
      kind: "date",
      icon: "calendar-check",
      v: closing,
      set: (n, v) => {
        n.closes = String(v);
      },
      dir: ["Latest first", "Soonest first"],
      save
    }),
    read("days", "Days left", 100, {
      t: "num",
      kind: "num",
      u: "days",
      icon: "calendar-clock",
      /* no date is far off, so it matches no "closes within" filter */
      v: n => leftOf(n) ?? NO_DAY,
      from: "The days are counted to the closing date."
    }),
    read("st", "State", 130, {
      t: "enum",
      kind: "one",
      icon: "circle-dot",
      group: true,
      v: stateOf,
      from: "Pause, close or open it again from the menu of the line."
    }),
    read("on", "Open or closed", 130, {
      t: "enum",
      icon: "archive",
      v: n => (need.shut(n) ? "Closed" : "Open"),
      opts: ["Open", "Closed"]
    }),
    read("mine", "Mine", 90, { t: "enum", v: n => (isMine(here().X, n) ? "Mine" : "Not mine") }),
    read("team", "My team", 100, {
      t: "enum",
      v: n => {
        const team = O01TEAM.names(here().K);
        return !team.size || !n.own?.length || n.own.some(o => o.me || team.has(o.n)) ? "My team" : "Another team";
      }
    }),
    read("srch", "Searches", 90, { t: "num", kind: "num", icon: "search", v: n => need.searches(n) }, "Search"),
    read("ran", "Last search", 130, { t: "text", icon: "clock", v: n => need.lastRun(n) }, "Search"),
    read("crm", "CRM request", 150, { t: "text", icon: "database", v: n => need.crmFacts(n) }, "CRM")
  ];
}

const HIDE = ["tm", "sel", "con", "days", "st", "on", "mine", "team", "srch", "ran", "crm"];
const view = (id: string, name: string, f: TView["f"], sort: TView["sort"] = [{ k: "end", d: 1 }]): TSaved => ({
  id,
  name,
  say: `needs:view-${id}`,
  st: { f, sort, group: null, hide: HIDE, calc: { rev: "sum", rep: "sum", sub: "sum" } }
});
const open = { c: "on", op: "in", v: ["Open"] };

let made: Model<Need> | undefined;
export function needTable(): Model<Need> {
  if (!made) made = model();
  return made;
}
const model = () =>
  tableModel<Need>({
    id: "needs",
    title: "Needs",
    file: "needs",
    noun: ["need", "needs"],
    findIn: "Search, or describe the needs you look for",
    cells: true,
    steps: true,
    layouts: "cards",
    name: {
      say: "needs:col-name",
      l: "Need",
      g: "Need",
      w: 244,
      v: n => n.need,
      q: n => [n.need, n.client, n.clientTeam, n.team].filter(Boolean).join(" ")
    },
    cols: columns,
    rows: () => here().X.needs.filter((_, i) => !here().X.isHidden(here().X.needs, i)),
    key: idOf,
    views: [
      view("all", "Open", [open]),
      view("mine", "Mine", [open, { c: "mine", op: "in", v: ["Mine"] }]),
      view("team", "My team", [open, { c: "team", op: "in", v: ["My team"] }]),
      /* a late need stands in "Late" alone */
      view("soon", "Close this month", [open, { c: "days", op: "gte", v: "0" }, { c: "days", op: "lte", v: "31" }]),
      view("late", "Late", [open, { c: "days", op: "lte", v: "-1" }]),
      view("ans", APPWORDS.stage(3), [open, { c: "rep", op: "gte", v: "1" }]),
      view("pau", "Paused", [{ c: "st", op: "in", v: ["Paused"] }]),
      view("done", "Closed", [{ c: "on", op: "in", v: ["Closed"] }], [])
    ],
    phrases: [
      { say: "mine", f: { c: "mine", op: "in", v: ["Mine"] } },
      { say: "my needs", f: { c: "mine", op: "in", v: ["Mine"] } },
      { say: /(?<= )(?:closes?|closing|ends?) (?:this|next) week(?= )/, f: { c: "days", op: "lte", v: "10" } },
      { say: /(?<= )(?:closes?|closing|ends?) (?:soon|this month)(?= )/, f: { c: "days", op: "lte", v: "31" } }
    ],
    fields: { of: "need", key: n => O01NEED.key(n) },
    menu: rows => {
      const { K } = here(),
        running = rows.filter(n => !need.shut(n) && n.state !== "paused"),
        paused = rows.filter(n => !need.shut(n) && n.state === "paused"),
        closed = rows.filter(need.shut),
        open = rows.filter(n => !need.shut(n));
      return [
        ...(rows.length === 1
          ? [{ label: "Open the need", icon: "arrow-up-right", on: () => list.openNeed(K, here().X, rows[0]) }]
          : []),
        ...(paused.length ? [{ label: "Start again", icon: "play", on: () => pause(paused, false) }] : []),
        ...(running.length ? [{ label: "Pause the searches", icon: "pause", on: () => pause(running, true) }] : []),
        ...(rows.length === 1 ? [{ label: "Duplicate", icon: "copy", on: () => duplicate(rows[0]) }] : []),
        ...(closed.length ? [{ label: "Reopen", icon: "rotate-ccw", on: () => need.reopen(K, closed) }] : []),
        ...(open.length
          ? [
              {
                label: open.length > 1 ? "Close the needs…" : "Close the need…",
                icon: "circle-x",
                on: () => need.close(K, open, document.activeElement)
              }
            ]
          : [])
      ];
    },
    open: id => {
      const n = needAt(id);
      if (n) list.openNeed(here().K, here().X, n);
    },
    say: words => here().K.toast(words),
    redraw: () => here().K.redraw()
  });

/** a copy with what was asked and nobody in it, paused until it is started */
export function duplicate(n: Need) {
  const { K, X } = here(),
    copy = O01NEEDTPL.blank(X);
  Object.assign(copy, {
    need: `${n.need}, copy`,
    client: n.client,
    clientTeam: n.clientTeam,
    state: "paused",
    started: true,
    mine: true,
    i: X.needs.length,
    own: n.own,
    team: n.team,
    domain: n.domain,
    tone: n.tone,
    col: n.col
  });
  O01NEEDMADE.add(copy);
  X.needs.push(copy);
  X.save("needs");
  K.toast("Copied. It is paused until you start it", () => {
    X.needs.splice(X.needs.indexOf(copy), 1);
    X.save("needs");
    K.redraw();
  });
  K.redraw();
}

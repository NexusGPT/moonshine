/* Home (view o01-home): the needs of a person in figures, the people selected per week, the funnel, the latest needs and the
   tasks; with no need yet, the first steps. This file holds the figures and the filters; home/home.tsx draws them. */
import type { App, Counts, Member, Need, Needs, Screen } from "../../../src/screen-types.ts";
import { O01COPY } from "./copy.ts";
import { O01ME } from "./data.ts";
import type { Tile } from "./home/grid.ts";
import { dayAhead } from "./need-dates.ts";
import { isMine } from "./need-owner.ts";
import { addedOf } from "./need-people.ts";
import { byWeek } from "./needs/angles.ts";
import { firstTalk } from "./replies-waiting.ts";
import { O01FIG } from "./screen-dash.ts";
import { O01INBOX } from "./screen-inbox.ts";
import { O01NEED, O01NEEDPPL } from "./screen-need.ts";
import { O01TEAM } from "./screen-team.ts";
import { change, SETUP } from "./setup-card.ts";
import { shared } from "./shared.ts";
import { selectedOn } from "./step-days.ts";
import { AppStore } from "./store.ts";

/** what a person last chose on Home, kept in the database */
export type HomeView = {
  client: string;
  mine?: boolean;
  /** "" all needs, "mine", or a member's name */
  who?: string;
  days?: number;
  /** the tiles a person arranged; none for the first Home */
  layout?: Tile[];
};
export type CopyCounts = { people: number | null; clients: number | null; requests: number | null };

const FK: (keyof Counts)[] = ["found", "kept", "contacted", "replied", "interview", "submitted"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

let XX: Needs | undefined;
export function data(K: App) {
  if (XX) return XX;
  if (!shared.O01) throw new Error("the needs document is not built yet");
  XX = shared.O01(K);
  return XX;
}

export const view = (): HomeView => AppStore.get("ui.home", { client: "" }, 1);
/** The client a person had chosen on the old Dashboard: Home opens on it until they choose one here. */
export function savedClient(): string {
  const id = AppStore.me?.()?.userId,
    old = AppStore.get<{ by?: { [user: string]: { client?: string } } }>("ui.dash");
  return old?.by?.[id ? `u${id}` : "anon"]?.client ?? "";
}
export function choose(K: App, v: Partial<HomeView>) {
  Object.assign(view(), v);
  AppStore.save("ui.home");
  K.redraw();
}

/** Every client with a need, for the filter. */
export const clients = (X: Needs) => [...new Set(X.needs.filter(Boolean).map(n => n.client))];
export const filtered = () => !!(view().client || view().mine);
/** The needs of the filter, the closed ones too. */
function chosen(X: Needs) {
  const { client, mine } = view();
  return X.needs.filter(n => (!client || n.client === client) && (!mine || isMine(X, n)));
}
/** The open needs of the filter: a closed one is neither listed nor counted, as on the list of needs. */
export const needs = (X: Needs) => chosen(X).filter(n => X.needOpen(n));

/** How many people of a need reached each of the six steps: the Dashboard's figures. */
export function reached(K: App, n: Need) {
  try {
    return O01FIG.needCounts(K, n).map(v => +v || 0);
  } catch (e) {
    console.info(`[app home] figures of a need: ${e}`);
    return FK.map(k => +(n[k] ?? 0) || 0);
  }
}
export const reachedBy = (K: App, ns: Need[]) => FK.map((_, i) => sum(ns.map(n => reached(K, n)[i])));

/** The people who wait for an answer: one figure for the whole app, whatever Home is filtered by. */
export function waiting(K: App) {
  try {
    const v = +O01INBOX.waiting(K);
    if (Number.isFinite(v)) return v;
  } catch (e) {
    console.info(`[app home] replies waiting: ${e}`);
  }
  return data(K).real ? 0 : K.H.replies_waiting || 0;
}

/** The members of a need, "you" under the name the side bar shows. */
export function owners(n: Need): Member[] {
  const me = O01TEAM.me();
  return (n.own ?? []).map(b => (b.me && me?.n ? { ...b, n: me.n } : b));
}

/** The names of the last weeks, each its first day: the newest one holds today and the six days before. */
const weekNames = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const day = dayAhead((i + 1 - n) * 7 - 6);
    return `${day.getDate()} ${MON[day.getMonth()]}`;
  });

/** The people selected in the needs of a signed-in agency, each in the week it happened; the last eight weeks, the newest last. */
function weeksOfNeeds(K: App, X: Needs, ns: Need[]): Needs["weeks"] {
  const picked = ns.flatMap(n =>
      O01NEEDPPL.of(n)
        .all.filter(p => O01NEEDPPL.step(n, p) >= 1)
        .map(p => {
          const add = addedOf(n, p);
          return {
            /* written to with no day of a choice kept: they were selected by the day of the first message */
            on:
              selectedOn(p, String(n.id ?? X.needs.indexOf(n)), add && typeof add === "object" ? add : undefined) ||
              firstTalk(K, p, n.i),
            crm: p.src === "crm" || !!p.bo
          };
        })
    ),
    weeks = (crm: boolean) => byWeek(picked.filter(x => x.crm === crm).map(x => x.on)),
    search = weeks(false);
  return {
    labels: weekNames(search.length),
    linkedin: search,
    app: weeks(true),
    recent: 4
  };
}

/** SAMPLE: invented totals of the whole team; the needs of the filter get their share of them, by the people they kept. */
function sampleWeeks(X: Needs): Needs["weeks"] {
  const labels = weekNames(X.weeks.linkedin.length);
  if (!filtered()) return { ...X.weeks, labels };
  const kept = (ns: Need[]) => sum(ns.map(n => +(n.kept ?? 0) || 0)),
    share = kept(chosen(X)) / Math.max(1, kept(X.needs.filter(Boolean))),
    of = (a: number[]) => a.map(v => Math.round(v * share));
  return { ...X.weeks, labels, linkedin: of(X.weeks.linkedin), app: of(X.weeks.app) };
}

/** The people selected in each of the last weeks and in the period chosen; null while nobody was. */
export function weeks(K: App, X: Needs) {
  const any = (w: Needs["weeks"]) => w.linkedin.some((v, i) => v + (w.app[i] || 0) > 0),
    w = X.real ? weeksOfNeeds(K, X, chosen(X)) : sampleWeeks(X);
  if (!any(w)) return null;
  const days = view().days === 7 ? 7 : 30,
    span = days === 7 ? 1 : w.recent,
    all = w.linkedin.map((v, i) => ({ day: w.labels[i], search: v, crm: w.app[i] || 0, n: v + (w.app[i] || 0) })),
    from = all.length - span,
    now = sum(all.slice(from).map(x => x.n)),
    before = sum(all.slice(Math.max(0, from - span), from).map(x => x.n));
  return {
    days,
    all,
    from,
    top: Math.max(...all.map(x => x.n)),
    now,
    before,
    more: before ? Math.round(((now - before) / before) * 100) : null
  };
}

export function tick(K: App, i: number) {
  const X = data(K),
    t = X.tasks[i];
  if (!t) return;
  t.done = !t.done;
  X.save("tasks");
  K.redraw();
}
/** A task for a need, due tomorrow. */
export function addReminder(K: App, n: Need) {
  const X = data(K);
  X.tasks.push({
    t: `Follow up on ${n.need}`,
    s: n.need,
    due: "Tomorrow",
    on: dayAhead(1).toLocaleDateString("en-CA"),
    tone: "mute",
    ic: "bell",
    go: "o01-need"
  });
  X.save("tasks");
  K.redraw();
}

/** "Good evening, Mara": the first name of the team, else the one typed at sign-up; never one guessed from the e-mail. */
export function greeting(K: App) {
  const X = data(K),
    hr = new Date().getHours(),
    typed = O01ME?.named ? String(O01ME.name || "").trim() : "",
    who = X.real ? String(X.teamMe?.()?.first || "").trim() || typed.split(/\s+/)[0] : K.H.member.split(" ")[0];
  return [hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening", who].filter(Boolean).join(", ");
}

/* ---- before the first need: what the app's copy of the CRM holds, one light read each, once ---- */
type Read = { available?: boolean; stale?: boolean; total?: number } | null | undefined;
export const copied: { n: CopyCounts | null; asked: boolean } = { n: null, asked: false };
/** A count that could not be read is null: it is not shown, and nothing is made up. */
const countOf = (r: Read) =>
  r && r.available !== false && !r.stale && Number.isFinite(r.total) && (r.total ?? -1) >= 0 ? (r.total ?? null) : null;
async function openRequests(): Promise<Read> {
  const r = await fetch("/api/v3/copy/requests", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ open: true, limit: 1, offset: 0 })
  });
  return r.ok ? r.json() : null;
}
export async function readCopied(K: App) {
  if (copied.asked) return;
  copied.asked = true;
  const [people, clients, requests] = (
    await Promise.allSettled([
      O01COPY.people({ limit: 0, removed: "without" }, "o01hf"),
      O01COPY.clients({ limit: 1, offset: 0 }, "o01hf-c"),
      openRequests()
    ])
  ).map(r => (r.status === "fulfilled" ? countOf(r.value) : null));
  copied.n = { people, clients, requests };
  K.redraw();
}

/** A copy ended: what was counted is not true any more. */
export function recount(K: App) {
  O01COPY.forget();
  copied.asked = false;
  if (document.querySelector("[data-o01hf]")) void readCopied(K);
}

export const review = (n: Need) => O01NEED.review(n);

/** What this file did when the page loaded: main.ts calls it once, in the page's order. */
export function start() {
  const screen: Screen = {
    title: "Home",
    icon: "house",
    nav: "o01-home",
    states: [
      ["loaded", "Dashboard"],
      ["create", "Create new, open"]
    ],
    view: () => import("./home/home.tsx"),
    esc(K) {
      /* the page hears Escape before a dialog does */
      if (SETUP.sure) change(K, { sure: false });
      else if (K.state() !== "loaded") K.setState("loaded");
      else return;
      return true;
    },
    key(k, _e, K) {
      /* the keys the Create menu shows */
      const to = k === "n" ? "o01-newneed" : k === "s" ? "o01-sequences" : "";
      if (!to) return;
      K.go(to);
      return true;
    }
  };
  shared.SCREENS = { ...shared.SCREENS, "o01-home": screen };
}

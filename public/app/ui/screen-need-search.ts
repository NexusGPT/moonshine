/* A search started on a need's Searches tab stays in the need: the sentence is read where it was typed, "Run the search" turns the tab into
   that search, the four start windows open over the need, and "Full screen" goes to the page with "Back to the need" on it. searches/tab.tsx
   draws these parts of New search and of the page of a search with a kit of their own, whose state, redraw and moves stay in the need.
   The address keeps view=o01-need and tab=searches; an open search adds s=<its place in the list of searches>, so a reload opens it again. */

import { shared } from "./shared.ts";
import type { App, Need, Needs, Search } from "../../../src/screen-types.ts";
import { APP } from "../_kit/app.ts";
import { one, oneOf } from "./dom.ts";
import { keepInAddress } from "./page-address.ts";
import { dropRead, run as runSearch } from "./search/run.ts";
import { M } from "./search/state.ts";
import { enter as enterState, host, isWay, openFor } from "./search/visit.ts";
import { escOpen } from "./searches/keys.ts";

export type NeedHandles = {
  K: App;
  X: Needs;
  n: Need;
  key: string;
  list: () => Search[];
  repaint: () => void;
};
export type OpenSearch = { at: number; s: Search };

/** `reads` the need whose sentence is read in the tab, `st` the state of New search over the need, `focus` what takes the focus next */
const H: { reads: string | null; st: string; focus: string | null } = {
  reads: null,
  st: "loaded",
  focus: null
};
/** the need page's handles, given at each drawing of the tab */
let C: NeedHandles | null = null;

/* ---- the address: s names the open search ---- */
const sOf = () => {
  const v = new URLSearchParams(location.search).get("s");
  return v != null && /^\d+$/.test(v) ? +v : null;
};
const setS = (at: number | null) => {
  if (at != null) keepInAddress("tab", "searches");
  keepInAddress("s", at == null ? null : String(at));
};
const openOf = (X: Needs, list: Search[]): OpenSearch | null => {
  const at = sOf(),
    s = at == null ? undefined : X.searches[at];
  return at != null && s && list.includes(s) && !s.archived ? { at, s } : null;
};

/* ---- the kits: the app's own, with state, redraw and moves that stay in the need ---- */
const again = () => (document.body.dataset.cur === "o01-need" && C ? C.repaint() : APP.redraw());
const moves = (K: App) => ({
  arg: (): string | null => null,
  go(v: string, arg: string) {
    const at = v === "o01-searches" ? /(?:^|&)s=(\d+)/.exec(arg || "")?.[1] : null;
    return at != null && document.body.dataset.cur === "o01-need" ? open(+at) : K.go(v, arg);
  }
});
/** the kit of New search over the need */
const startKit = (K: App): App =>
  Object.assign(Object.create(K), moves(K), {
    state: () => H.st,
    setState(s: string) {
      if (s === "loaded") {
        /* what was just written is read in the tab, in place of the search that was open */
        setS(null);
        H.reads = C?.key ?? null;
        H.focus = "[data-s-sent]";
      } else if (!isWay(s)) return; /* "one", after the move to the search: it is open in the tab */
      H.st = s;
      if (s !== "loaded") enterState(startKit(K), s);
      again();
    },
    redraw: again,
    nsxClose() {
      H.st = "loaded";
      again();
      one(document, "#view [data-s-sq]")?.focus({ preventScroll: true });
    }
  });
/** the kit of the page of a search in the tab */
const pageKit = (K: App): App =>
  Object.assign(Object.create(K), moves(K), {
    state: () => "one",
    setState: (s: string) => (s === "loaded" ? close() : again()),
    redraw: again,
    arg: (n: string) => (n === "state" ? "one" : null)
  });

/* ---- the moves ---- */
/** Run search in the tab, or on the page of New search when it cannot start here */
function run(key: string, text: string) {
  if (!C) return openFor(APP, key, text);
  const K = startKit(C.K),
    t = text.trim();
  host(K, C.key, t || undefined);
  dropRead();
  H.reads = C.key;
  H.focus = "[data-s-sent]";
  /* nothing written: the criteria of the need, as "Select manually" runs them */
  H.st = t ? "loaded" : "manual";
  enterState(K, H.st);
  runSearch(K);
}
function openWay(w: string) {
  if (!C) return;
  host(C.K, C.key);
  H.st = w;
  /* what a way starts from: the open requests of the CRM, the field named */
  enterState(startKit(C.K), w);
  C.repaint();
}
/** Change: back to the sentence as it was typed */
function change() {
  dropRead();
  H.reads = null;
  again();
  const ta = oneOf(document, "#view [data-s-sq]", HTMLTextAreaElement);
  ta?.focus({ preventScroll: true });
  ta?.setSelectionRange(ta.value.length, ta.value.length);
}
function open(at: number) {
  if (H.reads) dropRead();
  Object.assign(H, { reads: null, st: "loaded", focus: ".srs-top h2" });
  setS(at);
  again();
}
function close() {
  setS(null);
  again();
  one(document, "#view [data-s-runsearch]")?.focus({ preventScroll: true });
}
export const O01NSX = {
  openOf,
  startKit,
  pageKit,
  run,
  open,
  openWay,
  change,
  close,
  way: () => (H.st === "loaded" ? null : H.st),
  /** the sentence of this need is being read, or stands read */
  readsFor: (key: string) => H.reads === key && !!(M.reading || M.read),
  fold: () => sOf() != null,
  /** each drawing of the tab: its handles, then the focus on what a move brought */
  drawn(ctx: NeedHandles) {
    C = ctx;
    const el = H.focus && one(document, `#view ${H.focus}`);
    if (!el) return;
    H.focus = null;
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  },
  /** Escape: of the open search first, then the sentence goes back to typing */
  esc(K: App) {
    if (sOf() != null) {
      if (escOpen(pageKit(K))) return true;
      close();
      return true;
    }
    if (!C || !O01NSX.readsFor(C.key)) return false;
    change();
    return true;
  },
  /** the need page after another screen: no start window stays open; a sentence that was read stays, for "Back to the need" */
  enter() {
    H.st = "loaded";
  }
};

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  shared.SCREENS = shared.SCREENS || {};
  /* Searches of every need: the one list of them all */
  shared.SCREENS["o01-every-search"] = {
    title: "Searches",
    icon: "search",
    nav: "o01-needs",
    states: [["loaded", "Every search"]],
    view: () => import("./searches/every.tsx")
  };
}

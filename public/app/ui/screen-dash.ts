/* The figures of the team's pipeline: how many people of a need reached each of the six steps, and how many stand at each.
   Home, the needs, Team and the address of the old Dashboard read them here; the address opens Home, which holds what the
   Dashboard showed. */
import type { App, Member, Need, Needs, Person } from "../../../src/screen-types.ts";

/** the people of a need, each with the step they are at (out: skipped there since), how many reached each step, and how many stand at it */
type Counted = { people: { p: Person; step: number; out: boolean }[]; c: number[]; now: number[] };
/** the counts the other screens read */
type Fig = { version: number; needCounts(K: App, n: Need): number[] };

import { O01NEED, O01NEEDPPL } from "./screen-need.ts";
import { shared } from "./shared.ts";
import { APPWORDS } from "./words.ts";

/** The funnel has four colours: with more than four clients, the three with the most people and the others together. */
export function fourLayers(of: { name: string; v: number[] }[]) {
  if (of.length <= 4) return of;
  const by = [...of].sort((a, b) => b.v[0] - a.v[0]),
    rest = by.slice(3);
  return [
    ...by.slice(0, 3),
    { name: `${rest.length} other clients`, v: rest[0].v.map((_, i) => rest.reduce((a, x) => a + x.v[i], 0)) }
  ];
}

export let O01FIG: Fig;
export let DASH: ReturnType<typeof model>;

/** What this file did when the page loaded: main.ts calls it once, in the page's order. */
export function start() {
  DASH = model();
}

function model() {
  let XX: Needs | undefined;
  const data = (K: App) => {
    if (XX) return XX;
    if (!shared.O01) throw new Error("the needs document is not built yet");
    return (XX = shared.O01(K));
  };
  const STEPS: string[] = APPWORDS.stages,
    KEYS: ("found" | "kept" | "contacted" | "replied" | "interview" | "submitted")[] = [
      "found",
      "kept",
      "contacted",
      "replied",
      "interview",
      "submitted"
    ];

  /* The people of a need and their steps come from the need page's one function (O01NEEDPPL, screen-need.ts), so Home and
     Team say what the need's People tab lists */
  const count = (n: Need): Counted => {
    const { all, people, saved } = O01NEEDPPL.of(n),
      here = new Set(people),
      at = all.map(p => ({ p, step: O01NEEDPPL.step(n, p), out: !here.has(p) }));
    /* a sample need holds its figures only, with no people */
    if (saved) {
      const c = KEYS.map(k => Number(n[k]) || 0);
      return { people: at, c, now: c.map((v, i) => Math.max(0, v - (c[i + 1] || 0))) };
    }
    return {
      people: at,
      c: STEPS.map((_, i) => at.filter(x => x.step >= i).length),
      now: STEPS.map((_, i) => at.filter(x => !x.out && x.step === i).length)
    };
  };
  /* what one draw has read already: every tile asks for the same needs. read() starts it afresh */
  let kept = new Map<Need, Counted>();
  const counted = (n: Need) => {
    const of = kept.get(n) ?? count(n);
    kept.set(n, of);
    return of;
  };
  const read = (K: App) => {
    data(K);
    kept = new Map();
  };
  /** how many people stand at each step now */
  const now = (needs: Need[]) => STEPS.map((_, i) => needs.reduce((a, n) => a + counted(n).now[i], 0));
  O01FIG = { version: 1, needCounts: (_K: App, n: Need) => count(n).c };

  const youB = (K: App, b: Member) => (b.me && K.H?.member ? { ...b, n: K.H.member } : b);

  /* the old Dashboard's address is Home's: the board holds its figures */
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-dash"] = {
    title: "Home",
    icon: "house",
    nav: "o01-home",
    states: [["loaded", "Home"]],
    view: () => import("./home/home.tsx")
  };

  return {
    read,
    data,
    counted,
    now,
    youB,
    need(_K: App, n: Need) {
      O01NEED.open(data(_K).needs.indexOf(n));
    }
  };
}

/* One object that grows into the page and goes back into what it came from: the person panel, or their line. The page is
   revealed out of the panel's place in its own position (nothing slides in), the list is covered by it, and the picture, the name,
   the actions and the marks travel from the one place to the other. Back is the same move the other way. A screen is drawn after
   its code is read, so a move waits for what it goes to. Without view transitions, or with reduced motion, the change is made at
   once. */
import type { App, Person } from "../../../../src/screen-types.ts";
import { byRecord } from "../people/copy.ts";
import { mode, Q } from "../people/members.ts";
import { back } from "../profile/state.ts";
import { addressOf } from "./address.ts";
import { inNeed } from "./walk.ts";

const still = () =>
  !document.startViewTransition ||
  document.visibilityState !== "visible" ||
  document.documentElement.classList.contains("still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  innerWidth <= 760;
const found = (css: string) => document.querySelector<HTMLElement>(css);
/** a part that is drawn a moment after its screen is asked for; null when it does not come */
async function drawn(css: string) {
  for (let i = 0; i < 150; i++) {
    const el = found(css);
    if (el) return el;
    await new Promise(r => setTimeout(r, 8));
  }
  return null;
}

const PANEL = "#view aside.pp-side",
  PAGE = "#view .ms-screen.pg",
  /* who they are, their needs and their fields: the part of the page that the panel was */
  COLUMN = "#view .ms-screen.pg .pg-l";

const name = (el: HTMLElement | null) => {
  if (el) el.style.viewTransitionName = "pp-col";
};
/** where the box stands on the screen, for the reveal of move.css */
function place(el: HTMLElement) {
  const r = el.getBoundingClientRect(),
    root = document.documentElement.style;
  root.setProperty("--pp-top", `${Math.max(0, r.top)}px`);
  root.setProperty("--pp-right", `${Math.max(0, innerWidth - r.right)}px`);
  root.setProperty("--pp-bottom", `${Math.max(0, innerHeight - r.bottom)}px`);
  root.setProperty("--pp-left", `${Math.max(0, r.left)}px`);
}

/** one move. "grow": the page comes out of the box at `from`. "shrink": the page goes into the box at `to`, which `change` draws.
    With `panel`, one card travels between the panel and the page's first column */
async function step(way: "grow" | "shrink", from: string, change: () => void, to: string, panel: boolean) {
  const a = found(from);
  if (!a || still()) {
    change();
    await drawn(to);
    return;
  }
  const root = document.documentElement,
    start = panel ? (way === "grow" ? a : found(COLUMN)) : null;
  const ends: HTMLElement[] = [];
  if (way === "grow") place(a);
  root.classList.add("pp-moving", `pp-${way}`);
  name(start);
  const t = document.startViewTransition(async () => {
    start?.style.removeProperty("view-transition-name");
    change();
    const b = await drawn(to);
    if (!b) return;
    if (way === "shrink") place(b);
    const end = panel ? (way === "grow" ? found(COLUMN) : b) : null;
    name(end);
    if (end) ends.push(end);
  });
  t.ready.catch(() => {});
  await t.finished.catch(() => {});
  for (const el of ends) el.style.removeProperty("view-transition-name");
  root.classList.remove("pp-moving", `pp-${way}`);
}

/** an object that is not a person (a client) grows from its panel into its page */
export const growTo = (change: () => void, to: string) => void step("grow", PANEL, change, to, false);

/** the page was opened out of the panel, so Back goes into it again */
let fromPanel = false;
for (const way of ["popstate", "click"] as const)
  globalThis.addEventListener?.(
    way,
    e => {
      if (e.type === "popstate" || (e.target instanceof Element && e.target.closest("[data-go]"))) fromPanel = false;
    },
    true
  );

/** from the side panel to the full page; a panel opened inside a need keeps the need around the page */
export function grow(K: App, p: Person) {
  const view = document.body.dataset.cur === "o01-need" ? "o01-profile" : "o01-person";
  fromPanel = true;
  void step("grow", PANEL, () => K.go(view, addressOf(p)), PAGE, true);
}
/** the line of the People table that holds this person */
const lineOf = (K: App, p: Person) =>
  (mode.copy ? [...byRecord(K)].find(([, x]) => x === p)?.[0] : undefined) ?? K.idx(p);
/** from the full page back to where one came from: the panel it grew out of, else the person's line */
export async function shrink(K: App, p: Person) {
  if (inNeed()) return step("shrink", PAGE, () => back(K, p), PANEL, true);
  const line = lineOf(K, p),
    row = `#view [data-t-row="${CSS.escape(String(line))}"]`,
    panel = fromPanel,
    go = () => {
      Q.open = panel ? line : null;
      K.go("o01-people");
      found(row)?.scrollIntoView({ block: "nearest" });
    };
  fromPanel = false;
  await step("shrink", PAGE, go, panel ? PANEL : row, panel);
  if (!panel && !still())
    found(row)?.animate([{ background: "#dfe8ff" }, { background: "#dfe8ff", offset: 0.45 }, {}], { duration: 900 });
}

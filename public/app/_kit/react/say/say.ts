/* A word that is explained: rest the pointer on it, put the keyboard on it or press it long on a phone, and a card says what it is.
   This file only listens and keeps the time; the card (card.tsx) is loaded the first time one is wanted. */
import type { ReactNode } from "react";

/** what stands in the card for one marked word; null: nothing to say */
export type Find = (el: Element) => ReactNode | Promise<ReactNode>;
export type Card = typeof import("./card.tsx");

const OPEN = 350,
  GLIDE = 70,
  HOLD = 500,
  LEAVE = 120;
const watched = new Map<string, Find>();
let card: Card | null = null,
  timer = 0,
  anchor: Element | null = null,
  down: { x: number; y: number } | null = null,
  listening = false,
  held = false;

const hide = () => {
  clearTimeout(timer);
  anchor = null;
  card?.close();
};
/* a button laid over a whole card (data-say-through) lets the words under it speak */
const under = (from: EventTarget | null, at?: { clientX: number; clientY: number }) =>
  at && from instanceof Element && from.closest("[data-say-through]")
    ? (document.elementsFromPoint(at.clientX, at.clientY).find(e => [...watched.keys()].some(s => e.matches(s))) ??
      from)
    : from;
const marked = (target: EventTarget | null, at?: { clientX: number; clientY: number }) => {
  const from = under(target, at);
  if (!(from instanceof Element)) return null;
  for (const [selector, find] of watched) {
    const el = from.closest(selector);
    if (el) return { el, find };
  }
  return null;
};
async function show(el: Element, find: Find, sheet = false) {
  card ??= await import("./card.tsx");
  const body = await find(el);
  if (!body || !el.isConnected || el !== anchor) return;
  card.open(el, body, sheet);
  held = sheet;
}
function wait(ms: number, hit: { el: Element; find: Find }, sheet = false) {
  timer = window.setTimeout(() => void show(hit.el, hit.find, sheet), ms);
}

function over(e: PointerEvent) {
  if (e.pointerType === "touch") return;
  const hit = marked(e.target, e);
  if (hit && hit.el === anchor) return;
  clearTimeout(timer);
  /* a press asks for the result, so no card opens on the same spot after it */
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 24) return;
  down = null;
  anchor = hit?.el ?? null;
  if (!hit) timer = window.setTimeout(() => card?.close(), LEAVE);
  /* from one word to the next the card glides: it does not close and open */ else
    wait(card?.isOpen() ? GLIDE : OPEN, hit);
}
function press(e: PointerEvent) {
  held = false;
  down = { x: e.clientX, y: e.clientY };
  hide();
  const hit = e.pointerType === "touch" ? marked(e.target, e) : null;
  if (!hit) return;
  anchor = hit.el;
  wait(HOLD, hit, true);
}
/* a long press that opened the card asked for the words, not for what the button does */
function spent(e: Event) {
  if (!held) return;
  held = false;
  e.preventDefault();
  e.stopPropagation();
}
/* a finger that lifts or moves before the card opened meant the press itself */
const lift = (e: PointerEvent) => {
  if (e.pointerType !== "touch") return;
  if (!card?.isOpen()) clearTimeout(timer);
};
function focus(e: FocusEvent) {
  if (!(e.target instanceof Element) || !e.target.matches(":focus-visible")) return;
  const inner = [...watched.keys()].map(s => e.target instanceof Element && e.target.querySelector(s)).find(Boolean),
    hit = marked(e.target) ?? marked(inner || null);
  if (!hit) return hide();
  clearTimeout(timer);
  anchor = hit.el;
  wait(OPEN, hit);
}
function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener("pointerover", over);
  /* under a covering button no pointerover tells one word from the next */
  document.addEventListener("pointermove", e =>
    e.target instanceof Element && e.target.closest("[data-say-through]") ? over(e) : null
  );
  document.addEventListener("focusin", focus);
  document.addEventListener("pointerdown", press, true);
  document.addEventListener("pointerup", lift, true);
  document.addEventListener("pointercancel", lift, true);
  document.addEventListener("click", spent, true);
  for (const name of ["keydown", "wheel"] as const) document.addEventListener(name, hide, true);
  document.defaultView?.addEventListener("resize", hide);
  /* the long press is ours where a word is explained */
  document.addEventListener("contextmenu", e => (marked(e.target) && card?.isOpen() ? e.preventDefault() : null), true);
}

/** marks the words `selector` matches as explained by `find`; returns what ends it */
export function watchSay(selector: string, find: Find) {
  watched.set(selector, find);
  listen();
  return () => {
    watched.delete(selector);
    hide();
  };
}

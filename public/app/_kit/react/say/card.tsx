/* The one card of every explanation: in the browser's top layer, under its word (above where there is no room), gliding to the next
   word, never over the word itself; on a phone a sheet at the foot. */
import { createElement, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import "./card.css";

let box: HTMLDivElement | null = null,
  root: Root | null = null,
  shut = 0,
  turn = 0;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const GAP = 9;

export const isOpen = () => !!box?.matches(":popover-open") && !box.hasAttribute("data-leaving");

/** where the card stands: under the word, else over it, else beside it; inside the window in every case */
export function spot(
  word: { left: number; right: number; top: number; bottom: number },
  w: number,
  h: number,
  vw: number,
  vh: number
) {
  const keep = (v: number, max: number) => Math.max(8, Math.min(max, v)),
    x = keep(word.left - 14, vw - w - 8);
  if (word.bottom + GAP + h <= vh - 8) return { x, y: word.bottom + GAP, from: "top" };
  if (word.top - GAP - h >= 8) return { x, y: word.top - GAP - h, from: "bottom" };
  const right = word.right + GAP + w <= vw - 8;
  return {
    x: keep(right ? word.right + GAP : word.left - GAP - w, vw - w - 8),
    y: keep(word.top - h / 2, vh - h - 8),
    from: "top"
  };
}

function make(into: Element) {
  if (!box) {
    box = document.createElement("div");
    box.className = "say-card";
    box.popover = "manual";
    box.setAttribute("role", "tooltip");
    root = createRoot(box);
  }
  if (box.parentElement !== into) into.append(box);
  return box;
}

export function open(word: Element, body: ReactNode, sheet: boolean) {
  const was = isOpen(),
    el = make(word.closest("dialog") ?? document.body);
  clearTimeout(shut);
  el.removeAttribute("data-leaving");
  el.toggleAttribute("data-sheet", sheet);
  /* a new key each time: the picture plays again */
  flushSync(() => root?.render(createElement("div", { key: ++turn, className: "say-body" }, body)));
  /* shown anew, it goes over whatever opened since */
  if (el.matches(":popover-open")) el.hidePopover();
  el.showPopover();
  if (sheet) return void el.removeAttribute("style");
  const at = spot(word.getBoundingClientRect(), el.offsetWidth, el.offsetHeight, innerWidth, innerHeight),
    old = el.style.translate;
  el.style.translate = `${at.x}px ${at.y}px`;
  if (calm()) return;
  if (was && old)
    el.animate([{ translate: old }, { translate: el.style.translate }], {
      duration: 200,
      easing: "cubic-bezier(.3,.9,.25,1)"
    });
  else
    el.animate(
      [
        { opacity: 0, transform: `translateY(${at.from === "top" ? -6 : 6}px) scale(.97)` },
        { opacity: 1, transform: "none" }
      ],
      { duration: 180, easing: "cubic-bezier(.2,.9,.2,1)" }
    );
}

export function close() {
  const el = box;
  if (!el?.matches(":popover-open") || el.hasAttribute("data-leaving")) return;
  el.setAttribute("data-leaving", "");
  clearTimeout(shut);
  shut = window.setTimeout(
    () => {
      el.hidePopover();
      el.removeAttribute("data-leaving");
      flushSync(() => root?.render(null));
    },
    calm() ? 0 : 100
  );
}

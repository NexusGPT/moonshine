/* A move from one state of the page to the next, drawn as one movement.

   travel(change): what carries the same view-transition-name before and after travels from the one place to the other; "sqm"
   and "sqn" are a sequence's map and its steps.
   travel(change, "down" | "up"): a move from page to page. Only the page is captured, so the menu, the demo line and a press
   stay live: the old page stays until the new one is drawn and fades, the new one comes 8 px from the side of its entry in
   the menu (travel.css). `change` must draw at once (flushSync, or K.redraw). */

export const still = () =>
  document.visibilityState !== "visible" ||
  document.documentElement.classList.contains("still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const HEAVY = 1200;
let running: ViewTransition | null = null;

export function travel(change: () => void, page?: "down" | "up") {
  const root = document.documentElement;
  /* a second move before the end of the first skips it: the last one wins, nothing waits */
  running?.skipTransition();
  if (!document.startViewTransition || still()) return change();
  /* leaving a very long list, a picture of it costs more than the move may: the new page alone comes in */
  const view = page ? document.getElementById("view") : null;
  if (view && view.getElementsByTagName("*").length > HEAVY) {
    change();
    view.animate([{ opacity: 0.6, translate: `0 ${page === "up" ? -8 : 8}px` }, {}], {
      duration: 180,
      easing: "cubic-bezier(0.1, 0.9, 0.2, 1)"
    });
    return;
  }
  if (page) root.dataset.move = page;
  const t = document.startViewTransition(change);
  running = t;
  const over = () => {
    if (running !== t) return;
    running = null;
    delete root.dataset.move;
  };
  t.ready.catch(() => {});
  t.finished.then(over, over);
}

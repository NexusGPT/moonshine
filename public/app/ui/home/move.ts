/* A list in which one line is open: a choice moves in one movement. The pale ground glides to the new line (the kit's marker),
   every other line slides from where it stood, the closing text leaves at once and the opening one comes when its room is made.
   A second press takes over from where things are seen. With motion turned down, nothing moves. */
import { useLayoutEffect, useRef, type RefObject } from "react";
import { useGlide } from "../../_kit/react/glide.ts";
import { still } from "../../_kit/react/travel.ts";

const EASE = "cubic-bezier(0.2, 0.9, 0.2, 1)";
type Was = {
  sig: string;
  tab: string;
  open: string;
  text: HTMLElement | null;
  /* where each line was last seen, in the list */
  tops: Map<string, number>;
};

const rows = (list: HTMLElement) => [...list.querySelectorAll<HTMLElement>("[data-hm-row]")];
const id = (row: HTMLElement) => row.dataset.hmRow ?? "";
/* what a line holds moves, never the line's own box: the marker measures that box at any moment */
const parts = (row: HTMLElement) => [...row.children].filter(e => !e.classList.contains("gone"));
const shift = (row: HTMLElement) => {
  const first = row.firstElementChild,
    t = first ? getComputedStyle(first).transform : "none";
  return t === "none" ? 0 : new DOMMatrixReadOnly(t).m42;
};

/* the text of the line that closed, left where it was while it goes; `by`: how far its line has moved from there */
function ghost(row: HTMLElement, text: HTMLElement, by: number) {
  const copy = text.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return;
  const from = text.querySelector("textarea"),
    to = copy.querySelector("textarea");
  if (from && to) to.value = from.value;
  for (const e of copy.querySelectorAll("[data-hm-send]")) e.removeAttribute("data-hm-send");
  copy.classList.add("gone");
  copy.style.translate = `0 ${by}px`;
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  row.append(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, easing: "ease-out", fill: "forwards" }).onfinish =
    () => copy.remove();
}

/** `sig`: changes when the lines or the open one change; `tab`: the list that shows */
export function useMove(list: RefObject<HTMLDivElement | null>, sig: string, tab: string) {
  const was = useRef<Was | null>(null),
    moved = useRef<Map<string, number>>(new Map());
  /* before anything is measured: note where the lines are seen, then stop what moves them */
  useLayoutEffect(() => {
    const el = list.current;
    moved.current = new Map();
    if (!el || was.current?.sig === sig) return;
    for (const row of rows(el)) {
      moved.current.set(id(row), shift(row));
      /* a closing text still fading goes now: a second press never leaves it behind */
      for (const e of row.querySelectorAll(".ex.gone")) e.remove();
      for (const a of row.getAnimations({ subtree: true })) a.cancel();
    }
  });
  const marks = useGlide(list, ".r7.op", ".r7", "data-hm-row");
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const all = rows(el),
      open = all.find(r => r.classList.contains("op")),
      w = was.current;
    if (w && w.sig !== sig && !still()) {
      if (w.tab !== tab) {
        /* the pointer's ground was on a line of the other list */
        if (marks.under.current) marks.under.current.style.opacity = "0";
        el.animate([{ opacity: 0.3, translate: `${tab === "tasks" ? 8 : -8}px 0` }, {}], {
          duration: 160,
          easing: EASE
        });
      } else {
        for (const row of all) {
          const before = w.tops.get(id(row));
          if (before === undefined) {
            row.animate([{ opacity: 0 }, {}], { duration: 200, delay: 80, fill: "backwards" });
            continue;
          }
          const dy = before + (moved.current.get(id(row)) ?? 0) - row.offsetTop;
          if (Math.abs(dy) > 0.5) {
            const way = [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
              how = { duration: 260, easing: EASE };
            for (const part of parts(row)) part.animate(way, how);
            /* the hairline above it goes with it */
            row.animate(way, { ...how, pseudoElement: "::before" });
          }
        }
        const next = open ? id(open) : "";
        if (next !== w.open) {
          open
            ?.querySelector(".ex")
            ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 120, fill: "backwards" });
          const old = all.find(r => id(r) === w.open);
          if (old && w.text)
            ghost(
              old,
              w.text,
              (w.tops.get(w.open) ?? old.offsetTop) + (moved.current.get(w.open) ?? 0) - old.offsetTop
            );
        }
      }
    }
    was.current = {
      sig,
      tab,
      open: open ? id(open) : "",
      text: open?.querySelector<HTMLElement>(".ex:not(.gone)") ?? null,
      tops: new Map(all.map(r => [id(r), r.offsetTop]))
    };
  });
  return marks;
}

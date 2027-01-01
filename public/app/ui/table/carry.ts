/* What the hand carries: a press that moves becomes a drag; Escape lets go without a change; near an edge the table goes on. */

export type Drag = {
  start?(e: PointerEvent): void;
  move(dx: number, dy: number, e: PointerEvent): void;
  /** `dropped` is false when Escape took it back */
  end(dropped: boolean, e: PointerEvent): void;
  /** the class of the body while it lasts, for the cursor */
  cursor?: string;
  /** how far a press moves before it is a drag */
  from?: number;
};

/** true once after a drag, so that the click that ends it does nothing */
export const dragged = { just: false };

export function drag(down: PointerEvent, d: Drag) {
  const x = down.clientX,
    y = down.clientY,
    cursor = d.cursor ?? "mt-carrying";
  let on = false,
    last = down;
  const move = (e: PointerEvent) => {
    last = e;
    if (!on) {
      if (Math.hypot(e.clientX - x, e.clientY - y) < (d.from ?? 5)) return;
      on = true;
      document.body.classList.add(cursor);
      d.start?.(e);
    }
    d.move(e.clientX - x, e.clientY - y, e);
  };
  const stop = (dropped: boolean) => {
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", cancel);
    removeEventListener("keydown", key, true);
    document.body.classList.remove(cursor);
    if (!on) return;
    dragged.just = true;
    setTimeout(() => (dragged.just = false));
    d.end(dropped, last);
  };
  const up = () => stop(true),
    cancel = () => stop(false),
    key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !on) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      stop(false);
      addEventListener(
        "pointerup",
        () => {
          dragged.just = true;
          setTimeout(() => (dragged.just = false));
        },
        { once: true }
      );
    };
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", cancel);
  addEventListener("keydown", key, true);
}

/** while something is carried near an edge of the box, the box scrolls on; returns the stop */
export function edges(box: HTMLElement, where: () => PointerEvent | null, way: "x" | "y", moved: () => void) {
  let frame = 0;
  const step = () => {
    const e = where(),
      r = box.getBoundingClientRect();
    if (e) {
      const a = way === "y" ? e.clientY - r.top - 34 : e.clientX - r.left - 60,
        b = way === "y" ? r.bottom - 36 - e.clientY : r.right - e.clientX,
        by = a < 36 ? -Math.min(14, (36 - a) / 3) : b < 36 ? Math.min(14, (36 - b) / 3) : 0;
      if (by && a > -80 && b > -80) {
        const was = way === "y" ? box.scrollTop : box.scrollLeft;
        if (way === "y") box.scrollTop += by;
        else box.scrollLeft += by;
        if (was !== (way === "y" ? box.scrollTop : box.scrollLeft)) moved();
      }
    }
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const EASE = "cubic-bezier(.2,.9,.2,1)";

/** the lines of a small list (columns, sorts) carried up and down; `go` gets the place left and the place taken */
export function carryInList(
  down: PointerEvent,
  el: HTMLElement,
  selector: string,
  go: (from: number, to: number) => void
) {
  const all = [...(el.parentElement?.querySelectorAll<HTMLElement>(selector) ?? [])],
    from = all.indexOf(el),
    high = el.offsetHeight;
  if (from < 0) return;
  down.preventDefault();
  let to = from;
  drag(down, {
    from: 3,
    start: () => el.classList.add("at"),
    move(_x, y) {
      const by = Math.max(-from * high, Math.min((all.length - 1 - from) * high, y));
      el.style.transform = `translateY(${by}px)`;
      to = Math.max(0, Math.min(all.length - 1, from + Math.round(by / high)));
      all.forEach((r, i) => {
        if (i === from) return;
        r.style.transition = `transform .18s ${EASE}`;
        r.style.transform = `translateY(${i > from && i <= to ? -high : i < from && i >= to ? high : 0}px)`;
      });
    },
    end(dropped) {
      for (const r of all) {
        r.style.transform = r.style.transition = "";
        r.classList.remove("at");
      }
      if (dropped && to !== from) go(from, to);
    }
  });
}

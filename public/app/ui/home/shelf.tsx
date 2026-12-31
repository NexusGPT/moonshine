/* Edit's list of figures stands in the menu's own place: it slides in over the menu and fades out again, and the board never
   moves. On a phone, where the menu is a bar at the bottom, it slides in over the page. */
import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { calm } from "./paint.ts";

const PHONE = () => innerWidth <= 760;

export function Shelf({ open, children }: { open: boolean; children: ReactNode }) {
  const [held, setHeld] = useState(open),
    [at, setAt] = useState({ left: 0, top: 0 });
  if (open && !held) setHeld(true);
  useLayoutEffect(() => {
    if (!open) return;
    const side = document.getElementById("side"),
      put = () => {
        const r = side?.getBoundingClientRect();
        setAt(PHONE() || !r ? { left: 0, top: 0 } : { left: r.left, top: r.top });
      };
    put();
    addEventListener("resize", put);
    /* the menu under the list takes no press and no key */
    if (side && !PHONE()) side.inert = true;
    return () => {
      removeEventListener("resize", put);
      if (side) side.inert = false;
    };
  }, [open]);
  /* leaving: the menu under the list shows nothing until the list has faded, so no two words lie on each other */
  useLayoutEffect(() => {
    const side = document.getElementById("side");
    if (open || !held || !side || PHONE()) return;
    side.classList.add("o01hm-away");
    return () => side.classList.remove("o01hm-away");
  }, [open, held]);
  /* with motion turned down nothing ends, so the list leaves at once */
  useEffect(() => {
    if (!open && calm()) setHeld(false);
  }, [open]);
  if (!held) return null;
  return createPortal(
    <div
      className={`o01hm-all o01hm-shelf ${open ? "in" : "out"}`}
      style={at}
      onAnimationEnd={e => {
        if (e.target === e.currentTarget && !open) setHeld(false);
      }}
    >
      {children}
    </div>,
    document.body
  );
}

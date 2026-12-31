/* The bar of the ticked lines: centred on the list, not on the window. What does not fit on its one line goes behind "...",
   the last actions first. */
import { Button } from "@astryxdesign/core/Button";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../../_kit/react/kit.tsx";

export function BulkBar({ noun, list, children }: { noun: string; list: () => Element | null; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null),
    [more, setMore] = useState(false),
    [over, setOver] = useState(0),
    fit = () => {
      const el = bar.current,
        box = list()?.getBoundingClientRect();
      if (!el || !box) return;
      el.style.left = `${Math.round(box.left + box.width / 2)}px`;
      el.style.maxWidth = `${Math.round(box.width - 16)}px`;
      const acts = [...el.children].filter(c => !c.matches("[data-mt-own]"));
      for (const a of acts) a.classList.remove("mt-over");
      let n = 0;
      for (const a of [...acts].reverse()) {
        if (el.scrollWidth <= el.clientWidth + 1) break;
        a.classList.add("mt-over");
        a.setAttribute("style", `--at:${n++}`);
        el.classList.add("mt-full");
      }
      el.classList.toggle("mt-full", n > 0);
      setOver(n);
    };
  useLayoutEffect(fit);
  // biome-ignore lint/correctness/useExhaustiveDependencies: one watcher for the life of the bar
  useEffect(() => {
    const seen = new ResizeObserver(fit),
      box = list();
    if (box) seen.observe(box);
    return () => seen.disconnect();
  }, []);
  return (
    <div
      ref={bar}
      className={`ms-bulk mt-bulk ${more ? "mt-more" : ""}`}
      role="toolbar"
      aria-label={`Ticked ${noun}`}
      data-t-bulk=""
    >
      {children}
      {over ? (
        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          label="More actions"
          icon={<Icon name="more-horizontal" />}
          aria-expanded={more}
          onClick={() => setMore(!more)}
          data-mt-own=""
          data-mt-more=""
        />
      ) : null}
    </div>
  );
}

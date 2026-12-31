/* A chart in its box: drawn at the box's true size, drawn again when the box or the figures change, with a card under the
   pointer that says what the mark stands for. */
import { type MouseEvent, useLayoutEffect, useRef } from "react";
import type { Facts } from "./facts.ts";
import { hover, leave } from "./hover.ts";
import { drawn, paint } from "./paint.ts";
import type { Page, Spec } from "./query.ts";

/** what a press on a chart named: a split and its value */
export type Part = { d: string; v: string; x: number; y: number; at: HTMLElement };

export function partOf(el: Element, target: EventTarget | null): { d: string; v: string } | null {
  if (!(target instanceof Element)) return null;
  const s = drawn.get(el)?.scene;
  if (!s) return null;
  const q = s.q,
    band = target.closest(".bd"),
    person = target.closest("[data-person]"),
    mark = target.closest("[data-hx],[data-i].ar");
  if (band && q.c) return { d: q.c, v: band.getAttribute("data-band") ?? "" };
  if (person) return { d: "person", v: person.getAttribute("data-person") ?? "" };
  if (mark) {
    const i = Number(mark.getAttribute("data-hx") ?? mark.getAttribute("data-i"));
    return q.xs[i] ? { d: q.by, v: q.xs[i].v } : null;
  }
  return null;
}

export function Chart(props: {
  F: Facts;
  page: Page;
  spec: Spec;
  name: string;
  /** the pointer opens no card and a press does nothing */
  still?: boolean;
  onPart?: (p: Part) => void;
}) {
  const el = useRef<HTMLDivElement>(null),
    now = useRef(props);
  now.current = props;
  useLayoutEffect(() => {
    if (el.current) paint(el.current, props.F, props.page, props.spec, props.name);
  });
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    let frame = 0;
    const seen = new ResizeObserver(() => {
      const was = drawn.get(box)?.size;
      if (was && was !== `${Math.floor(box.clientWidth)}x${Math.floor(box.clientHeight)}`) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const p = now.current;
          paint(box, p.F, p.page, p.spec, p.name, true);
        });
      }
    });
    seen.observe(box);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      leave(box);
    };
  }, []);
  const press = (e: MouseEvent) => {
    const p = el.current ? partOf(el.current, e.target) : null;
    if (!p || !el.current || !props.onPart) return;
    leave(el.current);
    props.onPart({ ...p, x: e.clientX, y: e.clientY, at: el.current });
  };
  return (
    // biome-ignore lint/a11y: every part a press reaches is also a filter pill and a figure the keyboard reaches
    <div
      ref={el}
      className="o01hm-ch ch"
      data-hm-chart={props.spec.m}
      onClick={press}
      onPointerMove={e => !props.still && e.pointerType !== "touch" && el.current && hover(el.current, e.nativeEvent)}
      onPointerLeave={() => el.current && leave(el.current)}
    />
  );
}

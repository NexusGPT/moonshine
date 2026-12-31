/* What a file of pages shares: the bar (thumbnails, zoom, fit width, page n of N), the scroll that says which page is in view, the zoom
   that follows the width of the frame, and the moment a page comes near. */
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { Hit } from "../../../_kit/react/button.tsx";
import { Icon } from "../../../_kit/react/kit.tsx";
import { clamp, REDUCED } from "../html.ts";
import type { ViewPlace } from "../types.ts";
import { Tool } from "./parts.tsx";

/** true once the element has come near the part of `root` that shows */
export function useNear(el: RefObject<Element | null>, root: RefObject<Element | null>, margin: string) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !el.current) return;
    const io = new IntersectionObserver(es => es.some(e => e.isIntersecting) && setNear(true), {
      root: root.current,
      rootMargin: margin
    });
    io.observe(el.current);
    return () => io.disconnect();
  }, [near, el, root, margin]);
  return near;
}

/** the zoom of a file whose pages are `width` wide: the frame's width until a person picks one */
export function useZoom(
  place: ViewPlace,
  pages: RefObject<HTMLDivElement | null>,
  width: number,
  most: [number, number]
) {
  const [room, setRoom] = useState(0),
    [own, setOwn] = useState<number | null>(typeof place.zoom === "number" ? place.zoom : null);
  useEffect(() => {
    const el = pages.current;
    if (!el) return;
    setRoom(el.clientWidth);
    const ro = new ResizeObserver(() => setRoom(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [pages]);
  const fit = width && room ? clamp((room - 40) / width, most[0], most[1]) : 1,
    zoom = own ?? fit;
  const set = (z: number | null) => {
    place.zoom = z ?? "fit";
    setOwn(z);
  };
  return {
    zoom,
    into: () => set(Math.min(most[1], +(zoom * 1.25).toFixed(3))),
    out: () => set(Math.max(most[0], +(zoom / 1.25).toFixed(3))),
    fit: () => set(null)
  };
}

/** which page is in view, and the way to one */
export function usePaging(place: ViewPlace, pages: RefObject<HTMLDivElement | null>, count: number) {
  const [page, setPage] = useState(place.page ?? 1),
    frame = useRef(0);
  const at = (n: number) => pages.current?.querySelector<HTMLElement>(`[data-ned-page="${n}"]`) ?? null;
  const top = (el: HTMLElement) =>
    el.getBoundingClientRect().top -
    (pages.current?.getBoundingClientRect().top ?? 0) +
    (pages.current?.scrollTop ?? 0);
  const go = (n: number, smooth = true) => {
    const el = at(clamp(n, 1, count || 1));
    if (el) pages.current?.scrollTo({ top: top(el) - 12, behavior: smooth && !REDUCED() ? "smooth" : "auto" });
  };
  const onScroll = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const box = pages.current;
      if (!box) return;
      const line = box.scrollTop + box.clientHeight * 0.3;
      let now = 1;
      for (let n = 1; n <= count; n++) {
        const el = at(n);
        if (!el || top(el) > line) break;
        now = n;
      }
      place.page = now;
      setPage(now);
    });
  };
  return { page, go, onScroll };
}

type BarProps = {
  word: "Page" | "Slide";
  count: number;
  zoom: ReturnType<typeof useZoom>;
  paging: ReturnType<typeof usePaging>;
  thumbs?: { on: boolean; flip: () => void };
  /** stepping with arrows, for the files that have no search */
  arrows?: boolean;
  children?: ReactNode;
};

export function Bar({ word, count, zoom, paging, thumbs, arrows, children }: BarProps) {
  const [typed, setTyped] = useState<string | null>(null),
    name = `${word} thumbnails`,
    send = () => {
      if (typed != null) paging.go(Number(typed) || 1);
      setTyped(null);
    };
  return (
    <div className="ned-vtb pdf">
      {thumbs ? (
        <>
          <Tool
            label={name}
            icon="panel-left"
            className={`ned-ib ${thumbs.on ? "on" : ""}`}
            data-th=""
            onClick={thumbs.flip}
          />
          <span className="ned-sep" />
        </>
      ) : null}
      <Tool label="Zoom out" icon="zoom-out" data-zo="" onClick={zoom.out} />
      <b className="ned-zv">{Math.round(zoom.zoom * 100)}%</b>
      <Tool label="Zoom in" icon="zoom-in" data-zi="" onClick={zoom.into} />
      <Tool label="Fit width" icon="move-horizontal" data-zf="" onClick={zoom.fit} />
      <span className="ned-sep" />
      {arrows ? (
        <Tool
          label={`Previous ${word.toLowerCase()}`}
          icon="chevron-up"
          data-sp=""
          onClick={() => paging.go(paging.page - 1)}
        />
      ) : null}
      <span className="ned-pg">
        {word}{" "}
        <input
          className="ned-pn"
          aria-label={`${word} number`}
          value={typed ?? String(paging.page)}
          onChange={e => setTyped(e.target.value)}
          onBlur={send}
          onKeyDown={e => {
            e.stopPropagation();
            if (e.key === "Enter") send();
          }}
        />{" "}
        of <b>{count || "…"}</b>
      </span>
      {arrows ? (
        <Tool
          label={`Next ${word.toLowerCase()}`}
          icon="chevron-down"
          data-sn=""
          onClick={() => paging.go(paging.page + 1)}
        />
      ) : null}
      <span className="sp" />
      {children}
    </div>
  );
}

/** one line of the thumbnails */
export function Thumb(props: { n: number; on: boolean; label: string; go: () => void; children: ReactNode }) {
  return (
    <Hit className={`ned-th ${props.on ? "on" : ""}`} label={props.label} data-th-n={props.n} onClick={props.go}>
      {props.children}
      <small>{props.n}</small>
    </Hit>
  );
}

export const Busy = ({ name }: { name: string }) => (
  <p className="ned-busy">
    <Icon name="clock" size={13} />
    Drawing {name}. The page may be busy a few seconds.
  </p>
);

/** the numbers of the pages, from 1 */
export const numbers = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

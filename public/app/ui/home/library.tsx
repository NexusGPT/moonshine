/* Edit's list of figures: each with a small live drawing. A press adds it, a drag places it, the pointer on it shows it
   large. */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import type { Facts } from "./facts.ts";
import type { Tile } from "./grid.ts";
import { thumb } from "./paint.ts";
import { KINDS, MS, nameOf, type Page, type Spec } from "./query.ts";
import { Figure, Svg, tileClass, view } from "./tile.tsx";

export type Item = {
  id: string;
  t: Tile["t"];
  s?: Spec;
  g: string;
  n: string;
  w: number;
  h: number;
  /** of the team's table: how many lines it holds */
  members?: number;
};

const READY: [string, Partial<Spec>?][] = [
  ["reach"],
  ["now"],
  ["rev"],
  ["rate"],
  ["sel", { c: "source" }],
  ["added"],
  ["steps"],
  ["sent"],
  ["int", { k: "figure" }],
  ["score"],
  ["years"],
  ["rep"],
  ["late"],
  ["task"],
  ["need", { k: "figure" }],
  ["left"],
  ["rev", { by: "client", k: "ring" }],
  ["crm", { k: "figure" }]
];
const size = (s: Spec): [number, number] =>
  s.m === "team" ? [12, 8] : s.k === "figure" ? [3, 2] : s.k === "flow" ? [8, 10] : s.k === "dots" ? [5, 8] : [4, 8];

export function items(F: Facts): Item[] {
  /* the team's table comes first for its lead */
  const lead = F.team.some(b => b.you && b.lead),
    ready: typeof READY = lead ? [["team"], ...READY] : [...READY, ["team"]];
  const charts = ready
    .filter(([m]) => m !== "crm" || F.requests.length)
    .map(([m, o], i): Item => {
      const M = MS[m],
        s: Spec = { m, f: {}, ...M.def, ...o },
        [w, h] = size(s);
      return {
        id: `r${i}`,
        t: "chart",
        s,
        g: o?.by === "client" && m === "rev" ? "Clients" : M.g,
        n: o?.by ? nameOf({ ...s, n: "" }) : m === "reach" ? "Funnel" : M.n,
        w,
        h,
        ...(m === "team" ? { members: F.team.length } : {})
      };
    });
  return [
    ...charts,
    { id: "lturn", t: "turn", g: "Answers", n: "Waiting for you", w: 4, h: 10 },
    { id: "lneeds", t: "needs", g: "Needs", n: "Open needs", w: 5, h: 8 }
  ];
}
const onHome = (L: Tile[], i: Item) =>
  L.some(t =>
    i.t !== "chart"
      ? t.t === i.t
      : t.t === "chart" && t.s?.m === i.s?.m && (t.s?.by ?? "") === (i.s?.by ?? "") && t.s?.k === i.s?.k
  );

export function Library(props: {
  F: Facts;
  page: Page;
  layout: Tile[];
  onAdd(i: Item): void;
  onNew(by: HTMLElement): void;
  onDrag(i: Item, x: number, y: number): void;
}) {
  const { F, page } = props,
    [q, setQ] = useState(""),
    /* the small drawings come once the list has arrived, so the move into Edit holds no long frame */
    [drawings, setDrawings] = useState(false),
    [peek, setPeek] = useState<{ item: Item; top: number; left: number } | null>(null);
  const list = items(F).filter(
    i => !onHome(props.layout, i) && (!q || `${i.n} ${i.g}`.toLowerCase().includes(q.toLowerCase()))
  );

  useEffect(() => {
    const t = setTimeout(() => setDrawings(true), 320);
    return () => clearTimeout(t);
  }, []);

  const press = (i: Item, x0: number, y0: number) => {
    let on = false;
    const move = (e: PointerEvent) => {
      if (!on && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
      on = true;
      setPeek(null);
      props.onDrag(i, e.clientX, e.clientY);
    };
    const off = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", off);
    };
    const up = () => {
      off();
      if (!on) props.onAdd(i);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    /* a finger that scrolls the list takes the pointer away: nothing is added */
    addEventListener("pointercancel", off);
  };

  return (
    <aside className="lb9" data-hm-library="" aria-label="Figures to add">
      <Button label="New chart" icon="plus" data-hm-new="" onClick={e => props.onNew(e.currentTarget)} />
      <label className="find9">
        <Icon name="search" />
        <input placeholder="Search" aria-label="Search figures" value={q} onChange={e => setQ(e.target.value)} />
      </label>
      <div className="ll9">
        {["People", "Answers", "Needs", "Clients"].map(g => {
          const of = list.filter(i => i.g === g);
          return of.length ? (
            <div key={g}>
              <h3>{g}</h3>
              {of.map(i => (
                <Hit
                  key={i.id}
                  className="it9"
                  label={`Add ${i.n}`}
                  data-hm-add={i.id}
                  onPointerDown={e => {
                    if (!e.button) press(i, e.clientX, e.clientY);
                  }}
                  onClick={e => {
                    /* the keyboard has no pointer press: detail is 0 */
                    if (!e.detail) props.onAdd(i);
                  }}
                  onPointerEnter={e => {
                    const r = e.currentTarget.getBoundingClientRect();
                    if (e.pointerType !== "touch") setPeek({ item: i, top: r.top + r.height / 2, left: r.right + 10 });
                  }}
                  onPointerLeave={() => setPeek(null)}
                >
                  <span className="libn">{i.n}</span>
                  {i.s ? (
                    <Svg className="th9" html={drawings ? thumb(F, page, i.s, 46, 22) : "<svg/>"} />
                  ) : (
                    <Icon name={i.t === "turn" ? "inbox" : "list"} />
                  )}
                </Hit>
              ))}
            </div>
          ) : null;
        })}
        {!list.length ? <div className="no9">{q ? "No result" : "Everything is on Home"}</div> : null}
      </div>
      {peek && peek.item.t === "chart" && peek.item.s
        ? createPortal(<Peek F={F} page={page} item={peek.item} top={peek.top} left={peek.left} />, document.body)
        : null}
    </aside>
  );
}

function Peek(props: { F: Facts; page: Page; item: Item; top: number; left: number }) {
  const { F, page, item } = props,
    sp = item.s ?? { m: "need", k: "figure" },
    figure = sp.k === "figure",
    height = figure ? 82 : 266;
  const tile: Tile = { id: `peek${item.id}`, t: "chart", x: 0, y: 0, w: 4, h: figure ? 2 : 8, s: sp };
  const v = figure ? null : view({ F, page, spec: sp, name: tile.id, stage: -1, still: true });
  return (
    <div
      className={`o01hm-all pv9 ${figure ? "sm" : ""}`}
      style={{ top: Math.max(8, Math.min(innerHeight - height - 8, props.top - height / 2)), left: props.left }}
    >
      <section className={tileClass(tile)}>
        {v ? (
          <>
            <div className="th">
              <h2>{nameOf(sp)}</h2>
              <div className="end">{v.end}</div>
            </div>
            <div className="body">{v.body}</div>
          </>
        ) : (
          <Figure F={F} page={page} tile={tile} />
        )}
        <span className="kind9">{KINDS[sp.k][0]}</span>
      </section>
    </div>
  );
}

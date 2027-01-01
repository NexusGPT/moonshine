/* What stands in one tile: a figure, a chart with its readings, or one of the two lists. The board, the composer and the
   list of figures all draw a tile with this. */
import { useLayoutEffect, useRef } from "react";
import { Hit } from "../../_kit/react/button.tsx";
import { Face, Icon } from "../../_kit/react/kit.tsx";
import { APPWORDS } from "../words.ts";
import { Chart, type Part } from "./chart.tsx";
import type { Ctx } from "./ctx.ts";
import type { Facts } from "./facts.ts";
import type { Tile } from "./grid.ts";
import { share } from "./marks.ts";
import { Needs } from "./needs-tile.tsx";
import { calm, thumb, tween } from "./paint.ts";
import { fmt, MS, nameOf, type Page, type Result, rowsOf, run, type Spec } from "./query.ts";
import { draw } from "./svg.ts";
import { TeamTable } from "./team-table.tsx";
import { Turn } from "./turn.tsx";

/** a number that counts to its new value when it changes */
export function Num({ v, unit = "" }: { v: number; unit?: string }) {
  const el = useRef<HTMLElement>(null),
    was = useRef(v);
  useLayoutEffect(() => {
    const from = was.current;
    was.current = v;
    if (!el.current || from === v || calm()) return;
    tween(`num${Math.random()}`, 420, q => {
      if (el.current) el.current.textContent = `${Math.round(from + (v - from) * Math.min(1, q))}${unit}`;
    });
  }, [v, unit]);
  return (
    <b ref={el} data-hm-num="">
      {v}
      {unit}
    </b>
  );
}

export function Svg({ html, className }: { html: string; className: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (el.current) draw(el.current, html);
  }, [html]);
  return <span ref={el} className={className} />;
}

const diff = (q: Result) =>
  q.prev ? (
    <em className={q.tot < q.prev ? "dn" : ""} data-x="diff">
      {q.tot >= q.prev ? "+" : ""}
      {Math.round((100 * (q.tot - q.prev)) / q.prev)}%
    </em>
  ) : null;

function note(F: Facts, page: Page, sp: Spec, q: Result) {
  const f = Object.values(sp.f ?? {}).flat();
  if (sp.goal) return <small>of {sp.goal}</small>;
  if (f.length)
    return (
      <small>
        {f[0]}
        {f.length > 1 ? ` +${f.length - 1}` : ""}
      </small>
    );
  const sum = (m: string) => run(F, { m, k: "figure" }, page).tot;
  if (sp.m === "need") {
    const paused = F.needs.filter(n => n.paused && (!page.client || n.client === page.client)).length;
    return (
      <small data-x="state">
        {q.tot - paused} active{paused ? `, ${paused} paused` : ""}
      </small>
    );
  }
  if (sp.m === "rev") {
    const all = rowsOf(F, { m: "reach" }, page),
      known = new Set(all.flatMap(r => (r.pid ? [r.pid] : [])));
    return <small data-x="now">of {known.size + all.filter(r => !r.pid).reduce((a, r) => a + r.v, 0)} people</small>;
  }
  if (sp.m === "rep") {
    const late = sum("late");
    return late ? (
      <small className="l" data-x="late">
        {late} late
      </small>
    ) : null;
  }
  if (sp.m === "int") {
    const sent = rowsOf(F, { m: "reach", by: "stage" }, page).filter(r => Number(r.k) === 5 && r.v > 0).length;
    return (
      <small data-x="s5">
        {sent} {APPWORDS.stage(5).toLowerCase()}
      </small>
    );
  }
  return diff(q) ?? (q.m.unit ? <small>{q.m.unit.trim()}</small> : null);
}

/* the small picture under a figure: its parts, one block each while they are few */
function Mini({ F, page, sp, q }: { F: Facts; page: Page; sp: Spec; q: Result }) {
  if (sp.goal)
    return (
      <span className="sb">
        <i style={{ flex: Math.min(q.tot, sp.goal), background: sp.col || "var(--blue)" }} />
        <i style={{ flex: Math.max(0, sp.goal - q.tot), background: "#edf0f5" }} />
      </span>
    );
  if (sp.m === "rep" || sp.m === "late") {
    const names = new Set(rowsOf(F, sp, page).map(r => String(r.person)));
    const who = F.replies.filter(r => names.has(r.person.short || r.person.name)).slice(0, 5);
    return (
      <span className="fs7">
        {who.map(r => (
          <Face key={r.id} who={{ n: r.person.name, i: r.person.initials }} size={20} />
        ))}
      </span>
    );
  }
  if (sp.by === "week")
    return <Svg className="sp9" html={thumb(F, page, { ...sp, k: "cols", cmp: 0, per: 8, val: 0 }, 92, 24)} />;
  if (!q.by || !q.m.add || !q.tot) return null;
  if (q.tot <= 10) {
    const blocks = q.xs.flatMap((x, i) =>
      Array.from({ length: q.W[i] }, (_, j) => ({ key: `${x.v}${j}`, col: x.col }))
    );
    return (
      <span className="sb k" style={{ width: Math.min(96, q.tot * 22) }}>
        {blocks.map(b => (
          <i key={b.key} style={{ background: b.col }} />
        ))}
      </span>
    );
  }
  return (
    <span className="sb">
      {q.xs.map((x, i) => (q.W[i] ? <i key={x.v} style={{ flex: q.W[i], background: x.col }} /> : null))}
    </span>
  );
}

export function Figure(props: { F: Facts; page: Page; tile: Tile; on?: boolean; onPress?: (at: HTMLElement) => void }) {
  const { F, page, tile } = props,
    sp = tile.s ?? { m: "need", k: "figure" },
    q = run(F, sp, page),
    unit = q.m.unit === "%" ? "%" : "";
  const words = `${nameOf(sp).replace(/ by .*/, "")}: ${fmt(q.m, q.tot)}`;
  return (
    <Hit
      className={`f1 ${props.on ? "on" : ""}`}
      label={words}
      data-hm-fig={sp.m}
      aria-pressed={!!props.on}
      onClick={e => props.onPress?.(e.currentTarget)}
    >
      <span className="n">
        <Icon name={q.m.i} />
        <span data-x={`m-${sp.m}`}>{nameOf(sp).replace(/ by .*/, "")}</span>
      </span>
      <span className="v">
        <Num v={q.tot} unit={unit} />
        {note(F, page, sp, q)}
      </span>
      <Mini F={F} page={page} sp={sp} q={q} />
    </Hit>
  );
}

/* the six stages above the funnel: how many reached each, and how many stand there */
function Stages(props: { F: Facts; page: Page; q: Result; stage: number; onStage?: (k: number) => void }) {
  const { F, page, q, stage } = props,
    here = run(F, { m: "now", k: "cols", by: "stage" }, page),
    /* the funnel is about needs: a reply with no need stands in the figure above, not here */
    waits = rowsOf(F, { m: "rep" }, page).filter(r => r.nid).length;
  return (
    <>
      {q.xs.map((x, k) => {
        const i = q.xs.length === 6 ? k : here.xs.findIndex(h => h.v === x.v);
        const now = here.W[here.xs.findIndex(h => h.v === x.v)] ?? 0;
        return (
          <Hit
            key={x.v}
            className={`sc7 ${stage === i ? "on" : ""}`}
            label={`${x.v}: ${q.W[k]}`}
            aria-pressed={stage === i}
            data-hm-stage={i}
            onClick={() => props.onStage?.(stage === i ? -1 : i)}
          >
            <span data-x={`s${i}`}>{x.v}</span>
            <span className="v">
              <Num v={q.W[k]} />
              {k ? <small data-x="rate">{share(q.W[k], q.W[k - 1])}</small> : null}
            </span>
            <em className={i === 3 && waits ? "l" : ""} data-x="here">
              {i === 3 && waits ? (
                <>
                  <b>{waits}</b> to answer
                </>
              ) : now ? (
                <>
                  <b>{now}</b> {i ? "here" : "to review"}
                </>
              ) : null}
            </em>
          </Hit>
        );
      })}
    </>
  );
}

/* the colours of a split, named: a press on a client narrows the whole page */
function Legend(props: { q: Result; page: Page; onClient?: (c: string) => void }) {
  const { q, page } = props;
  if (!q.c) return null;
  if (q.c === "client" && props.onClient)
    return (
      <div className="lk">
        {q.cs.map(c => (
          <Hit
            key={c.v}
            className={page.client === c.v ? "on" : page.client ? "off7" : ""}
            label={c.v}
            aria-pressed={page.client === c.v}
            data-hm-client={c.v}
            onClick={() => props.onClient?.(page.client === c.v ? "" : c.v)}
          >
            <i style={{ background: c.col }} />
            {c.v}
          </Hit>
        ))}
      </div>
    );
  return (
    <div className="lk sk9">
      {q.cs.slice(0, 6).map(c => (
        <span key={c.v}>
          <i style={{ background: c.col }} />
          {c.v}
        </span>
      ))}
    </div>
  );
}

function Table({ q, onRow }: { q: Result; onRow?: (p: Part) => void }) {
  const m = q.m,
    mx = Math.max(...q.W, 1),
    all = q.W.reduce((a, v) => a + v, 0),
    part = m.add && !q.c;
  return (
    <div className={`tb ${q.c ? "wd" : ""}`} style={{ "--r": q.xs.length + 1 }}>
      <table>
        <thead>
          <tr>
            <th />
            {q.c
              ? q.cs.map(c => (
                  <th key={c.v}>
                    <i style={{ background: c.col }} />
                    {c.n.split(" ")[0]}
                  </th>
                ))
              : null}
            <th className="mb9" />
            <th>{q.c ? "Total" : m.n}</th>
            {part ? <th>Share</th> : null}
          </tr>
        </thead>
        <tbody>
          {q.xs.map((x, i) => (
            <tr
              key={x.v}
              data-t={`${q.by}:${x.v}`}
              onClick={e => onRow?.({ d: q.by, v: x.v, x: e.clientX, y: e.clientY, at: e.currentTarget })}
            >
              <td>{x.n}</td>
              {q.c ? q.V[i].map((v, j) => <td key={q.cs[j].v}>{v ? fmt(m, v) : <s>0</s>}</td>) : null}
              <td className="mb9">
                <span className="mt9">
                  <i style={{ width: `${((q.W[i] / mx) * 100).toFixed(1)}%`, "--c": x.col }} />
                </span>
              </td>
              <td>
                <b>{fmt(m, q.W[i])}</b>
              </td>
              {part ? <td className="sh9">{share(q.W[i], all) || "0%"}</td> : null}
            </tr>
          ))}
        </tbody>
        {m.add && q.xs.length > 1 ? (
          <tfoot>
            <tr>
              <td>Total</td>
              {q.c ? q.cs.map((c, j) => <td key={c.v}>{q.V.reduce((a, r) => a + r[j], 0)}</td>) : null}
              <td className="mb9" />
              <td>
                <b>{all}</b>
              </td>
              {part ? <td /> : null}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

/** A chart tile's head end and body, the same on Home and in the composer. */
export function view(o: {
  F: Facts;
  page: Page;
  spec: Spec;
  name: string;
  stage: number;
  still?: boolean;
  onStage?: (k: number) => void;
  onClient?: (c: string) => void;
  onPart?: (p: Part) => void;
  onWeeks?: (n: number) => void;
  chip?: React.ReactNode;
}) {
  const { F, page, spec: sp } = o,
    q = run(F, sp, page);
  /* a table that names its own columns needs no legend */
  let end: React.ReactNode = MS[sp.m].only ? null : (o.chip ?? <Legend q={q} page={page} onClient={o.onClient} />),
    body: React.ReactNode;
  const chart = <Chart F={F} page={page} spec={sp} name={o.name} still={o.still} onPart={o.onPart} />;
  if (sp.k === "flow")
    body = q.n ? (
      <div className="fz" style={{ "--n": q.xs.length }}>
        <Stages F={F} page={page} q={q} stage={o.stage} onStage={o.onStage} />
        <div className="ink7">{chart}</div>
      </div>
    ) : (
      <div className="no7">No people yet</div>
    );
  else if (sp.m === "team") body = <TeamTable F={F} page={page} cols={sp.cols} />;
  else if (sp.k === "table") body = <Table q={q} onRow={o.onPart} />;
  else if (sp.k === "figure")
    body = (
      <>
        <div className="fb9">
          <b className="big">{fmt(q.m, q.tot)}</b>
          <span className="nt9">{note(F, page, sp, q)}</span>
        </div>
        {q.by && q.m.add ? (
          <div className="fs9">
            <Chart F={F} page={page} spec={{ ...sp, k: "share", val: 1 }} name={`${o.name}-share`} still={o.still} />
          </div>
        ) : null}
      </>
    );
  else if (MS[sp.m].time) {
    if (o.onWeeks)
      end = (
        <span className="seg">
          {[1, 4].map(n => (
            <Hit
              key={n}
              className={sp.per === n ? "on" : ""}
              label={`${n} week${n > 1 ? "s" : ""}`}
              aria-pressed={sp.per === n}
              data-hm-weeks={n}
              onClick={() => o.onWeeks?.(n)}
            >
              {n} wk
            </Hit>
          ))}
        </span>
      );
    body = (
      <>
        <div className="s7">
          <Num v={q.tot} />
          {diff(q)}
          {q.prev && sp.cmp ? <span data-x="before">{q.prev} before</span> : null}
        </div>
        {chart}
      </>
    );
  } else body = chart;
  return { q, end, body };
}

export const tileClass = (t: Tile) =>
  `bt9 ${t.t === "chart" ? (t.s?.k === "figure" && t.h <= 3 ? "fg9" : t.s?.k === "flow" ? "funnel" : "cht") : t.t}`;
export const tileName = (t: Tile) =>
  t.t === "chart" && t.s ? nameOf(t.s) : t.t === "turn" ? "Waiting for you" : "Open needs";

/** The head and the body of a tile on the board. */
export function TileBody({ c, tile }: { c: Ctx; tile: Tile }) {
  const { F, page } = c;
  if (tile.t === "turn") return <Turn c={c} tile={tile} />;
  if (tile.t === "needs") return <Needs c={c} tile={tile} />;
  const sp = tile.s;
  if (!sp || !MS[sp.m]) return <div className="no7">This figure is not available</div>;
  if (sp.k === "figure" && tile.h <= 3) {
    const k = sp.m === "rev" ? 0 : sp.m === "int" ? 4 : sp.m === "rep" ? 3 : -1;
    const on = (sp.m === "rep" && c.stage === 3) || (k >= 0 && c.stage === k);
    return (
      <Figure
        F={F}
        page={page}
        tile={tile}
        on={on}
        onPress={at => {
          if (sp.m === "need") {
            c.setNeed("");
            c.setClient("");
            c.setStage(-1);
          } else if (k >= 0) {
            c.setStage(c.stage === k ? -1 : k);
            if (sp.m === "rep") c.setTab("replies");
          } else {
            const r = run(F, sp, page);
            c.press(tile, { d: r.by, v: "", x: 0, y: 0, at });
          }
        }}
      />
    );
  }
  const narrowed = (page.client || page.need) && !MS[sp.m].d.includes("client");
  const chosen = F.needs.find(n => n.key === page.need)?.need ?? "";
  const chip =
    sp.k === "flow" && page.need ? (
      <Hit className="chip7" label={`Clear ${chosen}`} onClick={() => c.setNeed("")}>
        {chosen}
        <Icon name="x" size={12} />
      </Hit>
    ) : undefined;
  const v = view({
    F,
    page,
    spec: sp,
    name: tile.id,
    stage: c.stage,
    chip,
    onStage: c.setStage,
    onClient: c.setClient,
    onPart: p => c.press(tile, p),
    onWeeks: n => c.change({ ...tile, s: { ...sp, per: n } })
  });
  return (
    <>
      <div className="th">
        <h2>
          <span data-x={sp.k === "flow" ? "funnel" : `m-${sp.m}`}>{nameOf(sp)}</span>
        </h2>
        {narrowed ? <small className="ac9">All clients</small> : null}
        <div className="end">{v.end}</div>
      </div>
      <div className="body">{v.body}</div>
    </>
  );
}

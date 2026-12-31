/* The preview of a report: the page as it will print, with its title, the chart and the way the paper stands chosen first. */
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { APPMARK } from "../../_kit/brand.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { fold } from "../fold.ts";
import { tagSaid } from "./find.tsx";
import { isNumber, say, TOTALS, total, isTotal } from "./kinds.ts";
import type { Col, Model } from "./model.ts";
import { type Report, reportPage } from "./report-page.ts";
import type { TCell } from "./rules.ts";
import "./report.css";

type Which = "view" | "ticked";

/** a value as it reads on paper */
export const written = <R,>(c: Col<R> | undefined, v: TCell) => {
  if (Array.isArray(v)) return v.join(", ");
  if (v === null || v === undefined || v === "") return "";
  if (c?.kind === "chk") return v ? "Yes" : "";
  return c?.kind ? say(c.kind, v) : typeof v === "number" ? v.toLocaleString("en-GB") : String(v);
};

const number = <R,>(c: Col<R>) => c.t === "num" || isNumber(c.kind);

/** a need's People is titled by the need, which its page's head names; a list by its own name */
const titleOf = <R,>(T: Model<R>) =>
  (document.body.dataset.cur === "o01-need" && document.querySelector("#view h1")?.textContent?.trim()) || T.spec.title;

/** what the report is made of: the lines, the columns and the groups that are on screen */
export async function reportOf<R>(T: Model<R>, which: Which): Promise<Report> {
  const S = T.state,
    now = T.look(),
    { cols, rows } = await T.sheet(which),
    view = S.saved.find(v => v.id === S.view)?.name ?? "",
    filters = S.f
      .filter(f => !T.ofView(f))
      .map(f => {
        const x = tagSaid(T.cols(), f, T.spec.name.l);
        return `${x.col}: ${x.said}`;
      }),
    said = [
      which === "ticked" ? `${rows.length} ticked` : view,
      ...(S.q ? [`“${S.q}”`] : []),
      ...filters,
      T.many(rows.length)
    ]
      .filter(Boolean)
      .join(" · ");
  const grouped = now.groupCol,
    keyOf = (c: Col<R>, r: R) => String([c.v(r)].flat()[0] ?? ""),
    lines = (rs: R[]) => rs.map(r => [T.spec.name.v(r), ...cols.map(c => written(c, c.v(r)))]),
    by = (c: Col<R>) => {
      const m = new Map<string, R[]>();
      for (const r of rows) m.set(keyOf(c, r), [...(m.get(keyOf(c, r)) ?? []), r]);
      const order = [...now.groups.keys()],
        options: string[] = c.opts ?? c.options?.().map(o => (typeof o === "string" ? o : o.label)) ?? [],
        rank = (k: string) => {
          const i = (grouped?.id === c.id ? order : options).indexOf(k);
          return i < 0 ? 999 : i;
        };
      return [...m].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
    };
  /* a chart of the groups on screen, else of the step or stage of each line */
  const stepped =
      grouped ?? T.cols().find(c => /^(status|step|stage)$/.test(fold(c.id)) || /^(step|stage)$/.test(fold(c.l))),
    chart = stepped
      ? {
          name: `${T.spec.noun[1][0]?.toUpperCase()}${T.spec.noun[1].slice(1)} by ${stepped.l.toLowerCase()}`,
          bars: by(stepped)
            .map(([label, rs]) => ({ label, n: rs.length }))
            .slice(0, 12)
        }
      : null;
  /* the key figures: how many, the totals under the columns, then the averages of the figures shown */
  const figures = [
    { name: T.spec.noun[1][0]?.toUpperCase() + T.spec.noun[1].slice(1), value: rows.length.toLocaleString("en-GB") }
  ];
  for (const c of cols) {
    const k = S.calc[c.id];
    if (k && isTotal(k))
      figures.push({ name: `${c.l}, ${TOTALS[k][0].toLowerCase()}`, value: total(k, rows.map(c.v)) });
  }
  for (const c of cols) {
    if (figures.length >= 4) break;
    if (!number(c) || c.id === "rank" || S.calc[c.id] || !rows.some(r => typeof c.v(r) === "number")) continue;
    const kind = c.kind === "money" ? "sum" : "avg";
    figures.push({ name: `${c.l}, ${TOTALS[kind][0].toLowerCase()}`, value: total(kind, rows.map(c.v)) });
  }
  if (figures.length < 3 && chart && chart.bars.length)
    figures.push({ name: stepped?.l ?? "", value: `${chart.bars.length}` });
  const d = new Date();
  return {
    logo: APPMARK.lockup(),
    title: titleOf(T),
    said,
    date: d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    figures: figures.slice(0, 5),
    chart,
    head: [T.spec.name.l, ...cols.map(c => c.l)],
    right: [false, ...cols.map(number)],
    groups: grouped
      ? by(grouped).map(([k, rs]) => ({ name: k || "Not set", lines: lines(rs) }))
      : [{ name: "", lines: lines(rows) }]
  };
}

function Preview({ made, close }: { made: Report; close(): void }) {
  const box = useRef<HTMLDialogElement>(null),
    frame = useRef<HTMLIFrameElement>(null),
    [title, setTitle] = useState(made.title),
    [chart, setChart] = useState(!!made.chart),
    [landscape, setLandscape] = useState(true),
    html = useMemo(() => reportPage({ ...made, title }, { landscape, chart }), [made, title, chart, landscape]);
  useEffect(() => {
    box.current?.showModal();
  }, []);
  return (
    <dialog ref={box} className="rp" aria-label="Report" onClose={close} data-rp="">
      <header className="rp-bar">
        <input value={title} aria-label="Title of the report" maxLength={80} onChange={e => setTitle(e.target.value)} />
        {made.chart ? (
          <Hit
            label="Chart"
            className={`rp-pick ${chart ? "on" : ""}`}
            aria-pressed={chart}
            onClick={() => setChart(!chart)}
          >
            Chart
          </Hit>
        ) : null}
        <span className="rp-two" role="radiogroup" aria-label="Paper">
          {([true, false] as const).map(wide => (
            <Hit
              key={String(wide)}
              label={wide ? "Landscape" : "Portrait"}
              role="radio"
              aria-checked={landscape === wide}
              className={`rp-pick ${landscape === wide ? "on" : ""}`}
              onClick={() => setLandscape(wide)}
            >
              {wide ? "Landscape" : "Portrait"}
            </Hit>
          ))}
        </span>
        <Button
          kind="dark"
          small
          icon="printer"
          label="Print or save as PDF"
          data-rp-print=""
          onClick={() => {
            frame.current?.contentWindow?.focus();
            frame.current?.contentWindow?.print();
          }}
        />
        <Button kind="icon" small icon="x" label="Close" onClick={close} />
      </header>
      <div className={`rp-desk ${landscape ? "wide" : ""}`}>
        <iframe ref={frame} title="The report" srcDoc={html} />
      </div>
    </dialog>
  );
}

/** opens the preview over the page; it goes when it is closed */
export async function openReport<R>(T: Model<R>, which: Which) {
  const made = await reportOf(T, which),
    at = document.createElement("div");
  document.body.append(at);
  const root = createRoot(at);
  root.render(
    <Preview
      made={made}
      close={() => {
        root.unmount();
        at.remove();
      }}
    />
  );
}

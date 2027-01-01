/* Every search field on one sheet, written like the need itself: two columns of lines in six groups. A line shows what it holds; a press
   opens the field's own editor (field.tsx) beside it. */
import "../say/index.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { App, SearchField } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon, Press } from "../../_kit/react/kit.tsx";
import { Popup } from "../../_kit/react/popup.tsx";
import { Segment } from "../../_kit/react/tabs.tsx";
import { sourceReady } from "../search-asked.ts";
import { APPSERVICE } from "../words.ts";
import { SOURCES } from "./box.tsx";
import { FieldOf } from "./field.tsx";
import { change, fieldOf, manualCount, openField, T } from "./manual.ts";
import { data } from "./state.ts";

/** where a field stands: the app's ids, in the order they are shown; a field no list names goes with the limits */
const COLUMNS: [string, string[]][][] = [
  [
    ["Role", ["titles", "level", "func", "years", "yrspos", "emp"]],
    ["Location", ["loc", "zip", "work"]],
    ["Skills", ["skills", "lang", "key", "plang"]]
  ],
  [
    ["Company", ["ind", "comp", "pastco", "csize", "ctype", "yrsco"]],
    ["Education", ["school", "degree", "field", "grad"]],
    ["Limits", []]
  ]
];
const PLACED = new Set(COLUMNS.flat().flatMap(([, ids]) => ids));
/** the line's words where the field's own name is too long for a line; the control keeps the name */
const SHORT: { [id: string]: string } = {
  titles: "Titles",
  years: "Years",
  yrspos: "Years in position",
  yrsco: "Years in company",
  skills: "Skills",
  lang: "Languages",
  plang: "Profile language",
  ind: "Industries",
  emp: "Employment",
  work: "Workplace",
  net: "Network",
  ract: "Recruiting",
  seen: "Viewed before",
  grad: "Graduation"
};
/** the lines whose name a new recruiter would not understand */
const SAID = new Set(["yrspos", "spot", "net", "ract", "seen", "rules"]);
/** with none of these set, the search is too wide to be of use */
const NARROWS = ["titles", "level", "func", "skills", "key", "comp", "pastco"];

export type Sources = { on: Set<string>; press: (id: string) => void };

const Said = ({ g }: { g: SearchField }) => {
  const all = [...g.inc.map(v => ({ v, out: false })), ...g.exc.map(v => ({ v, out: true }))];
  if (!all.length) return <span className="sw-any">Any</span>;
  return (
    <span className="sw-vals">
      {all.slice(0, 1).map(({ v, out }) => (
        <span key={v} className={`sw-chip ${out ? "out" : ""}`}>
          {out ? <span className="sw-sr">Not </span> : null}
          {v}
        </span>
      ))}
      {all.length > 1 ? (
        <span className="sw-more">
          +{all.length - 1}
          <span className="sw-sr">
            :{" "}
            {all
              .slice(1)
              .map(x => (x.out ? `not ${x.v}` : x.v))
              .join(", ")}
          </span>
        </span>
      ) : null}
    </span>
  );
};

/** a field of the list kind: what is picked is kept in or left out of the search */
const listed = (g: SearchField) => !g.kind;

function Editor({ K, g, by, close }: { K: App; g: SearchField; by: HTMLElement; close: () => void }) {
  const X = data(K),
    total = X.real ? 0 : manualCount(X);
  /* the popup takes its first button (Include): what is typed belongs in the field. Groups of keywords stand over the expression: the
     first of them takes it, or the popup would open scrolled past them all */
  useEffect(
    () =>
      document
        .querySelector<HTMLElement>(".sw-pop :is([data-s-ta], [data-s-of], [data-kadd], [data-s-kexpr])")
        ?.focus(),
    []
  );
  return (
    <Popup by={by} label={g.l} className="sw-pop" onClose={close}>
      <header className="sw-ph">
        <b data-tip={g.note}>{SHORT[g.id] ?? g.l}</b>
        {listed(g) ? (
          <Segment
            label="Keep or leave out"
            items={[
              { id: "i", label: "Include" },
              { id: "x", label: "Exclude" }
            ]}
            value={T.out ? "x" : "i"}
            onChange={v => {
              T.out = v === "x";
              K.redraw();
            }}
          />
        ) : null}
        <span className="sp" />
        {g.inc.length || g.exc.length || g.range ? (
          <Hit
            label="Clear"
            className="sw-clear"
            data-s-clear=""
            onClick={() =>
              change(K, () => {
                Object.assign(g, { inc: [], exc: [], range: null, expr: undefined });
              })
            }
          >
            Clear
          </Hit>
        ) : null}
      </header>
      <div className="sf">
        <FieldOf K={K} g={g} total={total} />
      </div>
      {g.opt ? (
        <footer className="sw-when">
          <Segment
            label={`When, for ${g.l.toLowerCase()}`}
            items={g.opt.map((o, i) => ({ id: String(i), label: o, hooks: { "data-s-o": String(i) } }))}
            value={String(g.oi || 0)}
            onChange={v =>
              change(K, () => {
                g.oi = Number(v);
              })
            }
          />
        </footer>
      ) : null}
    </Popup>
  );
}

export function Sheet(props: {
  K: App;
  groups: SearchField[];
  sources?: Sources;
  /** only the fields that hold a value: what a description was understood as (say.tsx) */
  only?: boolean;
  /** the field whose editor opens with the sheet */
  first?: string | null;
}) {
  const { K, groups, sources } = props,
    X = data(K),
    [open, setOpen] = useState<string | null>(props.first ?? null),
    [by, setBy] = useState<HTMLElement | null>(null),
    box = useRef<HTMLDivElement>(null),
    wide = !groups.some(g => NARROWS.includes(g.id) && g.inc.length),
    g = open ? fieldOf(X) : null;
  useLayoutEffect(() => {
    if (open && !by) setBy(box.current?.querySelector<HTMLElement>(`[data-s-grp="${open}"]`) ?? null);
  }, [open, by]);
  const line = (f: SearchField) => (
    <Press
      key={f.id}
      label={f.l}
      className={`sw-line ${open === f.id ? "open" : ""}`}
      aria-haspopup="dialog"
      aria-expanded={open === f.id}
      data-s-grp={f.id}
      {...(f.inc.length || f.exc.length ? { "data-s-sum": f.id } : {})}
      onClick={e => {
        setBy(e.currentTarget);
        setOpen(f.id);
        openField(K, f.id);
        T.open = true;
      }}
    >
      <span className="sw-key">
        <Icon name={f.ic} />
        <span data-say={SAID.has(f.id) ? `search:${f.id}` : undefined}>{SHORT[f.id] ?? f.l}</span>
      </span>
      {f.id === "titles" && wide ? <span className="sw-need">Add a title</span> : <Said g={f} />}
    </Press>
  );
  const sourcesLine = (
    <div className="sw-line sw-src" data-s-where="">
      <span className="sw-key">
        <Icon name="database" />
        <span data-say="search:sources">Sources</span>
      </span>
      <span className="sw-vals">
        {SOURCES.filter(s => sourceReady(s.id)).map(s => (
          <Press
            key={s.id}
            label={s.id === "CRM" ? "CRM" : APPSERVICE.search}
            className={`sw-chip ${sources?.on.has(s.id) ? "" : "off"}`}
            aria-pressed={sources?.on.has(s.id)}
            data-s-src={s.id}
            onClick={() => sources?.press(s.id)}
          >
            {s.id === "CRM" ? "CRM" : APPSERVICE.search}
          </Press>
        ))}
      </span>
    </div>
  );
  return (
    <div className={`sw-sheet ${props.only ? "only" : ""}`} ref={box} data-s-sheet={props.only ? "read" : "manual"}>
      {props.only
        ? groups.filter(f => f.inc.length || f.exc.length).map(line)
        : COLUMNS.map(col => (
            <div key={col[0]?.[0]}>
              {col.map(([head, ids]) => (
                <section key={head}>
                  <h4 data-s-sec={head}>{head}</h4>
                  {head === "Limits" ? sourcesLine : null}
                  {(head === "Limits"
                    ? groups.filter(f => !PLACED.has(f.id))
                    : ids.flatMap(id => groups.filter(f => f.id === id))
                  ).map(line)}
                </section>
              ))}
            </div>
          ))}
      {g && by ? (
        <Editor
          key={g.id}
          K={K}
          g={g}
          by={by}
          close={() => {
            setOpen(null);
            setBy(null);
          }}
        />
      ) : null}
    </div>
  );
}

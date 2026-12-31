/* The editor of one field, in the popup of its line, by its kind: a list of values (one input with what is picked in it, what can be picked
   under it), a range (one scale with two typed ends), a few options, switches, or a Boolean expression. */
import { useRef, useState } from "react";
import type { App, SearchField } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { APPSERVICE } from "../words.ts";
import { Found } from "./box.tsx";
import { KeyGroups } from "./keys.tsx";
import { hsh, nrm, parseB, rlab, setExpr, setRange, srcTip } from "./lists.ts";
import { add, change, drop, type Line, linesOf, listKey, pin, skipped, T, takeLine, toggle } from "./manual.ts";
import { data, fmt } from "./state.ts";
import { ReadsAs } from "./texts.tsx";

type Of = { K: App; g: SearchField };
const Small = ({ children }: { children: string }) => <h5>{children}</h5>;

/** where the values of a field come from */
const Source = ({ g }: { g: SearchField }) => (
  <small className="sf-from" data-s-from="" data-tip={g.live ? g.gap : srcTip(g)}>
    {g.live
      ? `Searched in ${APPSERVICE.search}`
      : `${fmt(g.list?.length ?? 0)} values in the list of ${APPSERVICE.search}`}
  </small>
);

/** one end of a range, typed: a number that keeps the two ends in order is taken at once, any other when the field is left */
function End({ g, i, set }: { g: SearchField; i: 0 | 1; set: (i: 0 | 1, n: number | null, settle: boolean) => void }) {
  const [typed, setTyped] = useState<string | null>(null),
    said = g.range ? String(g.range[i]) : "",
    take = (text: string, settle: boolean) => set(i, text.trim() === "" ? null : Number(text), settle);
  return (
    <label className="sf-end">
      <span>{i ? "To" : "From"}</span>
      <input
        type="number"
        min={g.min}
        max={g.max}
        value={typed ?? said}
        placeholder={String(i ? g.max : g.min)}
        data-s-r={i}
        onChange={e => {
          setTyped(e.target.value);
          take(e.target.value, false);
        }}
        onBlur={e => {
          if (typed == null) return;
          take(e.target.value, true);
          setTyped(null);
        }}
        onKeyDown={e => {
          if (e.key !== "Enter") return;
          take(e.currentTarget.value, true);
          setTyped(null);
        }}
      />
    </label>
  );
}

function Range({ K, g, total }: Of & { total: number }) {
  const { min = 0, max = 0, hist = [], presets = [] } = g,
    [from, to] = g.range || [min, max],
    all = hist.reduce((a, b) => a + b, 0),
    top = Math.max(...hist),
    step = (max - min) / hist.length,
    set = (r: number[] | null) => change(K, () => setRange(g, r)),
    pc = (n: number) => `${((n - min) / (max - min || 1)) * 100}%`,
    end = (i: 0 | 1, n: number | null, settle: boolean) => {
      const r: (number | null)[] = [g.range?.[0] ?? null, g.range?.[1] ?? null];
      r[i] = n == null ? null : Math.min(max, Math.max(min, n));
      if (r[0] == null && r[1] == null) return set(null);
      const a = r[0] ?? min,
        b = r[1] ?? max;
      /* "1" on the way to "15" is under the start: it waits */
      if (a > b && !settle) return;
      set([Math.min(a, b), Math.max(a, b)]);
    };
  return (
    <div className="sf-range">
      {total ? (
        <div className="sf-hist" aria-hidden="true">
          {hist.map((h, i) => {
            const lo = min + i * step;
            return (
              <i
                key={lo}
                className={lo + step > from && lo < to ? "on" : ""}
                style={{ height: `${Math.max(6, Math.round((h / top) * 100))}%` }}
                data-tip={`${Math.round(lo)} to ${Math.round(lo + step)} ${g.unit ?? ""}: ${fmt(Math.round((total * h) / all))} people`}
              />
            );
          })}
        </div>
      ) : null}
      <div className="sf-scale">
        <s style={{ left: pc(from), right: `calc(100% - ${pc(to)})` }} />
        {([0, 1] as const).map(i => (
          <input
            key={i}
            type="range"
            aria-label={`${g.l}, ${i ? "to" : "from"}`}
            min={min}
            max={max}
            value={i ? to : from}
            onChange={e => {
              const n = Number(e.target.value);
              end(i, i ? Math.max(n, from) : Math.min(n, to), true);
            }}
          />
        ))}
      </div>
      <div className="sf-ends">
        <End g={g} i={0} set={end} />
        <End g={g} i={1} set={end} />
        {g.unit ? <span>{g.unit}</span> : null}
      </div>
      <div className="sf-chips">
        {presets.map(([a, b]) => (
          <Hit
            key={`${a}-${b}`}
            label={rlab({ ...g, range: [a, b] })}
            className="sf-preset"
            aria-pressed={!!g.range && from === a && to === b}
            data-s-rp={`${a}-${b}`}
            onClick={() => set([a, b])}
          >
            {rlab({ ...g, range: [a, b] })}
          </Hit>
        ))}
      </div>
    </div>
  );
}

const Switches = ({ K, g, total }: Of & { total: number }) => (
  <ul className="sf-list">
    {(g.opts || []).map(([v, says, share]) => {
      const on = g.inc.includes(String(v));
      return (
        <li key={v}>
          <Hit
            label={String(v)}
            role="checkbox"
            aria-checked={on}
            className="sf-row"
            data-s-opt={v}
            onClick={() => toggle(K, String(v))}
          >
            <span className="sf-v">
              {String(v)}
              <small>{String(says)}</small>
            </span>
            {total ? <small className="num">{fmt(Math.round((total * Number(share)) / 100))}</small> : null}
            <Icon name={on ? "check" : "plus"} />
          </Hit>
        </li>
      );
    })}
  </ul>
);

function Options({ K, g, total }: Of & { total: number }) {
  const [q, setQ] = useState(""),
    opts = g.opts || [],
    shown = opts.filter(([v]) => nrm(v).includes(nrm(q.trim())));
  return (
    <>
      {g.list && opts.length > 6 ? (
        <label className="sf-in">
          <input
            aria-label={`Find in ${opts.length} values`}
            placeholder={`Find in ${opts.length} values`}
            value={q}
            data-s-of=""
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && shown[0]) toggle(K, String(shown[0][0]));
            }}
          />
        </label>
      ) : null}
      <ul className="sf-list">
        {shown.map(([v, share]) => {
          const on = g.inc.includes(String(v));
          return (
            <li key={v}>
              <Hit
                label={String(v)}
                role={g.one ? "radio" : "checkbox"}
                aria-checked={on}
                className="sf-row"
                data-s-opt={v}
                onClick={() => toggle(K, String(v))}
              >
                <span className="sf-v">
                  <Found text={String(v)} typed={q} />
                </span>
                {total ? <small className="num">{fmt(Math.round((total * Number(share)) / 100))}</small> : null}
                <Icon name={on ? "check" : "plus"} />
              </Hit>
            </li>
          );
        })}
      </ul>
      {g.list ? <Source g={g} /> : null}
    </>
  );
}

const SIGNS = ["AND", "OR", "NOT", "( )", '" "'];
function Expression({ K, g }: Of) {
  const field = useRef<HTMLTextAreaElement>(null),
    skip = skipped(g),
    set = (v: string) => {
      change(K, () => {
        setExpr(g, v);
        const asked = parseB(v).filter(x => !x.not);
        g.groups = asked.map(x => x.terms);
        Object.assign(g, { labels: undefined });
      });
      field.current?.focus();
    };
  return (
    <div className="sf-expr">
      <KeyGroups K={K} g={g} />
      <textarea
        ref={field}
        rows={3}
        spellCheck={false}
        aria-label="Expression"
        placeholder='"contract management" AND (FIDIC OR NEC)'
        value={g.expr || ""}
        data-s-kexpr=""
        onChange={e => set(e.target.value)}
      />
      <div className="sf-chips">
        {SIGNS.map(o => (
          <Hit
            key={o}
            label={o}
            className="sf-preset"
            data-s-kop={o}
            onClick={() => set(`${g.expr ? `${g.expr.trimEnd()} ` : ""}${o} `)}
          >
            {o}
          </Hit>
        ))}
        {(g.sug || []).map(v => (
          <Hit
            key={v}
            label={v}
            className="sf-preset"
            data-s-ksug={v}
            onClick={() => {
              g.sug = (g.sug || []).filter(x => x !== v);
              set(`${g.expr?.trim() ? `${g.expr.trim()} AND ` : ""}${v}`);
            }}
          >
            <Icon name="plus" size={12} />
            {v}
          </Hit>
        ))}
      </div>
      <ReadsAs text={g.expr || ""} />
      {g.stop ? (
        <small className={skip ? "w" : ""} data-s-kstop="" data-tip={g.stop.join(", ")}>
          {skip ? (
            <>
              {APPSERVICE.searchCap} ignores <b>{skip.gone.join(", ")}</b> inside {skip.phrase}. It finds {skip.left}.
            </>
          ) : (
            `${APPSERVICE.searchCap} skips ${g.stop.length} small words inside a phrase`
          )}
        </small>
      ) : null}
    </div>
  );
}

/** what is picked, in the input's own box: an included value can be a must, a left out one is struck */
function Picked({ K, g }: Of) {
  const unlisted = (v: string) =>
    g.list?.length && !g.list.some(x => x.v === v) ? `Typed value, not in ${APPSERVICE.search}'s list` : undefined;
  return (
    <>
      {(["inc", "exc"] as const).flatMap(side =>
        g[side].map(v => (
          <span key={`${side} ${v}`} className={`sf-chip ${side}`} data-s-val={side} data-tip={unlisted(v)}>
            {side === "exc" ? <Icon name="ban" size={12} /> : null}
            <span className="sf-said">{v}</span>
            {side === "inc" ? (
              <Hit
                label={`Must have ${v}`}
                aria-pressed={!!g.pin?.includes(v)}
                className="sf-pin"
                data-tip="Must have"
                data-s-pin={v}
                onClick={() => pin(K, v)}
              >
                <Icon name="pin" size={11} />
              </Hit>
            ) : null}
            <Hit label={`Remove ${v}`} className="sf-x" onClick={() => drop(K, v, side)}>
              <Icon name="x" size={11} />
            </Hit>
          </span>
        ))
      )}
    </>
  );
}

function Values({ K, g }: Of) {
  const { real } = data(K),
    { parts, none, foot } = linesOf(g),
    q = T.q.trim(),
    offered = q || T.grp ? [] : (g.sug || []).filter(v => !g.inc.includes(v) && !g.exc.includes(v));
  let i = -1;
  const act = (v: string, out: boolean) =>
    change(K, () => {
      const [to, from] = out ? (["exc", "inc"] as const) : (["inc", "exc"] as const);
      g.sug = (g.sug || []).filter(x => x !== v);
      g[from] = g[from].filter(x => x !== v);
      if (!g[to].includes(v)) g[to].push(v);
    });
  const out = (v: string, run: () => void) => (
    <Hit label={`Leave out ${v}`} className="sf-out" data-tip="Leave out" data-s-taex={v} onClick={run}>
      <Icon name="minus" />
    </Hit>
  );
  const row = (l: Line) => {
    i++;
    const chosen = g.inc.includes(l.v),
      left = g.exc.includes(l.v);
    return (
      <li key={l.v} className={i === T.i && (q || T.i) ? "on" : ""}>
        <Hit
          label={l.typed ?? l.v}
          className="sf-row"
          data-s-tav={l.group ? undefined : l.v}
          data-s-tag={l.group ? l.v : undefined}
          data-s-typed={l.typed ? "" : undefined}
          onMouseDown={e => e.preventDefault()}
          onClick={() => takeLine(K, l, T.out && !l.group)}
        >
          <span className="sf-v">
            {l.typed ?? <Found text={l.v} typed={q} />}
            {l.sub ? <small>{l.sub}</small> : null}
          </span>
          {l.group ? (
            <small className="num">{l.group.chosen ? `${l.group.chosen} of ${l.group.of}` : l.group.of}</small>
          ) : l.kind ? (
            <small>{l.kind}</small>
          ) : null}
          {l.group ? <Icon name="chevron-right" /> : chosen ? <Icon name="check" /> : left ? <Icon name="ban" /> : null}
        </Hit>
        {l.group || l.typed ? null : out(l.v, () => takeLine(K, l, true))}
      </li>
    );
  };
  return (
    <>
      <label className="sf-in">
        <Picked K={K} g={g} />
        <input
          aria-label={`Search ${g.l.toLowerCase()}`}
          placeholder={T.out ? "Leave out" : g.inc.length || g.exc.length ? "Add" : `Add to ${g.l.toLowerCase()}`}
          value={T.q}
          autoComplete="off"
          data-s-ta=""
          onChange={e => {
            Object.assign(T, { q: e.target.value, i: 0, grp: null, open: true });
            K.redraw();
          }}
          onKeyDown={e => {
            /* with nothing typed Escape closes the popup, Backspace takes the last value back and Enter takes nothing */
            const bare = !T.q && !T.grp;
            if (e.metaKey || e.ctrlKey || (bare && (e.key === "Escape" || (e.key === "Enter" && !T.i)))) return;
            const last = e.key === "Backspace" && bare ? [...g.inc, ...g.exc].at(-1) : undefined;
            if (last) return drop(K, last, g.exc.includes(last) ? "exc" : "inc");
            T.open = true;
            if (!listKey(K, e.key, e.shiftKey || T.out)) return;
            e.preventDefault();
            e.stopPropagation();
          }}
        />
      </label>
      <div className="sf-scroll" data-s-tal="">
        {T.grp && !q ? (
          <Hit
            label={`All groups, ${T.grp}`}
            className="sf-row"
            data-s-tab=""
            onClick={() => {
              Object.assign(T, { grp: null, i: 0 });
              K.redraw();
            }}
          >
            <Icon name="chevron-left" />
            <span className="sf-v">{T.grp}</span>
          </Hit>
        ) : null}
        {offered.length ? (
          <ul className="sf-list">
            {offered.map(v => (
              <li key={v}>
                <Hit
                  label={v}
                  className="sf-row"
                  /* the demo's figure is invented, and nothing counts it on the agency's own data */
                  data-tip={real ? undefined : "People this adds"}
                  data-s-sug={v}
                  onClick={() => (T.out ? act(v, true) : add(K, v))}
                >
                  <span className="sf-v">{v}</span>
                  {real ? null : <small className="num">+{40 + (hsh(v) % 380)}</small>}
                </Hit>
                {out(v, () => act(v, true))}
              </li>
            ))}
          </ul>
        ) : null}
        {none ? (
          <small data-s-none="">
            No value of {APPSERVICE.search}'s list holds “{q}”
          </small>
        ) : null}
        {/* a live field's own suggestions are the lines above */}
        {(g.live && !q ? [] : parts).map(p => (
          <section key={p.head ?? ""}>
            {p.head ? <Small>{p.head}</Small> : null}
            <ul className="sf-list">{p.lines.filter(l => !offered.includes(l.v)).map(row)}</ul>
          </section>
        ))}
        {!g.live && q && foot ? <small>{foot}</small> : null}
      </div>
      {g.levels ? <Level K={K} g={g} levels={g.levels} /> : null}
      <Source g={g} />
      <Hit label="Use as an assessment criterion" className="sf-entry" data-go="o01-criteria">
        <Icon name="list-checks" />
        Use as an assessment criterion
      </Hit>
    </>
  );
}
const Level = ({ K, g, levels }: Of & { levels: string[] }) => (
  <div className="sf-level">
    <Small>Proficiency, at least</Small>
    <div className="sf-chips" role="radiogroup" aria-label="Proficiency">
      {levels.map((l, i) => (
        <Hit
          key={l}
          label={l}
          className="sf-preset"
          role="radio"
          aria-checked={i === g.prof}
          data-s-prof={i}
          onClick={() =>
            change(K, () => {
              g.prof = i;
            })
          }
        >
          {l}
        </Hit>
      ))}
    </div>
  </div>
);

export function FieldOf({ K, g, total }: Of & { total: number }) {
  switch (g.kind) {
    case "range":
      return <Range K={K} g={g} total={total} />;
    case "toggles":
      return <Switches K={K} g={g} total={total} />;
    case "options":
      return <Options K={K} g={g} total={total} />;
    case "bool":
      return <Expression K={K} g={g} />;
  }
  return <Values K={K} g={g} />;
}

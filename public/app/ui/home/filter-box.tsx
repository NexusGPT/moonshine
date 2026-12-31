/* The values of one split, each with a small bar and its count: a press keeps or drops it, and the menu stays open. */
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Popup } from "../../_kit/react/popup.tsx";
import type { Facts } from "./facts.ts";
import { DIM, MS, type Page, rowsOf, type Spec, vals } from "./query.ts";

export function FilterBox(props: {
  F: Facts;
  page: Page;
  spec: Spec;
  dim: string;
  by: HTMLElement;
  put(s: Spec): void;
  onClose(): void;
}) {
  const { F, spec: sp, dim: d, put } = props,
    m = MS[sp.m],
    rows = rowsOf(F, { m: sp.m, by: d, c: sp.by }, props.page),
    on = sp.f?.[d] ?? [],
    count = (val: string) => rows.filter(r => String(r[d]) === val).reduce((a, r) => a + r.v, 0),
    all = vals(F, d, rows),
    max = Math.max(1, ...all.map(count));
  const keep = (list: string[]) => put({ ...sp, f: { ...sp.f, [d]: list } });
  return (
    <Popup by={props.by} label={`Filter ${DIM[d].n}`} role="dialog" onClose={props.onClose} className="o01hm-pop">
      <div className="o01hm-all">
        <div className="fm9">
          <h3>
            {DIM[d].n}
            {on.length ? (
              <Hit label="Clear" onClick={() => keep([])}>
                Clear
              </Hit>
            ) : null}
          </h3>
          {all.map(val => (
            <Hit
              key={val}
              className={`ck9 ${on.includes(val) ? "on" : ""}`}
              label={val}
              role="menuitemcheckbox"
              aria-checked={on.includes(val)}
              onClick={() => keep(on.includes(val) ? on.filter(x => x !== val) : [...on, val])}
            >
              <i>
                <Icon name="check" size={11} />
              </i>
              <span className="t9">
                {val}
                {m.count ? <em style={{ width: `${((count(val) / max) * 100).toFixed(0)}%` }} /> : null}
              </span>
              <b>{m.count ? count(val) : ""}</b>
            </Hit>
          ))}
        </div>
      </div>
    </Popup>
  );
}

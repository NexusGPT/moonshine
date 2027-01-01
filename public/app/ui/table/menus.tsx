/* The menus of a table with cells: a column, the right click, the list of columns, the sorts, the groups, a total, a new field. */
import { type ReactNode, useState } from "react";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { arrows, Popup } from "../../_kit/react/popup.tsx";
import { retype } from "../fields/columns.ts";
import { addField, changeField, fieldById, newId, removeField } from "../fields/store.ts";
import { carryInList } from "./carry.ts";
import { isNumber, KIND, KINDS, type Kind, TOTALS } from "./kinds.ts";
import type { Col, Id, Model } from "./model.ts";
import type { TSort } from "./rules.ts";

export type Open =
  | { m: "column"; col: string; by: HTMLElement }
  | { m: "context"; row: Id; col: string; by: HTMLElement }
  | { m: "columns"; at: number | null; by: HTMLElement }
  | { m: "sorts"; by: HTMLElement }
  | { m: "group"; by: HTMLElement }
  | { m: "total"; col: string; by: HTMLElement }
  | { m: "why"; row: Id; col: string; by: HTMLElement };

export type Act<R> = {
  T: Model<R>;
  open(menu: Open | null): void;
  /** the widest text of a column */
  fit(col: string): number;
  /** says something with a way back */
  said(words: string): void;
  /** opens the editor, the copy and the rest of a cell */
  cell(what: "edit" | "copy" | "same"): void;
  lines(row: Id): R[];
};

type ItemProps = {
  icon?: string;
  children: ReactNode;
  run(): void;
  on?: boolean;
  off?: boolean;
  end?: ReactNode;
  hook?: string;
  /** its explained word */
  say?: string;
};
const Item = ({ icon, children, run, on, off, end, hook, say }: ItemProps) => (
  <Hit
    label={typeof children === "string" ? children : (hook ?? "item")}
    role="menuitem"
    className={`ms-mi ${on ? "on" : ""}`}
    isDisabled={off}
    onClick={run}
    data-mt-item={hook}
    data-say={say}
  >
    {icon ? <Icon name={icon} /> : null}
    <span>{children}</span>
    {on ? <Icon name="check" /> : null}
    {end ? <em>{end}</em> : null}
  </Hit>
);

/** the two words for the orders of a column, the high end first */
export const orders = <R,>(c: Col<R> | undefined): [string, string] =>
  c?.dir ?? (c && (c.t === "num" || isNumber(c.kind)) ? ["High first", "Low first"] : ["Z to A", "A to Z"]);
/** the direction of the first press */
export const firstWay = <R,>(c: Col<R> | undefined) => (c && (c.t === "num" || isNumber(c.kind)) ? -1 : 1);

function ColumnMenu<R>({ act, id, by }: { act: Act<R>; id: string; by: HTMLElement }) {
  const { T } = act,
    S = T.state,
    C = T.cols(),
    c = C.find(x => x.id === id),
    named = id === "name",
    label = named ? T.spec.name.l : (c?.l ?? ""),
    shown = C.filter(x => !S.hide.has(x.id)),
    at = shown.findIndex(x => x.id === id),
    sorted = S.sort.find(s => s.k === id),
    [high, low] = orders(c),
    canSort = T.spec.remote ? T.spec.remote.sort.includes(id) : named || T.sortable(C).some(x => x.id === id),
    canFilter = !named && T.filterable(C).some(x => x.id === id),
    field = c?.field && T.spec.fields ? fieldById(id) : undefined,
    [types, setTypes] = useState(false),
    [name, setName] = useState(label),
    close = () => act.open(null),
    then = (run: () => void) => () => {
      close();
      run();
    },
    sortOne = (d: number) => then(() => T.sort(sorted?.d === d ? S.sort.filter(s => s.k !== id) : [{ k: id, d }]));
  if (types && field && T.spec.fields) {
    const own = T.spec.fields;
    return (
      <div className="mt-menu">
        <h3>Type of {label}</h3>
        <div className="mt-types">
          {KINDS.map(k => (
            <Item
              key={k}
              icon={KIND[k].icon}
              on={field.ty === k}
              hook={`type-${k}`}
              run={then(() => {
                if (k === field.ty) return;
                const rows = T.spec.remote ? T.spec.remote.rows() : T.spec.rows(),
                  turn = retype(field, k, rows, own);
                turn.redo();
                T.step(turn);
                T.spec.redraw();
                act.said(
                  `${label} is now ${KIND[k].name.toLowerCase()}${turn.lost ? `. ${turn.lost} values did not fit` : ""}`
                );
              })}
            >
              {KIND[k].name}
            </Item>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="mt-menu">
      {named ? null : (
        <form
          className="mt-name"
          onSubmit={e => {
            e.preventDefault();
            close();
            if (field) {
              if (name.trim()) changeField(field.id, { n: name.trim() });
              T.spec.redraw();
            } else T.rename(id, name === T.spec.cols().find(x => x.id === id)?.l ? "" : name);
          }}
        >
          <Icon name={c?.icon ?? "type"} />
          <input value={name} aria-label="Name of the column" maxLength={28} onChange={e => setName(e.target.value)} />
        </form>
      )}
      {canSort ? (
        <>
          <Item icon="arrow-up" on={sorted?.d === 1} hook="up" run={sortOne(1)}>
            {`Sort ${low}`}
          </Item>
          <Item icon="arrow-down" on={sorted?.d === -1} hook="down" run={sortOne(-1)}>
            {`Sort ${high}`}
          </Item>
          {S.sort.length && !sorted && T.most > 1 ? (
            <Item
              icon="list-ordered"
              hook="then"
              run={then(() => T.sort([...S.sort, { k: id, d: firstWay(c) }]))}
            >{`Then by ${label.toLowerCase()}`}</Item>
          ) : null}
        </>
      ) : null}
      <hr />
      {canFilter ? (
        <Item icon="list-filter" hook="filter" run={then(() => T.filterOn(id))}>
          Filter
        </Item>
      ) : null}
      {c && T.groupable([c]).length ? (
        <Item icon="group" hook="group" run={then(() => T.group(S.group === id ? null : id))}>
          {S.group === id ? "No groups" : "Group"}
        </Item>
      ) : null}
      {named ? null : (
        <Item icon="pin" hook="pin" say="table:lock" run={then(() => T.pinTo(at < S.pin ? at : at + 1))}>
          {at < S.pin ? "Unfreeze" : at ? "Freeze up to here" : "Freeze"}
        </Item>
      )}
      <Item icon="move-horizontal" hook="fit" run={then(() => T.width(id, act.fit(id)))}>
        Fit the width to the text
      </Item>
      <hr />
      {named ? null : (
        <Item icon="between-vertical-start" hook="before" run={() => act.open({ m: "columns", at, by })}>
          Add a column before
        </Item>
      )}
      <Item icon="between-vertical-end" hook="after" run={() => act.open({ m: "columns", at: named ? 0 : at + 1, by })}>
        Add a column after
      </Item>
      {named ? null : (
        <>
          <Item icon="arrow-left" hook="left" off={at < 1} run={then(() => T.place(id, at - 1))}>
            Move left
          </Item>
          <Item icon="arrow-right" hook="right" off={at >= shown.length - 1} run={then(() => T.place(id, at + 1))}>
            Move right
          </Item>
          <Item
            icon="eye-off"
            hook="hide"
            say="table:hide"
            run={then(() => {
              act.said(`${label} hidden`);
              T.hideColumn(id);
            })}
          >
            Hide
          </Item>
        </>
      )}
      {field ? (
        <>
          <hr />
          <Item icon={KIND[field.ty].icon} hook="type" run={() => setTypes(true)}>
            {`Type: ${KIND[field.ty].name.toLowerCase()}`}
          </Item>
          <Item
            icon="trash-2"
            hook="delete"
            run={then(() => {
              const turn = (gone: boolean) => () => {
                removeField(field.id, gone);
                T.spec.redraw();
              };
              turn(true)();
              T.step({ undo: turn(false), redo: turn(true) });
              act.said(`${field.n} deleted for everyone`);
            })}
          >
            Delete the field
          </Item>
        </>
      ) : null}
    </div>
  );
}

function NewField<R>({ act, at, back, start }: { act: Act<R>; at: number | null; back(): void; start: string }) {
  const { T } = act,
    [name, setName] = useState(start),
    [ty, setTy] = useState<Kind>("text"),
    [op, setOp] = useState("");
  return (
    <form
      className="mt-menu mt-new"
      onSubmit={e => {
        e.preventDefault();
        const own = T.spec.fields,
          n = name.trim();
        if (!own || !n) return;
        const names = op
            .split(",")
            .map(s => s.trim().slice(0, 80))
            .filter(Boolean),
          made = addField({
            of: own.of,
            n,
            ty,
            op:
              ty === "one" || ty === "many"
                ? { choices: [...new Set(names)].map(n => ({ id: newId(), n })) }
                : ty === "money"
                  ? { currency: "EUR" }
                  : {}
          });
        act.open(null);
        T.place(made.id, at ?? T.cols().filter(c => !T.state.hide.has(c.id)).length);
      }}
    >
      <h3>
        <Hit label="Back" onClick={back}>
          <Icon name="chevron-left" />
        </Hit>
        New field
      </h3>
      <label className="mt-name">
        <Icon name={KIND[ty].icon} />
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Name of the field"
          aria-label="Name of the field"
          maxLength={28}
          autoComplete="off"
        />
      </label>
      <div className="mt-types" role="radiogroup" aria-label="Type">
        {KINDS.map(k => (
          <Hit
            key={k}
            label={KIND[k].name}
            role="radio"
            aria-checked={ty === k}
            className={`ms-mi ${ty === k ? "on" : ""}`}
            onClick={() => setTy(k)}
            data-mt-type={k}
          >
            <Icon name={KIND[k].icon} />
            <span>{KIND[k].name}</span>
          </Hit>
        ))}
      </div>
      {ty === "one" || ty === "many" ? (
        <label className="mt-choices">
          <span>Choices, with a comma between them</span>
          <input
            value={op}
            onChange={e => setOp(e.target.value)}
            placeholder="Junior, Medior, Senior"
            aria-label="Choices"
          />
        </label>
      ) : null}
      <footer>
        <Hit label="Add the field" type="submit" className="ms-btn dark sm" isDisabled={!name.trim()} data-mt-add="">
          Add the field
        </Hit>
      </footer>
    </form>
  );
}

function Columns<R>({ act, at }: { act: Act<R>; at: number | null }) {
  const { T } = act,
    S = T.state,
    [q, setQ] = useState(""),
    [making, setMaking] = useState(false),
    C = T.cols(),
    has = (c: Col<R>) => c.l.toLowerCase().includes(q.trim().toLowerCase()),
    shown = C.filter(c => !S.hide.has(c.id)),
    hidden = C.filter(c => S.hide.has(c.id) && has(c)),
    add = (id: string) => {
      if (at !== null) act.open(null);
      T.place(id, at ?? shown.length);
    };
  if (making) return <NewField act={act} at={at} start={q.trim()} back={() => setMaking(false)} />;
  const row = (c: Col<R>, on: boolean) => (
    <div
      key={c.id}
      className={`mt-cl ${on ? "" : "off"}`}
      data-mt-col={c.id}
      onPointerDown={e => {
        if (!on || q || (e.target instanceof Element && e.target.closest("button"))) return;
        carryInList(e.nativeEvent, e.currentTarget, ".mt-cl:not(.off)", (_from, to) => T.place(c.id, to));
      }}
    >
      {on ? <Icon name="grip-vertical" className="grip" /> : null}
      <Icon name={c.icon ?? "type"} />
      <span>{c.l}</span>
      {on && shown.indexOf(c) < S.pin ? <Icon name="pin" /> : null}
      <Hit
        role="switch"
        aria-checked={on}
        label={c.l}
        data-mt-switch={c.id}
        onClick={() => (on ? T.hideColumn(c.id) : add(c.id))}
      >
        <i className={on ? "on" : ""} />
      </Hit>
    </div>
  );
  return (
    <div className="mt-menu">
      <form
        className="mt-name"
        onSubmit={e => {
          e.preventDefault();
          if (hidden[0]) add(hidden[0].id);
          else if (q.trim() && T.spec.fields) setMaking(true);
        }}
      >
        <Icon name="search" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a column" aria-label="Find a column" />
      </form>
      <div className="mt-scrollbox">
        {at !== null ? (
          hidden.map(c => (
            <Item key={c.id} icon={c.icon ?? "type"} hook={`add-${c.id}`} run={() => add(c.id)}>
              {c.l}
            </Item>
          ))
        ) : (
          <>
            {shown.some(has) ? (
              <h3>
                Shown
                <Hit label="Reset" onClick={() => T.backToStart()} data-mt-reset="">
                  Reset
                </Hit>
              </h3>
            ) : null}
            {shown.filter(has).map(c => row(c, true))}
            {hidden.length ? <h3>Hidden</h3> : null}
            {hidden.map(c => row(c, false))}
          </>
        )}
        {at !== null && !hidden.length ? <p>No hidden column has this name</p> : null}
      </div>
      {T.spec.fields ? (
        <Item icon="plus" hook="new-field" run={() => setMaking(true)}>
          New field
        </Item>
      ) : null}
      {at === null ? (
        <footer>
          <span>Lines</span>
          {["Two rows", "One row"].map((t, i) => (
            <Hit label={t} key={t} className={S.den === i ? "on" : ""} onClick={() => T.density(i)} data-mt-den={i}>
              {t}
            </Hit>
          ))}
        </footer>
      ) : null}
    </div>
  );
}

function Sorts<R>({ act }: { act: Act<R> }) {
  const { T } = act,
    S = T.state,
    C = T.cols(),
    [pick, setPick] = useState<number | null>(null),
    name = (id: string) => (id === "name" ? T.spec.name.l : (C.find(c => c.id === id)?.l ?? id)),
    can = [...(T.spec.remote ? [] : ["name"]), ...T.sortable(C).map(c => c.id)],
    set = (sort: TSort[]) => T.sort(sort);
  if (pick !== null)
    return (
      <div className="mt-menu">
        <h3>
          <Hit label="Back" onClick={() => setPick(null)}>
            <Icon name="chevron-left" />
          </Hit>
          {pick < S.sort.length ? "Change the column" : "Then sort by"}
        </h3>
        <div className="mt-scrollbox">
          {can
            .filter(id => !S.sort.some(s => s.k === id))
            .map(id => (
              <Item
                key={id}
                hook={`by-${id}`}
                run={() => {
                  const next = [...S.sort];
                  next[pick] = { k: id, d: firstWay(C.find(c => c.id === id)) };
                  set(next);
                  setPick(null);
                }}
              >
                {name(id)}
              </Item>
            ))}
        </div>
      </div>
    );
  return (
    <div className="mt-menu mt-sorts">
      {S.sort.map((s, i) => {
        const [high, low] = orders(C.find(c => c.id === s.k));
        return (
          <div
            key={s.k}
            className="mt-so"
            data-mt-so={i}
            onPointerDown={e => {
              if (e.target instanceof Element && e.target.closest("button")) return;
              carryInList(e.nativeEvent, e.currentTarget, ".mt-so", (from, to) => {
                const next = [...T.state.sort];
                next.splice(to, 0, ...next.splice(from, 1));
                set(next);
              });
            }}
          >
            <Icon name="grip-vertical" className="grip" />
            <Hit label={name(s.k)} className="mt-by" onClick={() => setPick(i)}>
              {name(s.k)}
            </Hit>
            {([1, -1] as const).map(d => (
              <Hit
                label={d > 0 ? low : high}
                key={d}
                className={s.d === d ? "on" : ""}
                data-mt-way={`${i}|${d}`}
                onClick={() => set(S.sort.map((x, j) => (j === i ? { ...x, d } : x)))}
              >
                {d > 0 ? low : high}
              </Hit>
            ))}
            <Hit label="Remove this sort" data-mt-unsort={i} onClick={() => set(S.sort.filter((_, j) => j !== i))}>
              <Icon name="x" />
            </Hit>
          </div>
        );
      })}
      {S.sort.length ? null : (
        <p className="mt-none" title="Carry a line by its name to set your own order">
          {S.ord.length ? "Your own order" : "No sort"}
        </p>
      )}
      {S.sort.length < T.most ? (
        <Item icon="plus" hook="add-sort" run={() => setPick(S.sort.length)}>
          {S.sort.length ? "Then sort by" : "Sort by a column"}
        </Item>
      ) : null}
    </div>
  );
}

export function Menus<R>({ act, menu }: { act: Act<R>; menu: Open }) {
  const { T } = act,
    S = T.state,
    C = T.cols(),
    close = () => act.open(null),
    then = (run: () => void) => () => {
      close();
      run();
    };
  let body: ReactNode = null,
    label = "Menu";
  if (menu.m === "column") {
    label = "Column";
    body = <ColumnMenu key={menu.col} act={act} id={menu.col} by={menu.by} />;
  } else if (menu.m === "columns") {
    label = "Columns";
    body = <Columns act={act} at={menu.at} />;
  } else if (menu.m === "sorts") {
    label = "Sort";
    body = <Sorts act={act} />;
  } else if (menu.m === "group") {
    label = "Group";
    body = (
      <div className="mt-menu">
        {T.groupable(C).map(c => (
          <Item
            key={c.id}
            icon={c.icon ?? "type"}
            on={S.group === c.id}
            hook={`group-${c.id}`}
            run={() => {
              close();
              T.group(S.group === c.id ? null : c.id);
            }}
          >
            {c.l}
          </Item>
        ))}
        {S.group ? (
          <>
            <hr />
            <Item icon="arrow-up-down" hook="turn" run={then(() => T.groupTurn())}>
              Turn the order around
            </Item>
            <Item icon="fold-vertical" hook="fold" run={then(() => T.foldAll(!S.coll.size))}>
              {S.coll.size ? "Open all groups" : "Fold all groups"}
            </Item>
            <Item icon="ungroup" hook="ungroup" run={then(() => T.group(null))}>
              No groups
            </Item>
          </>
        ) : null}
      </div>
    );
  } else if (menu.m === "total") {
    label = "Total";
    const c = C.find(x => x.id === menu.col),
      num = c ? c.t === "num" || isNumber(c.kind) : false,
      on = S.calc[menu.col];
    body = (
      <div className="mt-menu">
        <h3>Total</h3>
        {Object.entries(TOTALS)
          .filter(([, v]) => !v[2] || num)
          .map(([k, v]) => (
            <Item key={k} on={on === k} hook={`total-${k}`} run={then(() => T.total(menu.col, k))}>
              {v[0]}
            </Item>
          ))}
        {on ? (
          <Item icon="x" hook="total-none" run={then(() => T.total(menu.col, ""))}>
            No total
          </Item>
        ) : null}
      </div>
    );
  } else if (menu.m === "why") {
    label = "Where this comes from";
    const c = C.find(x => x.id === menu.col),
      [row] = act.lines(menu.row),
      why =
        typeof c?.from === "function"
          ? row === undefined
            ? ""
            : c.from(row)
          : (c?.from ?? "This value cannot be changed here");
    body = (
      <div className="mt-menu">
        <p data-mt-why="">{why}</p>
        {c?.see && row !== undefined ? (
          <Item icon="arrow-up-right" hook="see" run={then(() => c.see?.open(row))}>
            {c.see.label}
          </Item>
        ) : null}
      </div>
    );
  } else {
    label = "Line";
    const rows = act.lines(menu.row),
      c = C.find(x => x.id === menu.col),
      one = rows.length === 1;
    body = (
      <div className="mt-menu">
        {one ? (
          <Item icon="panel-right" hook="open" end="Space" run={then(() => T.spec.open(menu.row))}>
            Open
          </Item>
        ) : (
          <h3>{T.many(rows.length)}</h3>
        )}
        {c ? (
          <>
            <hr />
            {c.set ? (
              <Item icon="pencil" hook="edit" end="↵" run={then(() => act.cell("edit"))}>
                {`Edit ${c.l.toLowerCase()}`}
              </Item>
            ) : null}
            <Item icon="copy" hook="copy" end="⌘ C" run={then(() => act.cell("copy"))}>
              Copy
            </Item>
            {one && T.filterable(C).some(x => x.id === c.id) ? (
              <Item icon="list-filter" hook="same" run={then(() => act.cell("same"))}>
                {`Show the same ${c.l.toLowerCase()}`}
              </Item>
            ) : null}
          </>
        ) : null}
        {T.spec.menu || T.spec.remove ? <hr /> : null}
        {T.spec.menu?.(rows).map(a => (
          <Item key={a.label} icon={a.icon} hook={`own-${a.label}`} run={then(() => a.on())}>
            {a.label}
          </Item>
        ))}
        {T.spec.remove ? (
          <Item
            icon="trash-2"
            hook="remove"
            run={() => {
              close();
              T.spec.remove?.(rows.map(T.spec.key));
              T.spec.redraw();
            }}
          >
            Remove
          </Item>
        ) : null}
      </div>
    );
  }
  return (
    <Popup
      key={menu.m}
      by={menu.by}
      label={label}
      className="mt-pop"
      onClose={close}
      onKeyDown={e => arrows(e, "menuitem")}
    >
      {body}
    </Popup>
  );
}

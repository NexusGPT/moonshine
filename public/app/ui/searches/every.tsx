/* Searches of every need (view o01-every-search): one list on the app's shared table, with each search's need, what it found and its plan.
   A search opens in the Searches tab of its need; what is done to one (run, pause, plan, archive) is in its "..." and on a right click. */
import "../say/index.ts";
import { useMemo, useState } from "react";
import type { App, ScreenView, SearchRec } from "../../../../src/screen-types.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Head } from "../../_kit/react/page.tsx";
import { type Action, Menu } from "../../_kit/react/popup.tsx";
import { FilterPill } from "../table/barline.tsx";
import { type Col, type Model, tableModel } from "../table/model.ts";
import { BigTable } from "../table/table.tsx";
import { data, nameOf, R } from "./base.ts";
import { model } from "./model.ts";
import { openSchedule, pause, restoreAll, runNow } from "./moves.ts";
import { needOfS } from "./need-add.ts";
import { nextOf, rows, stateOf } from "./overview.ts";
import { timeWords } from "./schedule.ts";
import { ScheduleWindow } from "./schedule.tsx";
import "./every.css";

/** a line: a search of the list, by its place in the model */
type Line = { S: SearchRec; i: number };

const page: { K: App | null; T: Model<Line> | null } = { K: null, T: null };
const app = () => {
  if (!page.K) throw new Error("the list of searches is not drawn yet");
  return page.K;
};
const needName = (l: Line) => needOfS(app(), l.S)?.need ?? "No need";
const openSearch = (l: Line) => app().go("o01-searches", `s=${l.S.at}`);
/** what a search can have done to it from the list, as the older list did: run now, pause or resume, its schedule */
const acts = (l: Line): Action[] => {
  const K = app(),
    once = l.S.f.rep === "once";
  return [
    { label: "Open in its need", icon: "arrow-up-right", run: () => openSearch(l) },
    { label: "Run now", icon: "play", off: R.busy.has(l.i), run: () => runNow(K, l.i) },
    {
      label: l.S.paused ? "Resume" : "Pause",
      icon: l.S.paused ? "rotate-cw" : "pause",
      off: once,
      run: () => pause(K, l.S)
    },
    { label: "Edit the schedule", icon: "calendar-clock", run: () => openSchedule(K, l.i) }
  ];
};

const text = (id: string, l: string, w: number, v: (x: Line) => string, more: Partial<Col<Line>> = {}): Col<Line> => ({
  id,
  l,
  g: "Searches",
  w,
  kind: "text",
  v,
  ...more
});
const count = (id: string, l: string, v: (x: Line) => number): Col<Line> => ({
  id,
  l,
  g: "Searches",
  w: 100,
  kind: "num",
  v
});
/* each head opens its word of say/searches.ts; the state of one line says which it is */
const columns = (): Col<Line>[] => all().map(c => (c.id === "acts" ? c : { ...c, say: `searches:col-${c.id}` }));
const all = (): Col<Line>[] => [
  text("need", "Need", 180, needName, { group: true }),
  text("client", "Client", 140, l => needOfS(app(), l.S)?.client ?? ""),
  count("found", "Found", l => l.S.found),
  count("fresh", "New", l => l.S.fresh),
  text("sched", "Schedule", 200, l => l.S.sched ?? ""),
  text("state", "State", 110, l => stateOf(app(), l.S, l.i).label, {
    sayCell: l => ({ say: "searches:col-state", line: `This one: ${stateOf(app(), l.S, l.i).label}` })
  }),
  text("last", "Last run", 150, l => timeWords(l.S.last)),
  text("next", "Next run", 130, l => (l.S.paused ? "Paused" : nextOf(app(), l.S))),
  text("acts", " ", 56, () => "")
];

const table = () =>
  (page.T ??= tableModel<Line>({
    id: "searches",
    title: "Searches",
    file: "searches",
    noun: ["search", "searches"],
    name: { l: "Search", g: "Search", w: 280, say: "searches:col-name", v: l => nameOf(l.S) },
    cols: columns,
    rows: () => rows(app()),
    key: l => l.S.at ?? l.i,
    views: [{ id: "all", name: "All", say: "searches:view-all", st: { f: [], sort: [], group: null, hide: [] } }],
    menu: list => (list.length === 1 ? acts(list[0]).map(a => ({ label: a.label, icon: a.icon, on: a.run })) : []),
    open: id => {
      const l = rows(app()).find(x => (x.S.at ?? x.i) === id);
      if (l) openSearch(l);
    },
    say: words => app().toast(words),
    redraw: () => app().redraw()
  }));

const Searches: ScreenView = ({ K }) => {
  page.K = K;
  const T = useMemo(table, []),
    [slot, setSlot] = useState<HTMLDivElement | null>(null),
    [by, setBy] = useState<{ el: HTMLElement; line: Line } | null>(null),
    M = model(K),
    all = rows(K),
    gone = M.L.filter(S => S.archived).length,
    plan = R.sched == null ? null : M.L[R.sched];
  return (
    <div className="ms-screen sx-every">
      <Head
        className="lb-head"
        title={
          <>
            Searches <small data-say="searches:total">{all.length}</small>
          </>
        }
        back={{ label: "Needs", view: "o01-needs" }}
      >
        <div className="lb-slot" ref={setSlot} />
        {gone ? (
          <Button
            kind="quiet"
            icon="archive-restore"
            label={`Restore ${gone} archived`}
            data-sr-unarch=""
            data-say="searches:restore"
            onClick={() => restoreAll(K)}
          />
        ) : null}
        {data(K).open ? (
          <Button kind="dark" icon="plus" label="New search" data-go="o01-search" data-say="searches:new" />
        ) : null}
      </Head>
      <div className="ms-page">
        <BigTable
          K={K}
          T={T}
          bar={slot}
          pilled={["need", "state"]}
          pills={
            <>
              <FilterPill T={T} col="need" all="All needs" />
              <FilterPill T={T} col="state" all="All states" />
            </>
          }
          draw={{
            name: l => (
              <span className="sx-ev-name" data-sr-open={l.i}>
                <Icon name={l.S.ic} size={15} />
                <Hit label={nameOf(l.S)} className="ms-open" onClick={() => openSearch(l)} />
              </span>
            ),
            cell: (c, l) =>
              c.id === "acts" ? (
                <Button
                  kind="icon"
                  icon="ellipsis"
                  label={`Actions on ${nameOf(l.S)}`}
                  aria-haspopup="menu"
                  data-sr-acts={l.i}
                  onClick={e => setBy({ el: e.currentTarget, line: l })}
                />
              ) : undefined
          }}
          bulk={
            <Button
              kind="white"
              small
              icon="pause"
              label="Pause"
              data-say="searches:pause"
              onClick={() => {
                for (const l of rows(K))
                  if (T.state.tick.has(l.S.at ?? l.i) && !l.S.paused && l.S.f.rep !== "once") pause(K, l.S);
                T.untick();
              }}
            />
          }
          card={l => (
            <article className="sx-ev-card">
              <span className="sx-ev-name" data-sr-open={l.i}>
                <Icon name={l.S.ic} size={15} />
                <Hit label={nameOf(l.S)} className="ms-open" onClick={() => openSearch(l)} />
              </span>
              <small>
                {[needName(l), `${l.S.found} found`, l.S.fresh ? `${l.S.fresh} new` : "", stateOf(K, l.S, l.i).label]
                  .filter(Boolean)
                  .join(", ")}
              </small>
              <Button
                kind="icon"
                icon="ellipsis"
                label={`Actions on ${nameOf(l.S)}`}
                aria-haspopup="menu"
                data-sr-acts={l.i}
                onClick={e => setBy({ el: e.currentTarget, line: l })}
              />
            </article>
          )}
        />
      </div>
      {by ? (
        <Menu by={by.el} label={`Actions on ${nameOf(by.line.S)}`} items={acts(by.line)} onClose={() => setBy(null)} />
      ) : null}
      {plan ? <ScheduleWindow K={K} S={plan} /> : null}
    </div>
  );
};
export default Searches;

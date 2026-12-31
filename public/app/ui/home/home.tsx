/* Home: the figures, the funnel, the needs, the weeks and what waits for the reader, on a board a person arranges. Edit
   changes the same page in place. screen-home.ts holds the reads and the choices; facts.ts feeds the charts. */
import "./home.css";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ScreenView } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Head } from "../../_kit/react/page.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { openNeed } from "../needs-list.ts";
import { addressOf } from "../person/address.ts";
import * as home from "../screen-home.ts";
import { followCopy, openHome, setup } from "../setup-card.ts";
import { AppStore } from "../store.ts";
import { Board, type Drag } from "./board.tsx";
import type { Part } from "./chart.tsx";
import { Composer } from "./composer.tsx";
import type { Ctx } from "./ctx.ts";
import { Explain } from "./explain.tsx";
import { narrow, readFacts, stages } from "./facts.ts";
import { close, copy, FIRST, spot, type Tile } from "./grid.ts";
import { leave } from "./hover.ts";
import { type Item, Library } from "./library.tsx";
import { type Page, rowsOf, run } from "./query.ts";
import { AboutCopy, First, Steps } from "./setup.tsx";
import { Shelf } from "./shelf.tsx";
import { SignedOut, signedOut } from "./signed-out.tsx";
import { teamHeight } from "./team-table.tsx";
import { TileBody, tileName } from "./tile.tsx";

const uid = () => `t${Math.random().toString(36).slice(2, 8)}`;
type Edit = { hist: Tile[][]; ix: number } | null;
type Composing = { tile?: Tile } | null;
const layoutOf = () => home.view().layout ?? FIRST;

const Home: ScreenView = ({ K, state }) => {
  const X = home.data(K);
  const [client, setClientState] = useState(() => home.view().client || (home.view().layout ? "" : home.savedClient())),
    [need, setNeed] = useState(""),
    [stage, setStage] = useState(-1),
    [tab, setTab] = useState<"replies" | "tasks">("replies"),
    [edit, setEdit] = useState<Edit>(null),
    [composing, setComposing] = useState<Composing>(null),
    [menu, setMenu] = useState<{
      by: HTMLElement;
      k: "who" | "client" | "new" | "part" | "opts" | "filter";
      part?: Part;
      tile?: Tile;
    } | null>(null),
    [drag, setDrag] = useState<Drag>(null),
    [connections, setConnections] = useState(false),
    [phone, setPhone] = useState(() => innerWidth <= 760),
    /* on a phone the list of figures covers the page, so it is asked for */
    [shelf, setShelf] = useState(false),
    [, setTick] = useState(0),
    unit = useRef({ u: 100, p: 31.5 });
  const redraw = useCallback(() => setTick(n => n + 1), []);
  /* the number of acts on the page so far, and the one a message still offers to undo */
  const acts = useRef(0),
    offered = useRef(false);
  const acted = () => {
    acts.current++;
    if (offered.current) document.querySelector("#toast")?.classList.remove("on");
    offered.current = false;
  };
  const undoable = (said: string, back: () => void) => {
    const mine = acts.current;
    offered.current = true;
    K.toast(said, () => {
      if (acts.current === mine) back();
    });
  };
  const newBy = useRef<HTMLSpanElement>(null);
  const [newOpen, setNewOpen] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (state === "create") setNewOpen(newBy.current?.querySelector("button") ?? null);
    else setNewOpen(null);
  }, [state]);
  useEffect(() => () => leave(), []);
  useEffect(() => {
    const size = () => setPhone(innerWidth <= 760);
    addEventListener("resize", size);
    return () => removeEventListener("resize", size);
  }, []);
  /* what the set-up parts and the CRM's copy say is followed here, whether their window is open or not */
  useEffect(() => openHome(K, () => home.recount(K)), [K]);
  useEffect(followCopy);
  useLayoutEffect(() => {
    const cv = document.querySelector<HTMLElement>(".o01hm .cv");
    if (cv)
      unit.current = {
        u: (cv.clientWidth + 10) / 12,
        p: Math.max(31.5, (innerHeight - cv.getBoundingClientRect().top - 6) / 20)
      };
  });

  const view = home.view(),
    who = view.who ?? (view.mine ? "mine" : "");

  /* ---- Edit: every change is one step ---- */
  const layout = edit ? edit.hist[edit.ix] : layoutOf();
  const save = (next: Tile[]) => {
    home.view().layout = next;
    AppStore.save("ui.home");
    redraw();
  };
  const act = (next: Tile[]) => {
    acted();
    if (edit) setEdit({ hist: [...edit.hist.slice(0, edit.ix + 1), next], ix: edit.ix + 1 });
    else save(next);
  };
  const step = (d: number) =>
    edit && setEdit({ ...edit, ix: Math.max(0, Math.min(edit.hist.length - 1, edit.ix + d)) });
  const leaveEdit = (keep: boolean) => {
    acted();
    if (keep && edit) {
      save(edit.hist[edit.ix]);
      K.toast("Home saved");
    }
    setEdit(null);
    setShelf(false);
  };
  const kill = (t: Tile) => {
    const before = layout,
      was = edit;
    act(close(layout, t));
    undoable(`${tileName(t)} removed`, () =>
      was
        ? setEdit({ hist: [...was.hist.slice(0, was.ix + 1), close(before, t), before], ix: was.ix + 2 })
        : save(before)
    );
  };
  const duplicate = (t: Tile) => {
    const n = copy(t);
    n.id = uid();
    Object.assign(n, spot(layout, t.w, t.h));
    act([...copy(layout), n]);
  };
  /* the team's table stands as high as its lines need at this window's size */
  const fit = (i: Item): Item =>
    i.members ? { ...i, h: Math.ceil((teamHeight(i.members) + 10) / unit.current.p) } : i;
  const add = (picked: Item, list?: Tile[]) => {
    const i = fit(picked);
    if (list) return act(list.map(t => (t.id === "new9" ? { ...t, id: uid() } : t)));
    const tile: Tile = {
      id: uid(),
      t: i.t,
      w: i.w,
      h: i.h,
      ...spot(layout, i.w, i.h),
      ...(i.s ? { s: copy(i.s) } : {})
    };
    act([...copy(layout), tile]);
  };
  const dragTile = (picked: Item, x: number, y: number) => {
    const i = fit(picked);
    setDrag({ tile: { id: "new9", t: i.t, x: 0, y: 0, w: i.w, h: i.h, ...(i.s ? { s: i.s } : {}) }, x, y });
  };
  const dragItem = useRef<Item | null>(null);

  useEffect(() => {
    if (!edit) return;
    const keys = (e: KeyboardEvent) => {
      if (composing || e.target instanceof HTMLInputElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        step(e.shiftKey ? 1 : -1);
      }
      /* Escape leaves Edit as Cancel does; what was changed can be had back */
      if (e.key === "Escape" && !document.querySelector("[popover]:popover-open, .o01hm-drag")) {
        e.stopImmediatePropagation();
        const was = edit;
        leaveEdit(false);
        if (was.ix) undoable("Changes left out", () => setEdit(was));
      }
    };
    addEventListener("keydown", keys, true);
    return () => removeEventListener("keydown", keys, true);
  });
  useEffect(() => {
    if (!need && stage < 0) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".o01hm-all.vl9, [popover]:popover-open")) return;
      setNeed("");
      setStage(-1);
    };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  });

  if (X.real && !X.count(X.needs)) return <First K={K} />;

  const all = readFacts(K),
    F = narrow(all, who),
    chosen = F.clients.includes(client) ? client : "",
    openNeeds = F.needs.filter(n => !chosen || n.client === chosen),
    nd = openNeeds.some(n => n.key === need) ? need : "",
    page: Page = { client: chosen, need: nd };
  const setClient = (c: string) => {
    setClientState(c);
    setNeed("");
    home.choose(K, { client: c });
  };
  const chooseWho = (w: string) => {
    setNeed("");
    home.choose(K, { who: w, mine: w === "mine" });
  };

  /* what stands behind a mark */
  const press = (tile: Tile, part: Part) => {
    const sp = tile.s;
    if (!sp) return;
    if (part.d === "client" && F.clients.includes(part.v)) return setClient(chosen === part.v ? "" : part.v);
    if (part.d === "need") {
      const key = F.needs.find(n => n.need === part.v)?.key ?? "";
      return setNeed(nd === key ? "" : key);
    }
    if (part.d === "stage") {
      const i = stages().indexOf(part.v);
      return setStage(stage === i ? -1 : i);
    }
    if (part.d === "person" && part.v) {
      const p = K.P.find(x => (x.short || x.name) === part.v);
      if (p) K.go("o01-person", addressOf(p));
      return;
    }
    setMenu({ by: part.at, k: "part", part, tile });
  };

  const ctx: Ctx = {
    K,
    X,
    F,
    page,
    stage,
    setStage,
    setClient,
    setNeed,
    tab,
    setTab,
    change: t => act(layout.map(x => (x.id === t.id ? t : x))),
    press,
    redraw
  };

  /* the needs or the parts behind a part of a chart */
  const behind = () => {
    if (!menu?.part || !menu.tile?.s) return [];
    const { d, v } = menu.part,
      sp = menu.tile.s,
      r = run(F, sp, page),
      rows = rowsOf(F, sp, page).filter(x => (!d || !v || String(x[d]) === v) && x.v !== 0),
      needs = [...new Set(rows.map(x => String(x.need)).filter(n => F.needs.some(f => f.need === n)))];
    if (d === "week" || !needs.length)
      return r.xs
        .map((x, i) => ({ label: x.v || r.m.n, icon: r.m.i, end: String(r.W[i]), run: () => {} }))
        .filter(x => !v || x.label === v);
    return needs.map(n => {
      const f = F.needs.find(x => x.need === n);
      return {
        label: n,
        icon: "briefcase",
        end: String(rows.filter(x => x.need === n).reduce((a, x) => a + x.v, 0)),
        run: () => f && openNeed(K, X, f.n)
      };
    });
  };
  const parts = setup({ empty: false }),
    stopped = signedOut(K).length,
    missing = (parts?.rows.filter(r => !r.done && r.kind !== "need").length ?? 0) + stopped,
    broken = parts?.rows.find(r => r.broken);
  const pageSays = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className={`ms-screen o01hm o01hm-all ${edit ? "editing" : ""}`} data-hm-edit={edit ? "" : undefined}>
      {edit ? (
        <Head title="Home">
          <Button
            label="Charts"
            icon="plus"
            className="o01hm-charts"
            aria-expanded={shelf}
            data-hm-charts=""
            onClick={() => setShelf(!shelf)}
          />
          <span className="un9">
            <Button
              kind="icon"
              icon="undo-2"
              label="Undo"
              data-x="undo"
              isDisabled={!edit.ix}
              onClick={() => step(-1)}
            />
            <Button
              kind="icon"
              icon="redo-2"
              label="Redo"
              data-x="undo"
              isDisabled={edit.ix >= edit.hist.length - 1}
              onClick={() => step(1)}
            />
          </span>
          <Button
            label="Reset"
            data-x="reset"
            data-hm-reset=""
            onClick={() => {
              act(copy(FIRST));
              const was = edit;
              undoable("First Home is back", () => setEdit(was));
            }}
          />
          <Button label="Cancel" data-hm-cancel="" onClick={() => leaveEdit(false)} />
          <Button kind="dark" label="Save" data-hm-save="" onClick={() => leaveEdit(true)} />
        </Head>
      ) : (
        <Head title="Home" said={pageSays}>
          {parts || stopped ? (
            <Button
              label="Connections"
              icon="triangle-alert"
              className="o01hm-warn"
              endContent={missing ? <b className="o01hm-n">{missing}</b> : null}
              aria-label={missing ? `Missing connections: ${missing}` : "Connections"}
              data-tip={broken?.name}
              data-hm-connections=""
              aria-haspopup="dialog"
              onClick={() => setConnections(true)}
            />
          ) : null}
          {phone ? (
            <Button
              kind="icon"
              icon="filter"
              label="Filter"
              data-hm-filter=""
              aria-haspopup="menu"
              onClick={e => setMenu({ by: e.currentTarget, k: "filter" })}
            />
          ) : (
            <>
              <Button
                kind="white"
                endContent={<Icon name="chevron-down" size={13} />}
                label={who === "" ? "All needs" : who === "mine" ? "My needs" : who}
                data-x="who"
                data-hm-who=""
                aria-haspopup="menu"
                onClick={e => setMenu({ by: e.currentTarget, k: "who" })}
              />
              <Button
                kind="white"
                endContent={<Icon name="chevron-down" size={13} />}
                label={chosen || "All clients"}
                data-x="client"
                data-s-client=""
                aria-haspopup="menu"
                onClick={e => setMenu({ by: e.currentTarget, k: "client" })}
              />
            </>
          )}
          <Button
            label="Edit"
            icon="pencil"
            data-x="edit"
            data-hm-editbtn=""
            className="o01hm-edit"
            onClick={() => {
              setNeed("");
              setStage(-1);
              setEdit({ hist: [copy(layoutOf())], ix: 0 });
            }}
          />
          <span ref={newBy}>
            <Button
              kind="dark"
              label="Create"
              icon="plus"
              data-x="new"
              data-s-new=""
              aria-haspopup="menu"
              onClick={e => setNewOpen(e.currentTarget)}
            />
          </span>
        </Head>
      )}
      <div className="o01hm-note">
        <AboutCopy K={K} />
      </div>
      <div className="o01hm-work">
        <Shelf open={!!edit && (innerWidth > 760 || shelf)}>
          <Library
            F={F}
            page={page}
            layout={layout}
            onAdd={i => {
              add(i);
              setShelf(false);
            }}
            onNew={() => setComposing({})}
            onDrag={(i, x, y) => {
              dragItem.current = i;
              dragTile(i, x, y);
            }}
          />
        </Shelf>
        <Board
          layout={layout}
          edit={!!edit}
          onLayout={act}
          onOpen={t => {
            if (t.t === "chart") return setComposing({ tile: t });
            /* under the button that was pressed: the pen of the tile, or its tool while the page is edited */
            const by = document.querySelector<HTMLElement>(
              `[data-hm-tile="${t.id}"] :is([data-hm-pen],[data-hm-tool="edit"])`
            );
            if (by) setMenu({ by, k: "opts", tile: t });
          }}
          onCopy={duplicate}
          onKill={kill}
          drag={drag}
          onDropped={list => {
            setDrag(null);
            if (list && dragItem.current) add(dragItem.current, list);
          }}
          body={t => <TileBody c={ctx} tile={t} />}
        />
      </div>
      {connections && (parts || stopped) ? (
        <Window
          title="Connections"
          width={parts ? 760 : 520}
          className="o01hm-setupwin"
          onClose={() => setConnections(false)}
          footer={<Button label="Close" onClick={() => setConnections(false)} />}
        >
          {stopped ? <SignedOut K={K} close={() => setConnections(false)} /> : null}
          {parts ? (
            <div className="o01hm">
              <Steps K={K} followed />
            </div>
          ) : null}
        </Window>
      ) : null}
      {newOpen ? (
        <Menu
          by={newOpen}
          label="Create"
          onClose={() => {
            setNewOpen(null);
            if (state === "create") K.setState("loaded");
          }}
          items={[
            {
              label: "Need",
              icon: "briefcase",
              end: "n",
              hooks: { "data-go": "o01-newneed" },
              run: () => K.go("o01-newneed")
            },
            {
              label: "Sequence",
              icon: "workflow",
              end: "s",
              hooks: { "data-go": "o01-sequences" },
              run: () => K.go("o01-sequences")
            }
          ]}
        />
      ) : null}
      {menu?.k === "filter" ? (
        <Menu
          by={menu.by}
          label="Filter"
          onClose={() => setMenu(null)}
          items={[
            { label: "All needs", icon: who === "" ? "check" : "users-round", run: () => chooseWho("") },
            { label: "My needs", icon: who === "mine" ? "check" : "user-round", run: () => chooseWho("mine") },
            { label: "All clients", icon: chosen ? "building-2" : "check", apart: true, run: () => setClient("") },
            ...F.clients.map(cl => ({
              label: cl,
              icon: chosen === cl ? "check" : "building-2",
              run: () => setClient(cl)
            }))
          ]}
        />
      ) : null}
      {menu?.k === "who" ? (
        <Menu
          by={menu.by}
          label="Whose needs"
          onClose={() => setMenu(null)}
          items={[
            { label: "All needs", icon: who === "" ? "check" : "users-round", run: () => chooseWho("") },
            {
              label: "My needs",
              icon: who === "mine" ? "check" : "user-round",
              hooks: { "data-s-mine": "" },
              run: () => chooseWho("mine")
            },
            ...all.members.map(m => ({ label: m, icon: who === m ? "check" : "user-round", run: () => chooseWho(m) }))
          ]}
        />
      ) : null}
      {menu?.k === "client" ? (
        <Menu
          by={menu.by}
          label="Client"
          onClose={() => setMenu(null)}
          items={[
            { label: "All clients", icon: chosen ? "building-2" : "check", run: () => setClient("") },
            ...F.clients.map(c => ({ label: c, icon: chosen === c ? "check" : "building-2", run: () => setClient(c) }))
          ]}
        />
      ) : null}
      {menu?.k === "part" ? (
        <Menu
          by={menu.by}
          label={menu.part?.v || "Behind this figure"}
          items={behind()}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {menu?.k === "opts" && menu.tile ? (
        <ListOptions
          tile={menu.tile}
          by={menu.by}
          onClose={() => setMenu(null)}
          onChange={t => act(layout.map(x => (x.id === t.id ? t : x)))}
        />
      ) : null}
      {composing ? (
        <Composer
          F={F}
          page={page}
          tile={composing.tile}
          unit={unit.current}
          onClose={() => setComposing(null)}
          onSave={(s, w, h) => {
            const before = layout;
            const t = composing.tile;
            if (t) act(layout.map(x => (x.id === t.id ? { ...x, s, w, h, x: Math.min(x.x, 12 - w) } : x)));
            else act([...copy(layout), { id: uid(), t: "chart", s, w, h, ...spot(layout, w, h) }]);
            setComposing(null);
            if (!edit) undoable("Chart saved", () => save(before));
          }}
        />
      ) : null}
      <Explain F={F} page={page} off={!!composing} />
    </div>
  );
};

function ListOptions(props: { tile: Tile; by: HTMLElement; onClose(): void; onChange(t: Tile): void }) {
  const { tile, by } = props,
    o = tile.o ?? {},
    set = (patch: Tile["o"]) => props.onChange({ ...tile, o: { ...o, ...patch } });
  const items =
    tile.t === "needs"
      ? [
          ...(
            [
              ["", "Order by closing date"],
              ["rev", "Order by to review"],
              ["name", "Order by name"]
            ] as const
          ).map(([v, label]) => ({
            label,
            icon: (o.ord ?? "") === v ? "check" : "arrow-up-down",
            run: () => set({ ord: v })
          })),
          ...(
            [
              ["dt", "Closing date"],
              ["mf", "Way of the need"],
              ["cr", "CRM requests"]
            ] as const
          ).map(([k, label]) => ({
            label: `${o[k] === 0 ? "Show" : "Hide"} ${label}`,
            icon: o[k] === 0 ? "eye" : "eye-off",
            run: () => set({ [k]: o[k] === 0 ? 1 : 0 })
          }))
        ]
      : (
          [
            ["", "Oldest reply first"],
            ["score", "Best score first"]
          ] as const
        ).map(([v, label]) => ({
          label,
          icon: (o.ord ?? "") === v ? "check" : "arrow-up-down",
          run: () => set({ ord: v })
        }));
  return <Menu by={by} label={tileName(tile)} items={items} onClose={props.onClose} />;
}
export default Home;

/* The full page of a person: the side panel grown into a record. At the left who they are, their needs and their fields; at the right
   the tabs. The need chosen at the left is the one the match and the decision are about. */
import "../say/index.ts";
import "./view.css";
import "./move.css";
import "./page.css";
import { useState, useSyncExternalStore } from "react";
import type { App, Person, ScreenView } from "../../../../src/screen-types.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Blank } from "../../_kit/react/page.tsx";
import { openAdd } from "../people/actions.ts";
import { data, isReal, Q } from "../people/members.ts";
import { AddToNeed } from "../people/windows.tsx";
import { APPBRAND } from "../words.ts";
import { PAGE } from "./hook.ts";
import { AT, pageKey } from "./keys.ts";
import { answers, listen } from "./live.ts";
import { shrink } from "./move.ts";
import { tabsOf } from "./panel.tsx";
import { enter, personOf, S } from "./state.ts";
import { changeStep } from "./view/act.ts";
import { Activity, itemsOf } from "./view/activity.tsx";
import { Cards } from "./view/cards.tsx";
import { PageCareer } from "./view/career.tsx";
import { Decide } from "./view/decide.tsx";
import { Actions, Marks, Who } from "./view/head.tsx";
import { PageMatch } from "./view/match.tsx";
import { ask, type NeedRow, type View, viewOf } from "./view/model.ts";
import { More } from "./view/more.tsx";
import { NeedLine } from "./view/need-row.tsx";
import { Picture, StepPick } from "./view/parts.tsx";
import { Skipped } from "./view/skipped.tsx";

import { filesOf } from "./files.ts";
import { Files } from "./view/files.tsx";
import { Notes } from "./view/notes.tsx";
import { Contacts, type Part, type TabId } from "./view/tabs.tsx";

import { inNeed, standing, walk } from "./walk.ts";

/** the way to the one before and after, in the list the page came from */
function Step({ K, p }: { K: App; p: Person }) {
  const { ids, at } = standing(K, p);
  return at < 0 ? null : (
    <span className="pg-nx">
      <small>
        {at + 1} of {ids.length}
      </small>
      <Button
        kind="icon"
        small
        icon="chevron-up"
        label="Previous person"
        data-tip="Previous person  K"
        data-pf-nav="-1"
        isDisabled={!at}
        onClick={() => walk(K, p, -1)}
      />
      <Button
        kind="icon"
        small
        icon="chevron-down"
        label="Next person"
        data-tip="Next person  J"
        data-pf-nav="1"
        isDisabled={at >= ids.length - 1}
        onClick={() => walk(K, p, 1)}
      />
    </span>
  );
}

function Needs({ K, p, v, pick }: { K: App; p: Person; v: View; pick: (n: number) => void }) {
  return (
    <section className="pg-needs">
      <h3>
        <span data-say="person:sec-needs">Needs</span>
        <Button kind="icon" small icon="plus" label="Add to a need" data-pn-add="" onClick={() => openAdd(K, [p])} />
      </h3>
      {v.needs.map((n: NeedRow) => {
        const on = n.n === v.cur?.n;
        return (
          <div key={n.n} className={`pg-nd ${on ? "on" : ""}`} data-pn-need={n.n}>
            <NeedLine K={K} n={n} on={on} pick={() => pick(n.n)} />
            {on ? (
              <footer>
                <Skipped K={K} p={p} n={n.n} />
                <StepPick v={n.step} off={n.closed} onPick={s => changeStep(K, p, n, s)} />
              </footer>
            ) : null}
          </div>
        );
      })}
      {v.needs.length ? null : <p className="pr-empty">Not in a need yet</p>}
    </section>
  );
}

PAGE.key = (K, k, e) => pageKey(K, personOf(K), k, e);

const Nobody = ({ K }: { K: App }) => {
  const none = isReal(K) && !K.P.length;
  return (
    <Blank
      data-pf-empty=""
      title={none ? `No person in ${APPBRAND.name} yet` : "Person not found"}
      said={
        none
          ? "People come from a search or from the CRM."
          : "No person sits at this place in People. The link may be old."
      }
      does={<Button label={none ? "Go to People" : "Back to People"} icon="users" data-go="o01-people" />}
    />
  );
};

const PersonPage: ScreenView = ({ K, state }) => {
  const p = personOf(K),
    [, draw] = useState(0),
    [picked, setPicked] = useState<number | null>(null);
  useSyncExternalStore(listen, answers);
  if (!p) return <Nobody K={K} />;
  enter(K, state, p);
  ask(K, p);
  AT.need = picked;
  const v = viewOf(K, p, picked ?? data(K).open?.i ?? null),
    to = (t: TabId) => {
      S.tab = t;
      draw(n => n + 1);
    },
    part: Part = { K, p, v, to },
    tabs: [TabId, string, string][] = [
      ...tabsOf(v, itemsOf(K, p, v).length),
      ["files", "Files", String((p.bo?.id && filesOf(String(p.bo.id))?.files.length) || "")]
    ],
    row = v.cur,
    tab = S.tab;
  return (
    <div className="ms-screen pg">
      <header className="pg-h ms-head">
        <Button
          kind="quiet"
          icon="arrow-left"
          label={inNeed() ? data(K).open.need : "People"}
          onClick={() => void shrink(K, p)}
        />
        <Step K={K} p={p} />
        <More K={K} p={p} v={v} />
        {row && !row.closed ? (
          <span className="pg-d">
            <small>{row.name}</small>
            <Decide K={K} p={p} row={row} />
          </span>
        ) : null}
      </header>
      <div className="pg-g">
        <div className="pg-l">
          <div className="pr-cover" />
          <div className="pr-id">
            <Picture K={K} p={p} size={76} />
          </div>
          <Who K={K} p={p} v={v} />
          <Actions K={K} p={p} v={v} to={to} />
          <Needs K={K} p={p} v={v} pick={setPicked} />
          <div className="pg-fs">
            <Contacts K={K} p={p} v={v} />
            <Marks K={K} p={p} />
          </div>
        </div>
        <div className="pg-r">
          <div className="pr-tabs pg-tabs" role="tablist" aria-label="Parts of the person">
            {tabs.map(([id, label, n]) => (
              <Hit
                key={id}
                role="tab"
                label={label}
                aria-selected={tab === id}
                data-pn-tab={id}
                data-say={`person:tab-${id}`}
                onClick={() => to(id)}
              >
                {label}
                {n ? <small>{n}</small> : null}
              </Hit>
            ))}
          </div>
          <div className={`pg-b pg-${tab}`} role="tabpanel" data-pn-main="" key={`${tab}${v.id}`}>
            {tab === "match" ? (
              <PageMatch {...part} />
            ) : tab === "career" ? (
              <PageCareer {...part} />
            ) : tab === "activity" ? (
              <Activity {...part} />
            ) : tab === "notes" ? (
              <Notes {...part} />
            ) : tab === "files" ? (
              <Files p={p} name={v.name} />
            ) : (
              <Cards {...part} />
            )}
          </div>
        </div>
      </div>
      {Q.sheet === "add" ? <AddToNeed K={K} /> : null}
    </div>
  );
};

export default PersonPage;

/* The page of one client: the client and its facts at the left, its parts at the right. page.ts holds the state. */

import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useEffect, useState } from "react";
import type { App, ScreenView } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { Blank } from "../../_kit/react/page.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { Tabs } from "../../_kit/react/tabs.tsx";
import { order } from "../clients/list.ts";
import { ownClient } from "../clients/own.ts";
import { OwnClientPage } from "../clients/own.tsx";
import { notReady } from "../not-connected.ts";
import { personOf } from "../people/actions.ts";
import { beside } from "../people/state.ts";
import { PersonPanel } from "../person/panel.tsx";
import { sampleTag } from "../sample-tag.ts";
import { O01NEED } from "../screen-need.ts";
import { Activity } from "./activity.tsx";
import { submittedHere } from "./answers.ts";
import { Candidates } from "./candidates.tsx";
import { Contacts } from "./contacts.tsx";
import { Conversations } from "./conversations.tsx";
import { Files } from "./files-tab.tsx";
import { needLines } from "./needs.ts";
import { Needs } from "./needs-tab.tsx";
import { countNotes, Notes } from "./notes.tsx";
import { teamsOf } from "./orgs.ts";
import { Overview } from "./overview.tsx";
import {
  arrive,
  enter,
  LIST,
  nameSaid,
  newNeed,
  openPerson,
  pickTab,
  Q,
  reload,
  TABS,
  type TabId,
  tabNow,
  walk
} from "./page.ts";
import { LineState, Mark } from "./parts.tsx";
import { Rail } from "./rail.tsx";
import { data, docOf, needsOf, talksOf, visitOf } from "./record.ts";
import { NewTeam, Teams } from "./teams.tsx";
import { timeline } from "./timeline.ts";
import type { ClientMissing, Visit } from "./types.ts";
import "../say/index.ts";
import "./client.css";

const VIEWS: { [tab in Exclude<TabId, "teams">]: (of: { v: Visit }) => React.ReactNode } = {
  overview: Overview,
  activity: Activity,
  conversations: Conversations,
  candidates: Candidates,
  needs: Needs,
  contacts: Contacts,
  notes: Notes,
  files: Files
};
const ORDER: TabId[] = [
  "overview",
  "needs",
  "teams",
  "contacts",
  "activity",
  "conversations",
  "candidates",
  "notes",
  "files"
];
const countsOf = (v: Visit): { [tab in TabId]: number | null } => ({
  overview: null,
  activity: timeline(v, Q.more).length,
  conversations: talksOf(v).length,
  candidates: v.rec.proposals.total + submittedHere(v).length,
  needs: needLines(v).filter(l => l.open).length,
  teams: teamsOf(v).length,
  contacts: v.rec.contacts.filter(c => !c.removedAt).length,
  notes: countNotes(v.rec),
  files: docOf(v.rec.client.id).files.length
});

/** a person of Candidates over the page: the panel every page opens, once their record is read */
function Person({ K, id }: { K: App; id: string }) {
  const { record } = beside,
    person = K.P.find(x => String(x.id) === id) ?? personOf(K, id, beside.id === id ? record?.person : undefined),
    at = Q.ids.indexOf(id);
  if (!person) return null;
  return (
    <PersonPanel K={K} person={person} onClose={() => openPerson(null)} nav={{ at, of: Q.ids.length, by: walk }} />
  );
}
const Wait = ({ lines }: { lines: number }) => (
  <div className="cl-wait" role="status" aria-label="Reading the client">
    {Array.from({ length: lines }, (_, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: lines without content, always in this order
      <Skeleton key={i} index={i} height={i ? 40 : 64} />
    ))}
  </div>
);

/** what the copy says of a record it does not hold, or of no copy at all; any other reason is a read that failed */
const unread = (a: ClientMissing) => !a.empty && !!a.reason && !/does not hold/.test(a.reason);

/** no record of the client: two clients of the name to pick from, or the whole page says why there is none */
function Gone({ K, a }: { K: App; a: ClientMissing }) {
  const X = data(K),
    here = needsOf(X, nameSaid()),
    go = (id: string) => K.go("o01-client", `client=${encodeURIComponent(id)}`),
    noCrm = notReady("crm"),
    failed = unread(a),
    empty = !noCrm && a.empty;
  if (a.matches?.length)
    return (
      <section data-cl2-state="pick">
        <List header={`${a.matches.length} clients carry the name ${nameSaid()}`} hasDividers>
          {a.matches.map(m => (
            <ListItem
              key={m.id}
              data-cl2-id={m.id}
              startContent={<Mark K={K} name={m.name} id={m.id} size="sm" />}
              label={m.name}
              description={m.town || "No town stated"}
              endContent={<Icon name="chevron-right" />}
              onClick={() => go(m.id)}
            />
          ))}
        </List>
      </section>
    );
  return (
    <Blank
      data-cl2-state={empty ? "empty" : "missing"}
      title={empty ? "The CRM copy is empty" : failed ? "This client could not be read" : "This client was not found"}
      said={
        a.unnamed
          ? "Pick a client from the Clients list."
          : empty
            ? "Clients come with the first copy of the CRM."
            : failed
              ? a.reason
              : noCrm
                ? `No need here is for a client named ${nameSaid()}.`
                : `There is no client named ${nameSaid()} in the CRM.`
      }
      does={
        <>
          {failed ? <Button label="Try again" onClick={reload} /> : null}
          <Button label="Back to Clients" icon="building-2" data-cl2-toclients="" onClick={() => K.go("o01-clients")} />
        </>
      }
    >
      {here.length ? (
        <Card>
          <List header="Its needs here" hasDividers>
            {here.map(n => {
              const i = X.needs.indexOf(n);
              return (
                <ListItem
                  key={i}
                  label={n.need}
                  description={n.clientTeam || undefined}
                  endContent={<LineState l={{ key: "", title: n.need, team: "", said: "", open: true, need: n }} />}
                  onClick={() => O01NEED.open(i)}
                />
              );
            })}
          </List>
        </Card>
      ) : null}
    </Blank>
  );
}

/** the way back, the place among the clients and what can be done */
function Top({ K, v }: { K: App; v: Visit }) {
  const [more, setMore] = useState<HTMLElement | null>(null),
    ids = order(),
    at = ids.indexOf(v.rec.client.id),
    go = (by: number) => K.go("o01-client", `client=${encodeURIComponent(ids[at + by])}`);
  return (
    <header className="ms-head cl-top">
      <Button kind="quiet" small icon="arrow-left" label="Clients" data-go="o01-clients" />
      <h1>{v.name}</h1>
      {sampleTag() ? <Html html={sampleTag()} /> : null}
      {at >= 0 ? (
        <span className="cl-nx">
          <small>
            {at + 1} of {ids.length}
          </small>
          <Button
            kind="icon"
            small
            icon="chevron-up"
            label="Client before"
            isDisabled={at < 1}
            onClick={() => go(-1)}
          />
          <Button
            kind="icon"
            small
            icon="chevron-down"
            label="Next client"
            isDisabled={at >= ids.length - 1}
            onClick={() => go(1)}
          />
        </span>
      ) : null}
      <span className="cl-sp" />
      <Button kind="icon" icon="ellipsis" label="More" aria-haspopup="menu" onClick={e => setMore(e.currentTarget)} />
      {more ? (
        <Menu
          by={more}
          label="More"
          onClose={() => setMore(null)}
          items={[
            { label: "Find people", icon: "user-plus", run: () => K.go("o01-people") },
            { label: "Read again from the CRM", icon: "refresh-cw", run: reload }
          ]}
        />
      ) : null}
      <Button kind="dark" icon="plus" label="New need" data-cl2-newneed="" onClick={() => newNeed(v.name)} />
    </header>
  );
}

function Body({ K, v }: { K: App; v: Visit }) {
  const tab = tabNow(),
    counts = countsOf(v),
    [team, setTeam] = useState(false),
    View = tab === "teams" ? null : VIEWS[tab];
  return (
    <>
      <Top K={K} v={v} />
      <div className="cl-grid">
        <Rail key={Q.key} v={v} team={() => setTeam(true)} />
        <div className="cl-main">
          <Tabs
            label="Parts of the client"
            className="cl-tabs"
            value={tab}
            onChange={pickTab}
            items={ORDER.map(id => ({
              id,
              label: TABS.find(t => t.id === id)?.label ?? id,
              ...(counts[id] == null ? {} : { count: counts[id] ?? 0 }),
              hooks: {
                "data-cl2-tab": id,
                "data-say": `clients:tab-${id}`,
                "data-say-title": TABS.find(t => t.id === id)?.label ?? id,
                ...(counts[id] == null ? {} : { "data-say-line": `${counts[id]} for this client` })
              }
            }))}
          />
          <div className="cl-bd" role="tabpanel" data-cl2-panel={tab} key={`${Q.key}:${tab}`}>
            {View ? <View v={v} /> : <Teams v={v} create={() => setTeam(true)} />}
          </div>
        </div>
      </div>
      {team ? (
        <NewTeam
          v={v}
          done={id => {
            setTeam(false);
            if (id) pickTab("teams");
          }}
        />
      ) : null}
    </>
  );
}

const ClientPage: ScreenView = ({ K }) => {
  enter();
  useState(() => arrive());
  useEffect(() => LIST.follow());
  const v = Q.rec && visitOf(K, Q.rec);
  if (!v && Q.gone && !Q.gone.matches?.length) {
    const own = unread(Q.gone) ? undefined : ownClient(K, nameSaid());
    return own ? <OwnClientPage K={K} c={own} /> : <Gone K={K} a={Q.gone} />;
  }
  return (
    <div className="ms-screen cl-page">
      {!v ? (
        <div className="ms-page">{Q.gone ? <Gone K={K} a={Q.gone} /> : <Wait lines={7} />}</div>
      ) : (
        <Body K={K} v={v} />
      )}
      {Q.person && v ? <Person key={Q.person} K={K} id={Q.person} /> : null}
    </div>
  );
};

export default ClientPage;

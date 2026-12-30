/* The clients of an installation with no CRM, drawn: their table, and the page of one with its needs. own.ts counts what they say. */
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import type { App } from "../../../../src/screen-types.ts";
import { Icon, Press } from "../../_kit/react/kit.tsx";
import { Figure, Figures, Head } from "../../_kit/react/page.tsx";
import { Beside } from "../../_kit/react/side.tsx";
import { Mark } from "../client/parts.tsx";
import { many } from "../people/said.ts";
import { None } from "../table/cells.tsx";
import { saveCsv } from "../table/files.ts";
import { BigTable, type Draw } from "../table/table.tsx";
import { APPBRAND, plural } from "../words.ts";
import { O01NEED } from "../screen-need.ts";
import { OWN, agoOf, openOf, ownTable, stateOf, statesOf, type OwnClient } from "./own.ts";

const people = (x: { people: number }) => plural(x.people, "person", "people");
const lastSaid = (x: { last: string | null }) => (x.last ? `last activity ${agoOf(x).toLowerCase()}` : "");

const Name = ({ K, c }: { K: App; c: OwnClient }) => (
  <span className="ms-twho">
    <Mark K={K} name={c.name} id="" size="sm" />
    <Press label={c.name} className="ms-open" data-tip={c.name} onClick={() => ownTable().spec.open(c.name)} />
  </span>
);
const draw = (K: App): Draw<OwnClient> => ({
  name: c => <Name K={K} c={c} />,
  cell: (col, c) => {
    if (col.id === "open") return <span title={c.needs.map(x => x.n.need).join(", ")}>{statesOf(c)}</span>;
    if (col.id === "people") return <span className={`num ${c.people ? "" : "z"}`}>{many(c.people)}</span>;
    return c.last ? <span>{agoOf(c)}</span> : <None said="Nothing yet" />;
  }
});

/** @param due how many needs close within a week */
export function OwnClients({ K, due, children }: { K: App; due: number; children: ReactNode }) {
  const T = ownTable(),
    { rows } = OWN,
    open = rows.map(c => openOf(c).length).filter(Boolean);
  return (
    <Beside className="cls" side={null}>
      <Head title={<span data-cls-total="">{plural(rows.length, "client")}</span>} said="From your needs">
        {children}
      </Head>
      <div className="ms-page">
        <Figures>
          <Figure name="Open needs" value={many(open.reduce((a, b) => a + b, 0))} quiet={!open.length}>
            <small>{open.length ? `at ${plural(open.length, "client")}` : "None now"}</small>
          </Figure>
          <Figure name="Answers due" value={due} quiet={!due}>
            <small data-tip={`Needs of ${APPBRAND.name} that close in the next 7 days`}>in the next 7 days</small>
          </Figure>
        </Figures>
        <BigTable
          K={K}
          T={T}
          draw={draw(K)}
          bulk={
            <Button
              size="sm"
              variant="secondary"
              label="Export CSV"
              icon={<Icon name="download" />}
              onClick={() => saveCsv(K, T, "ticked")}
            />
          }
          card={c => (
            <div className="ms-tcard">
              <Name K={K} c={c} />
              <span />
              <span className="cls-line wide">
                <span>{statesOf(c)}</span>
                <small>{[people(c), lastSaid(c)].filter(Boolean).join(", ")}</small>
              </span>
            </div>
          )}
        />
      </div>
    </Beside>
  );
}

export const OwnClientPage = ({ K, c }: { K: App; c: OwnClient }) => (
  <Beside className="cl-page" side={null}>
    <Head
      title={
        <span className="cl-title">
          <Mark K={K} name={c.name} id="" size="sm" />
          <span data-cl2-name="">{c.name}</span>
        </span>
      }
      said={[people(c), lastSaid(c)].filter(Boolean).join(", ")}
    />
    <div className="ms-page" data-cl2-state="own">
      <Card>
        <List header={`Its needs: ${statesOf(c)}`} hasDividers>
          {c.needs.map(x => (
            <ListItem
              key={x.i}
              label={x.n.need}
              description={[x.n.clientTeam, people(x), lastSaid(x)].filter(Boolean).join(" · ")}
              endContent={<span>{stateOf(x)}</span>}
              onClick={() => O01NEED.open(x.i)}
            />
          ))}
        </List>
      </Card>
    </div>
  </Beside>
);

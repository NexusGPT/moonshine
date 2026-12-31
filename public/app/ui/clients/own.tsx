/* The page of one client of an installation with no CRM: its needs. own.ts counts what it says. */
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import type { App } from "../../../../src/screen-types.ts";
import { Head } from "../../_kit/react/page.tsx";
import { Beside } from "../../_kit/react/side.tsx";
import { Mark } from "../client/parts.tsx";
import { O01NEED } from "../screen-need.ts";
import { plural } from "../words.ts";
import { agoOf, type OwnClient, stateOf, statesOf } from "./own.ts";

const people = (x: { people: number }) => plural(x.people, "person", "people");
const lastSaid = (x: { last: string | null }) => (x.last ? `last activity ${agoOf(x).toLowerCase()}` : "");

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

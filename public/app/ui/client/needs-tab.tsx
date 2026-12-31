/* The Needs tab: the needs made of this client as cards, the requests of the CRM that are none yet, and what was asked before. */
import { Button } from "../../_kit/react/button.tsx";
import { NewTile } from "../needs/cover.tsx";
import { use } from "../needs/model.ts";
import { NeedCard } from "../needs/needs.tsx";
import { daysTo, month, short } from "./days.ts";
import { type NeedLine, needLines } from "./needs.ts";
import { newNeed, openNeed, startFrom } from "./page.ts";
import { LineState, Nothing, Small } from "./parts.tsx";
import type { Visit } from "./types.ts";

/** the day a past need ended, from the CRM's request or the need of the app */
const ended = (l: NeedLine) => l.request?.closed || l.request?.end || l.need?.closed?.day || "";
/** how long it took from the request to its end, when both days are known */
const took = (l: NeedLine) => {
  const from = daysTo(l.request?.received),
    to = daysTo(ended(l));
  return from == null || to == null || to < from ? "" : `${to - from} days`;
};

function Past({ v, lines }: { v: Visit; lines: NeedLine[] }) {
  return (
    <table className="ms-table cl-table cl-past-t" aria-label="Past needs">
      <thead>
        <tr>
          <th data-say="clients:past-need">Asked before</th>
          <th data-say="clients:past-team">Team</th>
          <th data-say="clients:past-when">When</th>
          <th data-say="clients:past-result">Result</th>
          <th className="r" data-say="clients:past-time">
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map(l => (
          <tr
            key={l.key}
            data-cl-need={l.title}
            data-open={l.need ? "" : undefined}
            onClick={() => openNeed(v, l.need)}
          >
            <td>
              <b>{l.title}</b>
            </td>
            <td>{l.team || "–"}</td>
            <td data-tip={ended(l) ? short(ended(l)) : undefined}>{ended(l) ? month(ended(l).slice(0, 7)) : "–"}</td>
            <td className="cl-state">
              <LineState l={l} />
            </td>
            <td className="r num">{took(l) || "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Needs({ v }: { v: Visit }) {
  const lines = needLines(v),
    open = lines.filter(l => l.open),
    made = open.filter(l => l.need),
    requests = open.filter(l => !l.need && l.request),
    past = lines.filter(l => !l.open);
  use(v.K, v.X);
  return (
    <div className="cl-stack">
      <section data-cl-needs="open">
        {made.length ? (
          <div className="o01nl-grid">
            {made.map(l =>
              l.need ? (
                <div key={l.key} data-cl-need={l.title}>
                  <NeedCard K={v.K} X={v.X} n={l.need} team />
                </div>
              ) : null
            )}
            <NewTile label="New need" onClick={() => newNeed(v.name)} hooks={{ "data-cl2-newneed": "" }} />
          </div>
        ) : (
          <Nothing
            act={<Button small label="New need" icon="plus" data-cl2-newneed="" onClick={() => newNeed(v.name)} />}
          >
            No open need
          </Nothing>
        )}
      </section>
      {requests.length ? (
        <section data-cl-needs="requests">
          <Small title="Requests in the CRM" say="clients:card-crm" said={requests.length} />
          <ul className="cl-list">
            {requests.map(l => (
              <li key={l.key} data-cl-need={l.title}>
                <span className="cl-grow">
                  <b title={l.title}>{l.title}</b>
                  <small>{[l.team, l.said].filter(Boolean).join(", ")}</small>
                </span>
                {l.request ? (
                  <Button
                    small
                    icon="plus"
                    label="Create the need"
                    data-cl2-create={l.request.id}
                    onClick={() => l.request && startFrom(v, l.request)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {past.length ? (
        <section data-cl-needs="past">
          <Past v={v} lines={past} />
        </section>
      ) : null}
    </div>
  );
}

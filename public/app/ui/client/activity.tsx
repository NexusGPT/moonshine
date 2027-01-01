/* The Activity tab: everything that happened with the client, what is to come first, then month by month. */

import { Button } from "@astryxdesign/core/Button";
import { List } from "@astryxdesign/core/List";
import { useState } from "react";
import { O01COPY } from "../copy.ts";
import { month } from "./days.ts";
import { again, Q, useKept } from "./page.ts";
import { Find, Folded, LineItem, Nothing, Which } from "./parts.tsx";
import { openInbox } from "./record.ts";
import { holds, KINDS, type Line, timeline } from "./timeline.ts";
import type { Visit } from "./types.ts";

/** fewer lines than this are read at a glance */
const TOOLS_FROM = 8;

export function Activity({ v }: { v: Visit }) {
  const [kind, setKind] = useKept("lines", "all"),
    [word, setWord] = useKept("lines-word"),
    [reading, setReading] = useState(false),
    all = timeline(v, Q.more),
    rows = all.filter(l => (kind === "all" || l.kind === kind) && holds(l, word)),
    up = rows.filter(l => l.up),
    past = rows.filter(l => !l.up),
    months = [...new Set(past.map(l => l.at.slice(0, 7)))],
    { activity } = v.rec,
    have = new Set([...activity.rows, ...Q.more.actions].map(a => a.id)).size,
    line = (l: Line) => <LineItem key={l.key} l={l} onClick={l.talk && (() => openInbox(v, l.talk?.need))} />,
    older = async () => {
      setReading(true);
      const a: { rows?: typeof activity.rows } | null = await O01COPY.activity(v.rec.client.id, have);
      Q.more.actions.push(...(a?.rows ?? []));
      setReading(false);
      again();
    };
  return (
    <div className="cl-stack">
      {all.length > TOOLS_FROM ? (
        <div className="cl-tools">
          <Which
            label="Which activity"
            value={kind}
            onChange={setKind}
            list={[
              { id: "all", label: "All", n: all.length },
              ...Object.entries(KINDS).map(([id, label]) => ({ id, label, n: all.filter(l => l.kind === id).length }))
            ]}
          />
          <Find label="Find in the activity" value={word} onChange={setWord} />
        </div>
      ) : null}
      <div className="cl-acts-list">
        {up.length ? (
          <section data-cl-month="up" aria-label="Upcoming">
            <Folded whole first={up.filter(l => !l.talk).length + 3}>
              {up.map(line)}
            </Folded>
          </section>
        ) : null}
        {months.map(k => (
          <section key={k} data-cl-month={k} aria-label={k ? month(k) : "No date"}>
            <List className="cl-whole">{past.filter(l => l.at.slice(0, 7) === k).map(line)}</List>
          </section>
        ))}
      </div>
      {rows.length ? null : <Nothing>{all.length ? "Nothing matches" : "No activity yet"}</Nothing>}
      {have < activity.total ? (
        <p className="cl-foot">
          <small>
            {have} of {activity.total} actions of the CRM
          </small>
          <Button
            size="sm"
            variant="secondary"
            label="Load older"
            isLoading={reading}
            data-cl-older=""
            onClick={older}
          />
        </p>
      ) : null}
    </div>
  );
}

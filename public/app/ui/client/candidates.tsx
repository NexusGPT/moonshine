/* The Candidates tab: how far the people proposed came, by team, why the answer was no or yes, and everyone proposed. */

import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { Face, Press } from "../../_kit/react/kit.tsx";
import { Figure, Figures } from "../../_kit/react/page.tsx";
import { O01COPY } from "../copy.ts";
import { Ribbon } from "../need-parts.tsx";
import { addressOf } from "../person/address.ts";
import type { Choice } from "../reason.ts";
import { Marks, Pill } from "../table/cells.tsx";
import { APPBRAND, APPWORDS } from "../words.ts";
import {
  byTeam,
  choicesOf,
  classOf,
  nameKey,
  OUTCOMES,
  outcomeSaid,
  reasonOf,
  refusals,
  submittedHere,
  type Tally,
  totals,
  whyYes
} from "./answers.ts";
import { short } from "./days.ts";
import { STEPS } from "./needs.ts";
import { again, openNeed, openPerson, Q, useKept } from "./page.ts";
import { Bars, Nothing, Small, Which } from "./parts.tsx";
import { nameOf, teamSaid } from "./record.ts";
import type { Proposal, Visit } from "./types.ts";

const COLORS = ["var(--c0)", "var(--c1)", "var(--c2)", "var(--c3)"];
/** the four steps over their ribbon, a layer for each team */
function Funnel({ v }: { v: Visit }) {
  const teams = byTeam(v),
    sum = STEPS.map((_, i) => teams.reduce((a, [, n]) => a + n[i], 0));
  if (!teams.length) return null;
  return (
    <section aria-label="How far the proposals came" data-cl-funnel="">
      <div className="cl-leg">
        {teams.map(([team, n], i) => (
          <span key={team}>
            <i style={{ background: COLORS[i] }} />
            {team} <b className="num">{n[0]}</b>
          </span>
        ))}
      </div>
      <div className="ms-six cl-four">
        <Ribbon layers={teams.map(([, n], i) => ({ col: COLORS[i], v: n }))} look={{ h: 92, pad: 0.1 }} />
        {STEPS.map((s, i) => (
          <div
            key={s}
            className="ms-step"
            style={{ "--v": sum[0] ? sum[i] / sum[0] : 0 }}
            data-say={`clients:step-${i}`}
            data-say-title={s}
            data-say-line={`${sum[i]} for this client`}
          >
            <span className="l">{s}</span>
            <b className="num">{sum[i]}</b>
            <small>
              {i && sum[i - 1] ? `${Math.round((100 * sum[i]) / sum[i - 1])}% of ${STEPS[i - 1]}` : "\u00a0"}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

const share = (n: number, of: number) => `${Math.round((100 * n) / of)}%`;
function Numbers({ v }: { v: Visit }) {
  const { sent, accepted, no, left } = totals(v);
  return (
    <Figures>
      <Figure say="clients:num-accepted" name="Accepted" value={sent ? share(accepted, sent) : "–"} quiet={!sent}>
        <small data-tip="Proposals the client accepted (GO), over proposals sent to the client">
          {sent ? `${accepted} of ${sent} sent to the client` : "Nothing sent to the client yet"}
        </small>
      </Figure>
      <Figure say="clients:num-declined" name="Declined by client" value={no} quiet={!no}>
        <small>{sent ? `${share(no, sent)} of the ${sent} sent` : "None sent yet"}</small>
      </Figure>
      <Figure say="clients:num-left" name="Declined by candidate" value={left} quiet={!left}>
        <small>The person said no first</small>
      </Figure>
    </Figures>
  );
}

const Why = ({ title, rows, none }: { title: string; rows: Tally; none: string }) => (
  <section>
    <Small say="clients:card-why" title={title} said={rows.reduce((a, [, n]) => a + n, 0) || null} />
    {rows.length ? <Bars rows={rows} /> : <p className="z">{none}</p>}
  </section>
);

/** the reason of the CRM, then the one a person wrote in the app */
function Reason({ r, mine }: { r: Proposal; mine?: Choice }) {
  const own = mine ? reasonOf(mine) : "",
    kind = classOf(r);
  if (r.reason || own)
    return (
      <span className="cl-reason">
        {r.reason ? <span>{r.reason}</span> : null}
        {own ? (
          <small>
            Your reason in {APPBRAND.name}: {own}
          </small>
        ) : null}
      </span>
    );
  if (kind === "go" && (r.end || r.start))
    return <span>{r.end ? `Placed until ${short(r.end)}` : `Placed since ${short(r.start)}`}</span>;
  return <span className="z">{/^declined/.test(kind) ? "No reason written" : "–"}</span>;
}

function People({ v, rows, choices }: { v: Visit; rows: Proposal[]; choices: Choice[] }) {
  const [which, setWhich] = useKept("proposed", "all"),
    [most, setMost] = useState(50),
    [reading, setReading] = useState(false),
    { total } = v.rec.proposals,
    list = rows.filter(r => which === "all" || classOf(r) === which),
    shown = list.slice(0, most),
    mine = new Map(choices.map(c => [nameKey(c.name), c])),
    ids = [...new Set(list.flatMap(r => (r.person.id?.includes(":") ? r.person.id : [])))],
    unread = rows.length < total,
    more = async () => {
      if (list.length <= most) {
        setReading(true);
        const a: { rows?: Proposal[] } | null = await O01COPY.proposals(v.rec.client.id, rows.length);
        Q.more.proposals.push(...(a?.rows ?? []));
        setReading(false);
        again();
      }
      setMost(most + 50);
    };
  return (
    <section data-cl-proposed="">
      <Small title="Everyone proposed" say="clients:card-proposed" said={total} />
      <div className="cl-tools">
        <Which
          label="Which outcome"
          value={which}
          onChange={to => {
            setWhich(to);
            setMost(50);
          }}
          list={[
            { id: "all", label: "All", n: total },
            ...Object.entries(OUTCOMES).map(([id, o]) => ({
              id,
              label: o.label,
              n: rows.filter(r => classOf(r) === id).length
            }))
          ]}
        />
      </div>
      <table className="ms-table cl-table cl-people" aria-label="Everyone proposed">
        <thead>
          <tr>
            <th data-say="clients:prop-person">Person</th>
            <th data-say="clients:prop-need">Need</th>
            <th data-say="clients:prop-outcome">Outcome</th>
            <th data-say="clients:prop-reason">Reason</th>
            <th className="r" data-say="clients:prop-date">
              Proposed
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map(r => {
            const id = r.person.id?.includes(":") ? r.person.id : null,
              said = outcomeSaid(r),
              go = id ? () => openPerson(id, ids) : undefined;
            return (
              <tr
                key={r.id}
                data-cl-prop={classOf(r)}
                data-open={id ?? undefined}
                className={id && id === Q.person ? "on" : ""}
                onClick={go}
              >
                <td>
                  <span className="ms-who">
                    <Face who={{ n: nameOf(r.person), i: "" }} size={28} />
                    <span>
                      {go ? (
                        <Press
                          label={nameOf(r.person)}
                          className="ms-open"
                          onClick={e => {
                            e.stopPropagation();
                            go();
                          }}
                        />
                      ) : (
                        <b>{nameOf(r.person)}</b>
                      )}
                      <Marks of={r.person} />
                    </span>
                  </span>
                </td>
                <td>
                  <span className="cl-reason">
                    <span>{r.need.title}</span>
                    {teamSaid(r.need.team) ? <small>{r.need.team}</small> : null}
                  </span>
                </td>
                <td>
                  <Pill tone={said.tone} icon={said.icon} label={said.label} />
                </td>
                <td>
                  <Reason r={r} mine={mine.get(nameKey(r.person.name))} />
                </td>
                <td className="r num">{short(r.at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {list.length > shown.length || unread ? (
        <p className="cl-foot">
          <small>
            {shown.length} of {which === "all" ? total : list.length}
            {which !== "all" && unread ? ` among the latest ${rows.length} proposals` : ""}
          </small>
          <Button
            size="sm"
            variant="secondary"
            label={list.length > shown.length ? `Show ${Math.min(50, list.length - shown.length)} more` : "Load older"}
            isLoading={reading}
            data-cl-more=""
            onClick={more}
          />
        </p>
      ) : null}
    </section>
  );
}

/** the people the app submitted: the CRM's own list below knows nothing of them yet */
function Here({ v, list }: { v: Visit; list: ReturnType<typeof submittedHere> }) {
  return (
    <section data-cl-submitted="">
      <Small say="clients:card-here" title={`${APPWORDS.stage(5)} in ${APPBRAND.name}`} said={list.length} />
      <table className="ms-table cl-table" aria-label={`${APPWORDS.stage(5)} in ${APPBRAND.name}`}>
        <thead>
          <tr>
            <th>Person</th>
            <th>Need</th>
          </tr>
        </thead>
        <tbody>
          {list.map(({ p, n }) => (
            <tr key={`${v.X.needs.indexOf(n)}:${p.id}`}>
              <td>
                <span className="ms-who">
                  <Face who={{ n: p.name, i: "" }} size={28} />
                  <span>
                    <Press label={p.name} className="ms-open" onClick={() => v.K.go("o01-person", addressOf(p))} />
                    {p.current ? <small>{p.current}</small> : null}
                  </span>
                </span>
              </td>
              <td>
                <Press label={n.need} className="ms-lnk" onClick={() => openNeed(v, n)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Candidates({ v }: { v: Visit }) {
  const known = [...v.rec.proposals.rows, ...Q.more.proposals],
    list = submittedHere(v, known),
    here = list.length ? <Here v={v} list={list} /> : null;
  if (!v.rec.proposals.total) return here ?? <Nothing>No one proposed yet</Nothing>;
  const rows = [...new Map(known.map(r => [r.id, r])).values()].sort((a, b) =>
      String(b.at).localeCompare(String(a.at))
    ),
    choices = choicesOf(v),
    yes = whyYes(choices);
  return (
    <div className="cl-stack">
      {here}
      <Funnel v={v} />
      <Numbers v={v} />
      <div className="cl-cols">
        <Why title="Why they say no" rows={refusals(rows, "declined-client")} none="No one declined yet" />
        <Why title="Why people say no" rows={refusals(rows, "declined-person")} none="No one declined yet" />
        {yes.length ? <Why title="Why they say yes" rows={yes} none="" /> : null}
      </div>
      <People v={v} rows={rows} choices={choices} />
    </div>
  );
}

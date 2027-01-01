/* The Teams tab: the client's teams as a map, and beside it the one picked, with who is in it, what it values and why it says
   no. */

import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Faces, Icon } from "../../_kit/react/kit.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { refusals } from "./answers.ts";
import { addTeam, children, ROLES, type Role, type Team, teamsOf } from "./orgs.ts";
import { again, newNeed, useKept } from "./page.ts";
import { Bars, ContactFace, Decides, Mark } from "./parts.tsx";
import { docOf, flat, nameOf, teamSaid } from "./record.ts";
import type { Visit } from "./types.ts";
import { newestOf, teamOf, valuesOf } from "./values.ts";

const facesOf = (v: Visit, t: Team) =>
  t.people.flatMap(p => {
    const c = v.rec.contacts.find(x => x.id === p.id);
    return c ? [{ n: nameOf(c), i: "" }] : [];
  });
const pastOf = (v: Visit, t: Team) => v.rec.needs.filter(n => !n.open && flat(teamSaid(n.team)) === flat(t.n));
const openOf = (v: Visit, t: Team) => v.rec.needs.filter(n => n.open && flat(teamSaid(n.team)) === flat(t.n));

export function TeamCard({ v, t, on, pick }: { v: Visit; t: Team; on?: boolean; pick(): void }) {
  const open = openOf(v, t).length,
    past = pastOf(v, t).length;
  return (
    <Hit label={t.n} className={`cl-tm ${on ? "on" : ""}`} data-cl-team={t.n} onClick={pick}>
      <span className="cl-tmi">
        <b>{t.n}</b>
        <small>{t.place || `${t.people.length} contact${t.people.length === 1 ? "" : "s"}`}</small>
        <span className="cl-tmf">
          <Faces who={facesOf(v, t).slice(0, 4)} size={20} />
          {open ? <em className="ms-tag blue">{`${open} open`}</em> : past ? <small>{`${past} past`}</small> : null}
        </span>
      </span>
    </Hit>
  );
}

function Tree({
  v,
  all,
  up,
  picked,
  pick
}: {
  v: Visit;
  all: Team[];
  up: string;
  picked: string;
  pick(id: string): void;
}) {
  const here = children(all, up);
  if (!here.length) return null;
  return (
    <ul>
      {here.map(t => (
        <li key={t.id}>
          <TeamCard v={v} t={t} on={picked === t.id} pick={() => pick(t.id)} />
          <Tree v={v} all={all} up={t.id} picked={picked} pick={pick} />
        </li>
      ))}
    </ul>
  );
}

function Side({ v, t }: { v: Visit; t: Team }) {
  const { decides } = docOf(v.rec.client.id),
    people = t.people.flatMap(p => {
      const c = v.rec.contacts.find(x => x.id === p.id);
      const role: Role = decides[c?.id ?? ""] ? "decides" : p.role;
      return c ? [{ c, role }] : [];
    }),
    n = newestOf(v, teamOf(t.n)),
    { must, shares } = n ? valuesOf(v, n) : { must: [], shares: [] },
    no = refusals(
      v.rec.proposals.rows.filter(p => p.reason && flat(teamOf(p.need.team)) === flat(t.n)),
      "declined-client"
    ),
    past = pastOf(v, t);
  return (
    <aside className="cl-side" data-cl-side={t.n}>
      <header>
        <h3>{t.n}</h3>
        <Button small label="New need" icon="plus" data-cl-teamneed={t.n} onClick={() => newNeed(v.name, t.n)} />
      </header>
      {t.doing ? <p>{t.doing}</p> : null}
      {t.place ? (
        <p className="cl-at">
          <Icon name="map-pin" />
          {t.place}
        </p>
      ) : null}
      <h4 data-say="clients:team-people">People</h4>
      {people.length ? (
        people.map(({ c, role }) => (
          <div key={c.id} className="cl-ct">
            <ContactFace of={c} />
            <span>
              <b>{nameOf(c)}</b>
              <small>{c.role || "No role stated"}</small>
            </span>
            {role === "decides" ? <Decides /> : <span className="ms-tag grey">{ROLES[role]}</span>}
          </div>
        ))
      ) : (
        <p className="z">Nobody yet</p>
      )}
      {t.steps?.length ? (
        <>
          <h4>How they hire</h4>
          <ol className="cl-hs">
            {t.steps.map(s => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </>
      ) : null}
      {must.length || shares.length ? (
        <>
          <h4>What this team values</h4>
          <Bars rows={shares} unit="%" />
          {must.length ? <p className="cl-must">{`Must have: ${must.join(", ")}`}</p> : null}
          <small>{`From its newest need, ${n?.need}`}</small>
        </>
      ) : null}
      {no.length ? (
        <>
          <h4>They say no when</h4>
          <Bars rows={no} />
        </>
      ) : null}
      {past.length ? (
        <>
          <h4>Asked before</h4>
          {past.map(r => (
            <p key={r.id} className="cl-past">
              <span>{r.title}</span>
              <span className={`ms-tag ${r.state?.code === 1 ? "good" : "grey"}`}>
                {r.state?.code === 1 ? "Won" : "Lost"}
              </span>
            </p>
          ))}
        </>
      ) : null}
    </aside>
  );
}

export function NewTeam({ v, done }: { v: Visit; done(id?: string): void }) {
  const [name, setName] = useState(""),
    [up, setUp] = useState(""),
    [people, setPeople] = useState<string[]>([]),
    teams = teamsOf(v).filter(t => t.made),
    contacts = v.rec.contacts.filter(c => !c.removedAt),
    make = () => {
      if (!name.trim()) return;
      done(addTeam(v, { n: name, up, people }));
    };
  return (
    <Window
      title="New team"
      sub={v.name}
      width={480}
      onClose={() => done()}
      footer={
        <>
          <Button label="Cancel" onClick={() => done()} />
          <Button kind="dark" label="Create" isDisabled={!name.trim()} data-cl-mktm="" onClick={make} />
        </>
      }
    >
      <div className="cl-new-team">
        <TextInput
          label="Name"
          placeholder="Team name"
          hasAutoFocus
          value={name}
          onChange={t => setName(t.slice(0, 80))}
          onEnter={make}
        />
        <small>Inside</small>
        <div className="cl-pick">
          {[{ id: "", n: v.name }, ...teams].map(t => (
            <Hit
              key={t.id}
              label={t.n}
              className={up === t.id ? "on" : ""}
              aria-pressed={up === t.id}
              onClick={() => setUp(t.id)}
            />
          ))}
        </div>
        {contacts.length ? (
          <>
            <small>People</small>
            <div className="cl-pick">
              {contacts.map(c => {
                const on = people.includes(c.id);
                return (
                  <Hit
                    key={c.id}
                    label={nameOf(c)}
                    className={on ? "on" : ""}
                    aria-pressed={on}
                    onClick={() => setPeople(on ? people.filter(x => x !== c.id) : [...people, c.id])}
                  />
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </Window>
  );
}

export function Teams({ v, create }: { v: Visit; create(): void }) {
  const all = teamsOf(v),
    [picked, setPicked] = useKept("team", ""),
    on = all.find(t => t.id === picked) ?? children(all, "")[0];
  return (
    <div className="cl-map">
      <div className="cl-org">
        <Button small label="New team" icon="plus" className="cl-newtm" data-cl-newtm="" onClick={create} />
        <div className="cl-root" data-say="clients:map">
          <Mark K={v.K} name={v.name} id={v.rec.client.id} domain={v.rec.client.domain} size="sm" />
          <b>{v.name}</b>
        </div>
        <Tree
          v={v}
          all={all}
          up=""
          picked={on?.id ?? ""}
          pick={id => {
            setPicked(id);
            again();
          }}
        />
        {all.length ? null : <p className="z">No team yet</p>}
      </div>
      {on ? <Side v={v} t={on} /> : null}
    </div>
  );
}

/* The Overview: the open needs, what waits, what happened; beside it how the work with the client stands, its teams, who is
   with them now and who to talk to. */

import { List, ListItem } from "@astryxdesign/core/List";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Card } from "../../_kit/react/chip.tsx";
import { Face, Icon } from "../../_kit/react/kit.tsx";
import { daysLeft } from "../need-dates.ts";
import { Steps } from "../needs/table.tsx";
import { O01NEED } from "../screen-need.ts";
import { APPWORDS, plural } from "../words.ts";
import { submittedHere } from "./answers.ts";
import { TalkItem } from "./conversations.tsx";
import { agoDays, daysTo, short } from "./days.ts";
import { type NeedLine, needLines, pastSaid } from "./needs.ts";
import { teamsOf } from "./orgs.ts";
import { again, newNeed, openNeed, pickTab, Q, startFrom, useKept } from "./page.ts";
import { ContactFace, Decides, Folded, Level, LineItem, roleOf, Small } from "./parts.tsx";
import { decide, docOf, nameOf, talksOf, yourTurn } from "./record.ts";
import { TeamCard } from "./teams.tsx";
import { type Line, timeline } from "./timeline.ts";
import type { Contact, Visit } from "./types.ts";

function Numbers({ v }: { v: Visit }) {
  const { client: c, placed } = v.rec,
    last = daysTo(c.lastContact?.at),
    { sent = 0, accepted = 0 } = c,
    now = c.placedNow ?? placed.length,
    ends = placed
      .flatMap(p => p.until ?? [])
      .filter(d => (daysTo(d) ?? -1) >= 0)
      .sort()[0];
  /* a figure shows only when there is one; with none, the card is left out */
  if (!sent && !now) return null;
  return (
    <Card>
      <div className="cl-figs">
        <div data-cl2-tile="relationship">
          <small>Relationship</small>
          <Level of={c.relationship} />
          <small>{last == null ? "No contact noted" : `Last contact ${agoDays(-last).toLowerCase()}`}</small>
        </div>
        {sent ? (
          <div className="ms-fig">
            <small>Acceptance</small>
            <b className="num">{`${Math.round((100 * accepted) / sent)}%`}</b>
            <small data-cl2-tile="acceptance">{`${accepted} of ${sent} sent`}</small>
          </div>
        ) : null}
        {now ? (
          <div className="ms-fig">
            <small>Placed now</small>
            <b className="num">{now}</b>
            <small data-cl2-tile="placed">{ends ? `The next ends ${short(ends)}` : "No end date stated"}</small>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

/** the lines the Overview shows before the tab takes over */
const MOST = 8;

function OpenNeeds({ v, needs }: { v: Visit; needs: NeedLine[] }) {
  const open = needs.filter(l => l.open),
    past = pastSaid(needs);
  return (
    <Card data-cl2-card="needs">
      <Small
        title="Open needs"
        say="clients:card-needs"
        said={open.length}
        end={
          <Button
            kind="quiet"
            small
            className="cl-lk"
            label="New need"
            data-cl2-newneed=""
            onClick={() => newNeed(v.name)}
          />
        }
      />
      {open.slice(0, MOST).map(l => {
        const { need, request } = l,
          d = need ? daysLeft(need.closes) : null,
          review = need ? O01NEED.review(need) : 0,
          name = (
            <span>
              <b>{l.title}</b>
              <small>{[l.team, need ? "" : l.said].filter(Boolean).join(", ")}</small>
            </span>
          );
        if (need)
          return (
            <Hit
              key={l.key}
              label={`Open ${l.title}`}
              className="cl-go"
              data-cl-need={l.title}
              onClick={() => openNeed(v, need)}
            >
              <span className="cl-ln">
                <Steps n={need} />
                {name}
                <em>{review ? `${review} to review` : ""}</em>
                {d != null ? (
                  <span className={`o01nl-dl ${d <= 10 ? "w" : ""}`}>
                    {d < 0 ? `${-d} days late` : `${d} days left`}
                  </span>
                ) : null}
              </span>
            </Hit>
          );
        return (
          <div key={l.key} className="cl-ln" data-cl-need={l.title}>
            <Icon name="database" />
            {name}
            {request ? (
              <Button
                small
                label="Create the need"
                data-cl2-create={request.id}
                onClick={() => startFrom(v, request)}
              />
            ) : null}
          </div>
        );
      })}
      {open.length > MOST ? (
        <Button kind="quiet" small className="cl-lk" label={`All ${open.length}`} onClick={() => pickTab("needs")} />
      ) : null}
      {open.length ? null : (
        <p className="z" data-cl2-state={needs.length ? "pastonly" : "noneed"}>
          {needs.length
            ? `No open need. ${plural(needs.length, "past need")}: ${past}.`
            : `No need yet. Neither the CRM nor the app holds one for ${v.name}.`}
        </p>
      )}
    </Card>
  );
}

function Next({ lines }: { lines: Line[] }) {
  const planned = lines.filter(l => l.up && !l.talk).slice(0, 6);
  if (!planned.length) return null;
  return (
    <Card data-cl2-card="nextsteps">
      <Small title="Next steps" say="clients:card-next" said={planned.length} />
      <List className="cl-whole">
        {planned.map(l => (
          <LineItem key={l.key} l={l} />
        ))}
      </List>
    </Card>
  );
}

function Talks({ v }: { v: Visit }) {
  const talks = talksOf(v).filter(yourTurn);
  if (!talks.length) return null;
  return (
    <Card data-cl2-card="conversations">
      <Small
        title="Conversations"
        say="clients:card-talks"
        said={`${talks.length} ${talks.length === 1 ? "waits" : "wait"} for you`}
        end={<Button kind="quiet" small className="cl-lk" label="All" onClick={() => pickTab("conversations")} />}
      />
      <List>
        {talks.slice(0, 3).map(t => (
          <TalkItem key={t.id} v={v} t={t} />
        ))}
      </List>
    </Card>
  );
}

function Latest({ lines }: { lines: Line[] }) {
  const past = lines.filter(l => !l.up);
  return (
    <Card data-cl2-card="latest">
      <Small
        title="Latest activity"
        say="clients:card-latest"
        said={past.length || null}
        end={
          past.length ? (
            <Button
              kind="quiet"
              small
              className="cl-lk"
              label="All"
              data-cl2-viewall=""
              onClick={() => pickTab("activity")}
            />
          ) : null
        }
      />
      {past.length ? (
        <List className="cl-whole">
          {past.slice(0, 4).map(l => (
            <LineItem key={l.key} l={l} />
          ))}
        </List>
      ) : (
        <p className="z">No activity in the CRM for this client yet.</p>
      )}
    </Card>
  );
}

function Teams({ v }: { v: Visit }) {
  const teams = teamsOf(v),
    [, setPicked] = useKept("team", "");
  if (!teams.length) return null;
  return (
    <Card data-cl2-card="teams">
      <Small
        title="Teams"
        say="clients:card-teams"
        said={teams.length}
        end={<Button kind="quiet" small className="cl-lk" label="Map" onClick={() => pickTab("teams")} />}
      />
      <div className="cl-tms">
        {teams.slice(0, 4).map(t => (
          <TeamCard
            key={t.id}
            v={v}
            t={t}
            pick={() => {
              setPicked(t.id);
              pickTab("teams");
            }}
          />
        ))}
      </div>
    </Card>
  );
}

/** the people the client has now: placed by the CRM, then submitted here */
function Now({ v }: { v: Visit }) {
  const here = submittedHere(v),
    placed = v.rec.placed;
  return (
    <Card data-cl2-card="placed">
      <Small title="With the client now" say="clients:card-now" />
      {placed.map(p => (
        <div key={`${p.person.id}:${p.need.id ?? p.need.title}`} className="cl-ln">
          <Face who={{ n: nameOf(p.person), i: "" }} size={28} />
          <span>
            <b>{nameOf(p.person)}</b>
            <small>{[...new Set([p.person.title, p.need.title])].filter(Boolean).join(", ")}</small>
          </span>
          <span className="ms-tag good">{p.until ? `Placed until ${short(p.until)}` : "Placed"}</span>
        </div>
      ))}
      {here.slice(0, 4).map(({ p, n }) => (
        <div key={`${p.id}:${n.need}`} className="cl-ln">
          <Face who={{ n: p.name, i: "" }} size={28} />
          <span>
            <b>{p.name}</b>
            <small>{n.need}</small>
          </span>
          <span className="ms-tag blue">{APPWORDS.stage(5)}</span>
        </div>
      ))}
      {placed.length || here.length ? null : <p className="z">Nobody is with them now.</p>}
    </Card>
  );
}

const DecideMark = ({ v, c }: { v: Visit; c: Contact }) => {
  const on = !!docOf(v.rec.client.id).decides[c.id];
  return (
    <Button
      kind="icon"
      small
      icon="user-check"
      label={on ? `Remove the mark: ${nameOf(c)} decides` : `Mark ${nameOf(c)} as the one who decides`}
      aria-pressed={on}
      data-cl2-decide={c.id}
      onClick={() => {
        decide(v.rec.client.id, c.id);
        again();
      }}
    />
  );
};

function People({ v }: { v: Visit }) {
  const contacts = v.rec.contacts.filter(c => !c.removedAt),
    { decides } = docOf(v.rec.client.id);
  return (
    <Card data-cl2-card="contacts">
      <Small
        title="Contacts"
        say="clients:card-contacts"
        said={contacts.length}
        end={
          contacts.length ? (
            <Button
              kind="quiet"
              small
              className="cl-lk"
              label="All"
              data-cl2-expand="contacts"
              onClick={() => pickTab("contacts")}
            />
          ) : null
        }
      />
      {contacts.length ? (
        <Folded whole first={3}>
          {contacts.map(c => (
            <ListItem
              key={c.id}
              data-cl2-row={c.id}
              startContent={<ContactFace of={c} />}
              label={nameOf(c)}
              description={roleOf(c) || "No role stated"}
              endContent={
                <>
                  {decides[c.id] ? <Decides /> : null}
                  <DecideMark v={v} c={c} />
                  {c.email ? (
                    <Button kind="icon" small icon="mail" label={`Write to ${nameOf(c)}`} href={`mailto:${c.email}`} />
                  ) : null}
                </>
              }
            />
          ))}
        </Folded>
      ) : (
        <p className="z">No contact in the CRM yet.</p>
      )}
    </Card>
  );
}

export function Overview({ v }: { v: Visit }) {
  const lines = timeline(v, Q.more);
  return (
    <div className="cl-ov">
      <div>
        <OpenNeeds v={v} needs={needLines(v)} />
        <Next lines={lines} />
        <Talks v={v} />
        <Latest lines={lines} />
      </div>
      <div>
        <Numbers v={v} />
        <Teams v={v} />
        <Now v={v} />
        <People v={v} />
      </div>
    </div>
  );
}

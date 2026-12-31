/* What stands under the tabs of a person, the same in the panel and on the full page. */
import "../../say/index.ts";
import { useState } from "react";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Button, Hit } from "../../../_kit/react/button.tsx";

import { data } from "../../people/members.ts";
import { freeOn } from "../../people/said.ts";
import { Crm } from "../../profile/crm.tsx";

import { APPSERVICE } from "../../words.ts";
import { changed } from "../live.ts";
import { Editable } from "./field.tsx";
import "../../profile/profile.css";
import { NotRead } from "../tabs.tsx";
import { Found } from "./found.tsx";
import { isMet, type View } from "./model.ts";
import { Field, Section, Unweighed } from "./parts.tsx";

export type TabId = "overview" | "match" | "career" | "activity" | "notes" | "files";
export type Part = { K: App; p: Person; v: View; to: (tab: TabId) => void };

const About = ({ v, clip }: { v: View; clip: number }) => {
  const [open, setOpen] = useState(false);
  return v.shown.summary ? (
    <Section title="About" say="sec-about">
      <Hit label={open ? "Less" : "More"} className={`pr-about ${open ? "open" : ""}`} onClick={() => setOpen(!open)}>
        <span className="pr-ab" style={open ? undefined : { WebkitLineClamp: clip }}>
          {v.shown.summary}
        </span>
      </Hit>
    </Section>
  ) : null;
};

/** what is written stays with the person: what the CRM says is read first */
function write(K: App, p: Person, change: (p: Person) => void) {
  change(p);
  data(K).save("data");
  changed();
  K.redraw();
}

export function Contacts({ K, p, v }: { K: App; p: Person; v: View }) {
  const asked = v.criteria
      .map(x => `${x.c.name} ${x.c.def ?? ""}`)
      .join(" ")
      .toLowerCase(),
    spoken = v.shown.spoken.map(x => x.split(" · ")[0] ?? x),
    /* a found person's mail and number are kept in their found record; its other fields are not written here */
    found = !!p.xf,
    contact = (to: NonNullable<Person["contact"]>) => {
      if (found)
        void data(K)
          .foundContact(String(p.id), to)
          .then(() => {
            changed();
            K.redraw();
          });
      else
        write(K, p, who => {
          who.contact = { ...who.contact, ...to };
        });
    };
  return (
    <dl className="pr-fs">
      <Field icon="user-check" name="Owner" say="f-owner">
        {v.owner || <span className="pr-no">No owner</span>}
      </Field>
      <Editable
        icon="at-sign"
        name="Email"
        say="f-email"
        type="email"
        invite="Add an email"
        value={v.emails[0] ?? ""}
        save={to => contact({ workEmail: to })}
      >
        <a href={`mailto:${v.emails[0]}`}>{v.emails[0]}</a>
      </Editable>
      <Editable
        icon="phone"
        name="Phone"
        say="f-phone"
        type="tel"
        invite="Add a number"
        value={v.phones[0] ?? ""}
        save={to => contact({ mobilePhone: to })}
      />
      <Editable
        icon="map-pin"
        name="Place"
        say="f-place"
        off={found}
        invite="Add a place"
        value={v.place}
        save={to =>
          write(K, p, who => {
            who.location = to;
          })
        }
      />
      <Editable
        icon="languages"
        name="Languages"
        say="f-languages"
        off={found}
        invite="Add languages"
        value={spoken.join(", ")}
        save={to =>
          write(K, p, who => {
            who.languages = to.split(",").flatMap(x => (x.trim() ? [{ name: x.trim() }] : []));
          })
        }
      >
        <span className="pr-chips" data-tip={v.shown.spoken.join(", ")}>
          {spoken.slice(0, 3).map(x => (
            <span key={x} className={asked.includes(x.toLowerCase()) ? "asked" : ""}>
              {x}
            </span>
          ))}
          {spoken.length > 3 ? <em>+{spoken.length - 3}</em> : null}
        </span>
      </Editable>
      <Editable
        icon="calendar"
        name="Available"
        say="f-available"
        type="month"
        invite="Set a month"
        value={p.availability ?? ""}
        save={to =>
          write(K, p, who => {
            who.availability = to;
          })
        }
      >
        {freeOn(p.availability) || v.available}
      </Editable>
      <Editable
        icon="link"
        name={APPSERVICE.networkHead || "Profile"}
        say="f-profile"
        off={found}
        type="url"
        invite="Add a profile"
        value={v.linkedin}
        save={to =>
          write(K, p, who => {
            who.linkedin = to;
          })
        }
      >
        <a href={v.linkedin} target="_blank" rel="noopener">
          {v.linkedin.replace(/\/+$/, "").split("/").pop()}
        </a>
      </Editable>
      <Field icon="database" name="Source" say="f-source">
        {v.source}
      </Field>
    </dl>
  );
}

export function LastMessage({ v, to }: Part) {
  const x = v.talk[0];
  return x?.text ? (
    <Section title="Last message" say="sec-last">
      <div className="pr-q">
        <p>{x.text}</p>
        <Button kind="quiet" small icon="reply" label="Answer" onClick={() => to("activity")} />
      </div>
    </Section>
  ) : null;
}

/** what a search or the CRM adds: contacts to ask for, the record the CRM keeps */
export const FromSources = ({ K, p }: Part) => (
  <>
    <NotRead K={K} p={p} />
    {p.xf ? <Found K={K} p={p} /> : null}
    <div className="pr-s pg-c">
      <Crm K={K} p={p} />
    </div>
  </>
);

export function Overview(part: Part) {
  const { K, p, v, to } = part,
    met = v.criteria.filter(x => isMet(x.r)).length;
  return (
    <>
      <div className="pr-hi">
        <Hit label="Score" className="pr-h" data-say="person:tile-score" onClick={() => to("match")}>
          <span className="pr-hb">
            <small>Score</small>
            <b>{v.cur?.score ?? <Unweighed K={K} size={28} or="None yet" />}</b>
            <small>{v.criteria.length ? `${met} of ${v.criteria.length} met` : (v.cur?.name ?? "In no need")}</small>
          </span>
        </Hit>
        <Hit label="Last contact" className="pr-h" data-say="person:tile-contact" onClick={() => to("activity")}>
          <span className="pr-hb">
            <small>Last contact</small>
            <b>{v.last.when.split(",")[0] || "None"}</b>
            <small>{v.last.said}</small>
          </span>
        </Hit>
      </div>
      <Contacts K={K} p={p} v={v} />
      <LastMessage {...part} />
      <About v={v} clip={3} />
      <FromSources {...part} />
    </>
  );
}

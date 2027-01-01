/* The Contacts tab: every contact of the client in the CRM as one list, who decides, and the way to write to or call them. */
import { Selector } from "@astryxdesign/core/Selector";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { short } from "./days.ts";
import { again, useKept } from "./page.ts";
import { ContactFace, Find, Nothing, Which } from "./parts.tsx";
import { decide, docOf, flat, nameOf } from "./record.ts";
import type { Contact, Visit } from "./types.ts";
import { teamOf } from "./values.ts";

/** fewer contacts than this are read at a glance */
const TOOLS_FROM = 6;

const Way = ({ c, to, icon, label }: { c: Contact; to: string; icon: string; label: string }) => (
  <Button kind="icon" small icon={icon} href={to} label={`${label} ${nameOf(c)}`} data-tip={`${label} ${nameOf(c)}`} />
);

export function Contacts({ v }: { v: Visit }) {
  const [which, setWhich] = useKept("contacts", "all"),
    [team, setTeam] = useKept("contacts-team"),
    [word, setWord] = useKept("contacts-word"),
    { id } = v.rec.client,
    { decides } = docOf(id),
    all = v.rec.contacts.filter(c => !c.removedAt),
    gone = v.rec.contacts.length - all.length,
    teams = [...new Set(all.map(c => teamOf(c.department)))],
    shown = all.filter(
      c =>
        (which === "all" || decides[c.id]) &&
        (!teams.includes(team) || teamOf(c.department) === team) &&
        flat([c.name, c.role, c.department, c.email, c.town].join(" ")).includes(flat(word))
    );
  if (!all.length) return <Nothing>No contact in the CRM yet</Nothing>;
  return (
    <section data-cl2-card="contacts-tab" className="cl-people">
      {all.length >= TOOLS_FROM ? (
        <div className="cl-tools">
          <Which
            label="Which contacts"
            value={which}
            onChange={setWhich}
            list={[
              { id: "all", label: "All", n: all.length },
              { id: "decides", label: "Decides", n: all.filter(c => decides[c.id]).length }
            ]}
          />
          {teams.length > 1 ? (
            <Selector
              size="sm"
              variant="secondary"
              label="Team"
              isLabelHidden
              value={teams.includes(team) ? team : "all"}
              options={[{ value: "all", label: "All teams" }, ...teams.map(t => ({ value: t, label: t }))]}
              onChange={t => setTeam(t === "all" ? "" : t)}
            />
          ) : null}
          <Find label="Find a contact" value={word} onChange={setWord} />
        </div>
      ) : null}
      <ul className="cl-list">
        {shown.map(c => (
          <li key={c.id} data-cl-contact={c.id}>
            <ContactFace of={c} />
            <span className="cl-grow">
              <b title={nameOf(c)}>{nameOf(c)}</b>
              <small title={c.email ?? undefined}>
                {[c.role || "No role stated", c.lastContact ? `last contact ${short(c.lastContact)}` : ""]
                  .filter(Boolean)
                  .join(", ")}
              </small>
            </span>
            <span className="ms-tag grey" data-say="clients:contact-team">
              {teamOf(c.department)}
            </span>
            <ToggleButton
              size="sm"
              label={
                decides[c.id] ? `Remove the mark: ${nameOf(c)} decides` : `Mark ${nameOf(c)} as the one who decides`
              }
              isIconOnly
              icon={<Icon name="user-check" />}
              isPressed={!!decides[c.id]}
              data-tip={decides[c.id] ? "Decides. Press to remove the mark" : "Mark as the one who decides"}
              data-cl2r-decide={c.id}
              onPressedChange={() => {
                decide(id, c.id);
                again();
              }}
            />
            {c.email ? <Way c={c} to={`mailto:${c.email}`} icon="mail" label="Write to" /> : null}
            {c.phone ? <Way c={c} to={`tel:${c.phone.replace(/[^+\d]/g, "")}`} icon="phone" label="Call" /> : null}
          </li>
        ))}
      </ul>
      {shown.length ? null : <Nothing>No contact matches</Nothing>}
      {gone ? (
        <small className="cl-gone" data-cl-from="">
          {`${gone} gone from the CRM`}
        </small>
      ) : null}
    </section>
  );
}

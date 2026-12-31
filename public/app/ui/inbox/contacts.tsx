/* Who else of the team was already in touch with the person, where the reader does not see it: another conversation with them,
   on any channel, or the CRM. Two people of one firm should not write to the same person without knowing. The latest one is
   said, all of them are in the menu. */
import { useEffect, useState } from "react";
import type { App, Person } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { O01COPY } from "../copy.ts";
import { isPersonId } from "../copy-ids.ts";
import { recordKey } from "../crm-links.ts";
import { INBOX } from "../screen-inbox.ts";
import { type CrmContact, crmContacts } from "./crm-contacts.ts";
import { Mate, type Of } from "./parts.tsx";
import { dayLabel, whenIn } from "./times.ts";

/* asked once a person while the page is open; one that did not answer is asked again at the next visit of the conversation */
const kept = new Map<string, CrmContact[]>();
async function readCrm(id: string, myName: string) {
  const a = await O01COPY.person(id);
  if (a?.available === false || !a?.person) return null;
  const history = a.historyIn === "crm" ? (await O01COPY.history(id)).history : a.history;
  return crmContacts(Array.isArray(history) ? history : [], myName);
}
function useCrm(K: App, p: Person) {
  const id = String(recordKey(p) || p.bo?.id || ""),
    [, draw] = useState(0);
  useEffect(() => {
    if (O01COPY?.mode !== "real" || !isPersonId(id) || kept.has(id)) return;
    readCrm(id, INBOX.myName(K))
      .then(found => {
        if (!found) return;
        kept.set(id, found);
        draw(n => n + 1);
      })
      .catch(e => console.info(`[app inbox] the CRM's history: ${e instanceof Error ? e.message : e}`));
  }, [K, id]);
  return kept.get(id) ?? [];
}

export function Contacts({ K, t }: Of) {
  const [by, setBy] = useState<HTMLElement | null>(null),
    crm = useCrm(K, K.P[t.p]),
    team = INBOX.folk(K);
  const all = [
    ...INBOX.contacts(t).map(c => {
      const known = team.some(([id]) => id === c.who),
        name = known ? INBOX.firstOf(K, c.who) : "Your team";
      return {
        key: `${c.thread} ${c.who} ${c.day} ${c.via}`,
        who: known ? c.who : null,
        said: `${name} wrote ${whenIn(c.day)}`,
        via: c.via,
        at: c.at,
        run: () => INBOX.go(K, c.thread)
      };
    }),
    ...crm.map(c => ({
      key: `crm ${c.name} ${c.label} ${c.at}`,
      who: null,
      said: `${c.name.split(" ")[0]}: ${c.label} ${whenIn(dayLabel(c.at))}`,
      via: "CRM",
      at: c.at,
      /* the person's panel holds the CRM's whole history */
      run: () => INBOX.set(K, { prof: true })
    }))
  ].sort((a, b) => b.at - a.at);
  const last = all[0];
  if (!last) return null;
  return (
    <>
      <Hit
        label={`${last.said}. All earlier contacts of the team`}
        className="ib-wrote"
        aria-haspopup="menu"
        data-ib-wrote=""
        onClick={e => setBy(e.currentTarget)}
      >
        {last.who == null ? <Icon name="users" size={13} /> : <Mate K={K} who={last.who} size={20} />}
        <span className="ib-wt">{last.said}</span>
        <Icon name="chevron-down" size={11} />
      </Hit>
      {by ? (
        <Menu
          by={by}
          label="Who was in touch with this person"
          onClose={() => setBy(null)}
          items={all.map(c => ({ label: c.said, end: c.via, run: c.run, hooks: { "data-ib-contact": c.key } }))}
        />
      ) : null}
    </>
  );
}

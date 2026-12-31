/* What a search gave of a found person: the ways to reach them, asked for a price that shows before the press. */

import { List, ListItem } from "@astryxdesign/core/List";
import { type ReactNode, useEffect, useRef } from "react";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Html, Icon } from "../../../_kit/react/kit.tsx";
import { webLink } from "../../dom.ts";
import { data } from "../../people/members.ts";
import { O01SRP } from "../../screen-searches-prof.ts";
import { APPSERVICE } from "../../words.ts";
import { Part } from "../parts.tsx";
import { decode } from "../text.ts";

type Of = { K: App; p: Person };

/** the older block of the search, which asks the email and the phone and draws itself again in place: here its button says what it asks */
function AskContact({ K, p }: Of) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const name = () => {
      for (const b of el.querySelectorAll("button[data-rn-ask]"))
        for (const n of b.childNodes)
          if (n.nodeType === Node.TEXT_NODE && n.nodeValue?.trim() === "Get full info")
            if (APPSERVICE.searchContact) n.nodeValue = "Get email and phone";
    };
    name();
    const seen = new MutationObserver(name);
    seen.observe(el, { childList: true, subtree: true });
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={host} data-pn-rn="">
      <Html html={O01SRP.block(K, p)} />
    </div>
  );
}
/** what the search gave of a found person: the ways to reach them, and on this page only their gender and birth year */
export function Found({ K, p }: Of) {
  const c = p.contact ?? {},
    own = p.vendor === "renidly",
    rec = data(K).foundOf(p.id),
    once = (xs: (string | null | undefined)[]) => [...new Set(xs.filter(x => !!x))],
    mails = own ? [] : once([c.workEmail, ...(c.personalEmails ?? []), ...(c.emails ?? []).map(e => e?.address)]),
    phones = own ? [] : once([c.mobilePhone, ...(c.phones ?? [])]),
    /* a stored address opens only when it is one of the web */
    links = own ? [] : (c.profiles ?? []).flatMap(x => (webLink(x?.url) ? [[webLink(x.url), x.network || x.url]] : [])),
    row = (icon: string, value: ReactNode, key: string) => (
      <ListItem key={key} startContent={<Icon name={icon} />} label={value} />
    ),
    facts = [
      rec?.gender ? `${rec.gender.charAt(0).toUpperCase()}${rec.gender.slice(1)}` : "",
      Number.isInteger(rec?.birthYear) ? `Born in ${rec?.birthYear}` : ""
    ].filter(Boolean);
  return (
    <>
      {own || mails.length || phones.length || links.length || p.cm || p.ct ? (
        <Part title="Contact">
          {own ? <AskContact K={K} p={p} /> : null}
          <List>
            {mails.map(m => row("mail", decode(m), `m${m}`))}
            {phones.map(t => row("phone", decode(t), `t${t}`))}
            {links.map(([href, name]) =>
              row(
                "link",
                <a href={href} target="_blank" rel="noopener">
                  {decode(name)}
                </a>,
                href ?? ""
              )
            )}
          </List>
          {!own && !mails.length && !phones.length && (p.cm || p.ct) ? (
            <p>
              {[p.cm ? "An email" : "", p.ct ? "a phone number" : ""].filter(Boolean).join(" and ")} found by the
              search; open the search for the details.
            </p>
          ) : null}
        </Part>
      ) : null}
      {facts.length ? (
        <div data-pn-found-facts="">
          <Part
            title={`From ${APPSERVICE.search}`}
            said={rec?.search ? `Found by ${decode(rec.search)}` : "Found by a search"}
          >
            <p>{facts.join(" · ")}</p>
          </Part>
        </div>
      ) : null}
    </>
  );
}

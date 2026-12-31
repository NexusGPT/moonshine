/* The ways to reach a person, each a link: write, call, open the profile. One the app does not hold stands pale. */
import type { App, Person } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { webLink } from "../dom.ts";
import { refusedNow } from "../do-not-write.ts";
import { network } from "./columns.ts";
import { noContact } from "./members.ts";
import "./reach.css";

export function waysOf(K: App, p: Person | undefined) {
  const c = p?.contact ?? {},
    stop = !!p && (noContact(K, p) || refusedNow(p)),
    mail = c.workEmail || c.personalEmails?.[0] || c.emails?.[0] || "",
    phone = c.mobilePhone || c.phones?.[0] || "";
  return [
    { icon: "mail", name: "Email", said: mail, href: mail && !stop ? `mailto:${mail}` : "" },
    { icon: "phone", name: "Phone", said: phone, href: phone && !stop ? `tel:${phone.replace(/\s/g, "")}` : "" },
    { icon: "linkedin", name: network(), said: network(), href: webLink(p?.linkedin) }
  ];
}

export function Reach({ K, p }: { K: App; p: Person | undefined }) {
  return (
    <span className="pp-reach">
      {waysOf(K, p).map(w =>
        w.href ? (
          <a
            key={w.icon}
            href={w.href}
            aria-label={`${w.name}${w.said === w.name ? "" : `: ${w.said}`}`}
            data-tip={w.icon === "linkedin" ? `Open the ${w.name} profile` : w.said}
            {...(w.icon === "linkedin" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            onClick={e => e.stopPropagation()}
          >
            <Icon name={w.icon} />
          </a>
        ) : (
          <span
            key={w.icon}
            className="off"
            data-tip={w.said && w.said !== w.name ? "Do not contact" : `No ${w.name.toLowerCase()}`}
          >
            <Icon name={w.icon} />
          </span>
        )
      )}
    </span>
  );
}

/* The app's people the CRM did not bring and who share an address with someone of its copy: each is that person. The server compares them
   (POST /api/v3/copy/doubles/check). Whoever was saved to the CRM from here is linked too, with no address as well. Read by the People page
   (people/doubles.ts), by the marks beside a name (contact-marks.ts), and by every page that says who is in the CRM (recordKey). */
import type { App, Person } from "../../../src/screen-types.ts";
import { O01COPY } from "./copy.ts";
import { isFromFile } from "./copy-ids.ts";

type Link = { id: string };
export const LINKS: {
  /** the record of the CRM, by the id of the app's person */
  of: Map<string, Link>;
  /** counts the times they changed */
  v: number;
  /** whom the last answer was about; "" has them compared again */
  key: string;
} = { of: new Map(), v: 0, key: "" };

/** The key in the copy of their record in the CRM; "" when the CRM does not have them. It is their own, or the one they are linked to, as
    when a colleague just saved them. Someone of an imported file has a key too, and is in no CRM. */
export const recordKey = (p: Pick<Person, "id" | "bo">) =>
  [p.bo?.id, LINKS.of.get(p.id)?.id].map(id => String(id ?? "")).find(id => id && !isFromFile(id)) ?? "";

/** Somebody who was just saved is their record at once: comparing everybody again takes a question for each few hundred people. Whoever has
    a record of their own is never compared. */
export function linkNow(p: Person, key: string) {
  if (p.bo?.id && !isFromFile(p.bo.id)) return;
  LINKS.of = new Map(LINKS.of).set(p.id, { id: key });
  LINKS.v++;
}

export const askDoubles = async (route: string, body: { [key: string]: unknown }) => {
  const r = await fetch(`/api/v3/copy/doubles${route}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }).catch(() => null),
    j = await r?.json().catch(() => null);
  return { status: r?.status ?? 0, j: r?.status === 200 && j?.available !== false ? j : null };
};
/** The e-mails people are compared by: those of their contact. */
export const mailsOf = (p: Person) => {
  const c = p.contact || {},
    all = [c.email, c.workEmail, ...(c.personalEmails || []), c.recommendedPersonalEmail];
  for (const e of c.emails || []) all.push(e?.address);
  return [...new Set(all.flatMap(x => (typeof x === "string" && x.trim() ? [x.trim()] : [])))].slice(0, 10);
};
/** whoever the CRM did not bring: somebody of an imported file has a line of the copy, and may be in the CRM too */
export const outside = (K: App) => K.P.filter(p => p?.id && (!p.bo?.id || isFromFile(p.bo.id)));
export const keyOf = (people: Person[]) => people.map(p => p.id).join("|");

let reading: Promise<boolean> | null = null;
/** compares them once, until who they are changes; false when the server did not answer */
export function readLinks(K: App): Promise<boolean> {
  /* who they are may have changed since that question went out */
  if (reading) return reading.then(() => readLinks(K));
  const people = outside(K),
    key = keyOf(people);
  if (O01COPY.mode !== "real" || key === LINKS.key) return Promise.resolve(true);
  LINKS.key = key;
  reading = read(people, key).finally(() => {
    reading = null;
  });
  /* somebody was saved while the question was on its way: the answer does not know them */
  return reading.then(ok => (LINKS.key === key ? ok : readLinks(K)));
}
async function read(people: Person[], key: string) {
  const links = new Map<string, Link>();
  for (let i = 0; i < people.length; i += 200) {
    const { j } = await askDoubles("/check", {
      people: people.slice(i, i + 200).map(p => ({
        ref: String(p.id).slice(0, 80),
        name: String(p.name || "").slice(0, 200),
        linkedin: String(p.linkedin || "").slice(0, 500),
        mails: mailsOf(p),
        employer: String(p.positions?.[0]?.company || "").slice(0, 200)
      }))
    });
    if (!j) return false;
    for (const x of j.results || []) if (x.links?.[0]) links.set(x.ref, x.links[0]);
  }
  if (LINKS.key !== key) return true;
  LINKS.of = links;
  LINKS.v++;
  return true;
}

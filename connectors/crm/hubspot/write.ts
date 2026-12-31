/* Saves a person to HubSpot (writeCandidate of the contract): looks for them, then makes one contact. A contact that is there is never
   changed.
     by LinkedIn address   POST /crm/objects/<v>/contacts/search { filterGroups, properties, limit, after }, which only reads
     by e-mail             GET /crm/objects/<v>/contacts/<e-mail>?idProperty=email. Not by search, which knows a new contact only later
     a new contact         POST /crm/objects/<v>/contacts { properties } */

import type { z } from "zod";
import type contract from "../../../server/connectors/contracts/crm.ts";
import { codeOf, ConnectorError } from "../../../server/connectors/errors.ts";
import type { Hs, Mark, Names } from "./index.ts";

type Candidate = z.output<typeof contract.functions.writeCandidate.input>;
type Written = z.output<typeof contract.functions.writeCandidate.output>;
export type Call = (
  method: string,
  route: string,
  given: { query?: { [name: string]: string | undefined }; body?: object; mark?: Mark; scope: string }
) => Promise<Hs>;

/** The fields of the page, each with the setting that names its property. */
const FIELDS = {
  first: "person_first_name",
  last: "person_last_name",
  title: "person_job_title",
  company: "person_company",
  town: "person_city",
  country: "person_country",
  email: "person_email",
  linkedin: "person_linkedin"
};
/** The one e-mail property HubSpot keeps unique, and reads a contact by. */
const UNIQUE_EMAIL = "email";
const PAGE = 100;

/** What tells two LinkedIn addresses apart: the part after /in/, decoded, in small letters. Null for any other text. */
function handleOf(address: string | null | undefined) {
  const handle = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(address ?? "")?.[1];
  if (!handle) return null;
  try {
    /* an accent is one letter, or a letter and its mark: the same text */
    return decodeURIComponent(handle).normalize("NFC").toLowerCase();
  } catch {
    return handle.toLowerCase();
  }
}

export function hubspotWriter({
  call,
  names: N,
  contacts,
  readScope,
  writeScope
}: {
  call: Call;
  names: Names;
  /** the address of the contacts */
  contacts: string;
  readScope: string;
  writeScope: string;
}) {
  const used = Object.entries(FIELDS).filter(([, setting]) => N[setting]);

  /** The search answers addresses that only begin the same too, so each is compared whole, to the last page. */
  async function byAddress(address: string | undefined) {
    const handle = handleOf(address),
      property = String(N.person_linkedin);
    if (!handle || !property) return null;
    /* HubSpot holds an accent as it was typed or pasted: as itself, or percent-encoded */
    const filterGroups = [...new Set([handle, encodeURIComponent(handle)])].map(value => ({
      filters: [{ propertyName: property, operator: "CONTAINS_TOKEN", value }]
    }));
    let after: string | undefined;
    do {
      const { results = [], paging } = await call("POST", `${contacts}/search`, {
        body: { filterGroups, properties: [property], limit: PAGE, after },
        mark: { query: handle, after },
        scope: readScope
      });
      const found = results.find(c => handleOf(c.properties?.[property]) === handle);
      if (found?.id) return String(found.id);
      after = paging?.next?.after;
    } while (after);
    return null;
  }
  /** The first contact with one of these e-mails. HubSpot also answers by an additional e-mail of a contact. */
  async function byEmail(emails: string[]) {
    if (N.person_email !== UNIQUE_EMAIL) return null;
    for (const email of emails)
      try {
        const { id } = await call("GET", `${contacts}/${encodeURIComponent(email)}`, {
          query: { idProperty: UNIQUE_EMAIL },
          scope: readScope
        });
        if (id) return String(id);
      } catch (e) {
        if (codeOf(e) !== "not-found") throw e;
      }
    return null;
  }

  return {
    fields: used.map(([field]) => field),
    async write({ name, linkedin, emails, fields }: Candidate): Promise<Written> {
      const written = fields.email ? [fields.email] : [];
      let there: string | null;
      try {
        there = (await byAddress(linkedin ?? fields.linkedin)) ?? (await byEmail(emails ?? written));
      } catch (e) {
        /* the page says that nothing was written: it must not say that they may have been saved */
        if (e instanceof ConnectorError) e.notSent = true;
        throw e;
      }
      if (there) return { crmId: there, created: false };
      const [first, ...rest] = name.split(/\s+/);
      const values: { [field: string]: string } =
        fields.first || fields.last ? fields : { ...fields, first, last: rest.join(" ") };
      const properties = Object.fromEntries(
        used.flatMap(([field, setting]) => (values[field] ? [[N[setting], values[field]]] : []))
      );
      let made: Hs;
      try {
        made = await call("POST", contacts, { body: { properties }, scope: writeScope });
      } catch (e) {
        /* somebody may have made a contact with this e-mail since the look: HubSpot takes no second one */
        const theirs = codeOf(e) === "invalid" ? await byEmail(written).catch(() => null) : null;
        if (theirs) return { crmId: theirs, created: false };
        throw e;
      }
      if (!made.id) throw new ConnectorError("unavailable", "HubSpot answered without the number of the contact");
      return { crmId: String(made.id), created: true };
    }
  };
}

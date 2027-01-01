/* Saves a person to BoondManager (writeCandidate of the contract): looks for them, then makes one candidate. A record that is there is
   never changed.

   BoondManager keeps an agency's candidates and its consultants (its "resources") apart, so both are searched: by the full name, then by
   each e-mail. Its reference promises neither an exact match nor a check for duplicates, and no search by LinkedIn address, so the
   whole LinkedIn address and the whole e-mails of each row are compared here.

   A candidate is answered by the number alone; a consultant as "resource-<number>", which the copy can hold as a person's key. */

import type { z } from "zod";
import type contract from "../../../../server/connectors/contracts/crm.ts";
import { ConnectorError } from "../../../../server/connectors/errors.ts";
import { handleOf } from "../../../_lib/linkedin.ts";
import { asText, isRecord, records } from "../../../_lib/outside.ts";
import type { Json } from "./call.ts";

type Candidate = z.output<typeof contract.functions.writeCandidate.input>;
type Written = z.output<typeof contract.functions.writeCandidate.output>;
/** One action of BoondManager, by either way. */
export type Ask = (action: string, input: { [name: string]: unknown }) => Promise<{ data: Json }>;

/** The fields of the page BoondManager takes for a candidate. It has none for a title or a company, and its countries are a list of its own. */
export const WRITE_FIELDS = ["first", "last", "email", "town", "linkedin"] as const;

const ROWS = 500;
const KINDS = [
  { search: "searchCandidates", idOf: (id: string) => id },
  { search: "searchResources", idOf: (id: string) => `resource-${id}` }
];
/** The address without what a page adds after the profile: BoondManager takes 250 characters, and refuses the person with a longer one. */
const profileOf = (address: string) => address.replace(/[?#].*$/, "");
const flat = (mail: unknown) => (asText(mail) ?? "").trim().toLowerCase();

export function boondWriter({ ask }: { ask: Ask }) {
  /** The first record these words find that is this person. */
  async function find(words: { keywords: string; keywordsType: string }, handles: string[], mails: string[]) {
    const same = ({ attributes }: Record<string, unknown>) => {
      const a = isRecord(attributes) ? attributes : {};
      return (
        records(a.socialNetworks).some(s => handles.includes(handleOf(asText(s.url)) ?? "")) ||
        [a.email1, a.email2, a.email3].some(m => mails.includes(flat(m)))
      );
    };
    for (const { search, idOf } of KINDS) {
      const { data } = await ask(search, { ...words, page: 1, maxResults: ROWS });
      const id = asText(records(data).find(same)?.id);
      if (id) return idOf(id);
    }
    return null;
  }

  return async function write({ name, linkedin, emails, fields }: Candidate): Promise<Written> {
    const [start, ...rest] = name.split(/\s+/);
    const { first = "", last = "" } = fields.first || fields.last ? fields : { first: start, last: rest.join(" ") };
    if (!first || !last) throw new ConnectorError("invalid", "BoondManager needs a first and a last name");
    /* what the app knows them by, and what the recruiter typed: either may be the one BoondManager has */
    const handles = [linkedin, fields.linkedin].flatMap(address => handleOf(address) ?? []),
      mails = [...new Set([fields.email, ...(emails ?? [])].map(flat).filter(Boolean))];
    /* # parts the two names in a search of BoondManager */
    const [firstWord, lastWord] = [first, last].map(v => v.replaceAll("#", ""));
    try {
      let there = await find({ keywords: `${lastWord}#${firstWord}`, keywordsType: "fullName" }, handles, mails);
      for (const mail of mails) there ??= await find({ keywords: mail, keywordsType: "emails" }, handles, mails);
      if (there) return { crmId: there, created: false };
    } catch (e) {
      /* the page says that nothing was written: it must not say that they may have been saved */
      if (e instanceof ConnectorError) e.notSent = true;
      throw e;
    }
    const { data } = await ask("createCandidate", {
      data: {
        type: "candidate",
        attributes: {
          firstName: first,
          lastName: last,
          ...(fields.email ? { email1: fields.email } : {}),
          ...(fields.town ? { town: fields.town } : {}),
          ...(fields.linkedin ? { socialNetworks: [{ network: "linkedin", url: profileOf(fields.linkedin) }] } : {})
        }
      }
    });
    const id = asText(isRecord(data) ? data.id : undefined);
    if (!id) throw new ConnectorError("unavailable", "BoondManager answered without the number of the candidate");
    return { crmId: id, created: true };
  };
}

/* What the numbers of a state mean in the BoondManager of one agency. Each agency names its own states there (its dictionary,
   setting.state), so a number means nothing before its list is read: 5 is "Do not contact" in one and a favourite in another.

     open              the opportunity states marked active, or the setting open_states
     do not contact    the candidate states whose name says so, or the setting do_not_contact_states
   (connector_settings.crm.boond; numbers, comma separated). The dictionary does not say which state is won and which is lost.

   An installation whose Nexus ids are on the server keeps the codes it was written for: SERVER_CODES. */

import { z } from "zod";
import { ConnectorError } from "../../../../server/connectors/errors.ts";
import { bool, str } from "../../../_lib/outside.ts";
import { callCrm } from "./call.ts";
import type { Run } from "./direct.ts";

export type Codes = {
  open: readonly number[];
  won: readonly number[];
  lost: readonly number[];
  /** null: no state of this agency says it, so nobody's mark is known */
  doNotContact: readonly number[] | null;
};
/** The settings of the connector, by setting name. */
export type Own = { [name: string]: string | number | boolean | undefined };

export const SERVER_CODES: Codes = Object.freeze({ open: [0, 5], won: [1], lost: [2], doNotContact: [5] });

const KEEP_MS = 10 * 60 * 1000;
const SAYS_NO = ["do not contact", "ne pas contacter", "ne plus contacter"];

const states = z.array(z.object({ id: z.coerce.number().int(), value: str, active: bool }));
const dictionary = z.object({
  setting: z.object({ state: z.object({ opportunity: states, candidate: states }) })
});

/** Small letters, no accents, one space between words. */
const plain = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");
/** The numbers of a setting, or null when it names none. A number the agency's list does not hold is a mistake, and an open state that
    does not exist would close every need. */
function numbersOf(own: Own, setting: string, known: { id: number }[]): number[] | null {
  const given = String(own[setting] ?? "")
    .split(",")
    .map(v => v.trim())
    .filter(Boolean);
  if (!given.every(v => /^\d+$/.test(v) && known.some(s => s.id === Number(v))))
    throw Object.assign(
      new ConnectorError("invalid", `the setting ${setting} names a state that BoondManager does not have`),
      { mark: "states-setting" }
    );
  return given.length ? given.map(Number) : null;
}

export function codesFrom(answer: unknown, own: Own): Codes {
  const read = dictionary.safeParse(answer);
  if (!read.success) throw new ConnectorError("invalid", "BoondManager's dictionary does not hold the states");
  const { opportunity, candidate } = read.data.setting.state;
  const no = candidate.filter(s => SAYS_NO.some(words => plain(s.value ?? "").includes(words))).map(s => s.id);
  return {
    open: numbersOf(own, "open_states", opportunity) ?? opportunity.filter(s => s.active === true).map(s => s.id),
    won: [],
    lost: [],
    doNotContact: numbersOf(own, "do_not_contact_states", candidate) ?? (no.length ? no : null)
  };
}

/** The codes of the agency behind `execute`, read once and kept. first: this is the first page of a list, where an old answer is asked
    again; never between two pages, as a copy keeps to its end what it began with. */
export function agencyCodes({ execute, own, now }: { execute: Run; own: Own; now: () => Date }) {
  let kept: { since: number; codes: Promise<Codes> } | null = null;
  return async (first = false): Promise<Codes> => {
    const at = now().getTime();
    if (!kept || (first && at - kept.since > KEEP_MS))
      kept = {
        since: at,
        codes: callCrm({ execute }, "getApplicationDictionary", {}).then(a => codesFrom(a.data, own))
      };
    const asked = kept;
    try {
      return await asked.codes;
    } catch (e) {
      if (kept === asked) kept = null;
      throw e;
    }
  };
}

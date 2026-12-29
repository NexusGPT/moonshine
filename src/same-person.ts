/* Two records of one person that share no address, as a CRM and a people search often have them: the same name at the same employer today.
   The finder of duplicates asks a recruiter about such a pair (server/app/crm-copy/doubles.ts), and nothing is linked before the answer.
   Until then a need shows them once: its page and the server (server/app/found/known.ts) tell them by this. */
import { employerKey, wordsOf } from "./at-client.ts";

/** One key for each employer of today; none for somebody with no full name or no employer. */
export function looksOf(name: string | null | undefined, employers: readonly (string | null)[]): string[] {
  const words = wordsOf(name ?? "");
  if (words.length < 2) return [];
  const who = words.sort().join(" ");
  return employers.flatMap(e => (e && employerKey(e) ? [`${who} | ${employerKey(e)}`] : []));
}

/* Whether somebody works at a client now: one reading for the Team screen, which lists who is ruled out, and for the server, which
   sends nothing to them (server/app/rules/own-clients.ts). */

type Employed = { positions?: readonly ({ company?: unknown; to?: unknown } | null)[] | null; current?: unknown };
const text = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
/* how a post somebody still holds may end, by where the record came from */
const STILL = ["", "now", "today", "present"];
/** The employers a person has not left; of somebody with no employer on record, the one line that says what they do now. */
export function employersNow({ positions, current }: Employed): string[] {
  const all = (positions ?? []).filter(x => text(x?.company));
  return (
    all.length ? all.filter(x => STILL.includes(String(x?.to ?? "").toLowerCase())).map(x => x?.company) : [current]
  ).filter(text);
}

const QUOTE = /[.*+?^${}()|[\]\\]/g;
/** The first of these clients somebody with these employers works at: its name stands as whole words in the name of one ("Brivane" in
    "Brivane Ghent", not in "Brivanell"). */
export const clientOf = (employers: readonly string[], clients: readonly unknown[]): string | undefined =>
  clients.filter(text).find(c => {
    const name = c.trim().replace(QUOTE, "\\$&");
    return employers.some(e => new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "iu").test(e));
  });

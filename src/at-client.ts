/* Whether somebody works at a client now: one reading for the Team screen, which lists who is ruled out, and for the server, which
   sends nothing to them (server/app/rules/own-clients.ts). */

type Employed = { positions?: readonly ({ company?: unknown; to?: unknown } | null)[] | null; current?: unknown };
/** What a need with no client is stored with, so it is no company. */
export const NO_CLIENT = "No client";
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

const LEGAL_FORMS = new Set([
  "sa",
  "nv",
  "bv",
  "sas",
  "sarl",
  "srl",
  "gmbh",
  "ag",
  "inc",
  "llc",
  "ltd",
  "plc",
  "corp",
  "co",
  "cv"
]);
/** The words of a name with no case and no accent. */
export const wordsOf = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
/** The name of a company with no case, no accent, no dot and no legal form at its end, or null. */
export function employerKey(s: string) {
  const w = wordsOf(s.replaceAll(".", ""));
  while (w.length > 1 && LEGAL_FORMS.has(w[w.length - 1])) w.pop();
  return w.length ? w.join(" ") : null;
}
/* a dot stands inside a word ("S.A." is "SA") or between two ("Brivane.io" is at "Brivane"): a name is read both ways */
const readings = (s: string) => [s.replaceAll(".", ""), s.replaceAll(".", " ")];
/** The first of these clients somebody with these employers works at: its name, with no legal form, stands as whole words in the name of
    one ("Brivane" in "Brivane Ghent", not in "Brivanell"). */
export const clientOf = (employers: readonly string[], clients: readonly unknown[]): string | undefined => {
  const at = employers.flatMap(readings).map(e => ` ${wordsOf(e).join(" ")} `);
  return clients.filter(text).find(c =>
    readings(c).some(r => {
      const name = employerKey(r);
      return name && at.some(e => e.includes(` ${name} `));
    })
  );
};

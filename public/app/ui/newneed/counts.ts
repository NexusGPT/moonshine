/* How many people match the search of a new need, and the request it is asked with. A count is a number only and spends nothing. */
import { copyAsk } from "../crm-copy.ts";
import { nothingConnected, notReady } from "../not-connected.ts";
import type { askedOf } from "../search-asked.ts";
import { notAsked, pdlBody } from "../searches/body.ts";
import { plural } from "../words.ts";
import { fieldsOf, required, wordsOf, type Fields } from "./search.ts";
import { S, draw, real } from "./state.ts";

/** no service to run a search on: what stands in the place of what would run or count it */
export const noSource = () => (real() && notReady("crm") ? nothingConnected("people-search") : null);

/** SAMPLE: the invented count of the invented search */
export const SAMPLE = { people: 1240, crm: 93 };

const likeOf = (fields: Fields, at: number | null, place: string) => ({
  crit: Object.entries(fields).map(([id, v]) => ({
    id,
    l: id,
    ic: "",
    inc: v.inc,
    exc: v.exc ?? [],
    range: v.range ? [v.range.min, v.range.max] : null
  })),
  /* a person needs a word of every group, as the step Criteria shows them */
  kg: fields.key?.groups ?? null,
  when: { lang: fields.lang?.when ?? "any" },
  ...(at == null ? {} : { at }),
  needPlace: place
});
/** the one request of these fields, for a count and for a run: the Searches screen's own, so the need's place comes in the same way, and
    a place or a language the people search does not take is left out the same way (N.out names it) */
export const bodyOf = (fields: Fields, at: number | null, place: string) => pdlBody(likeOf(fields, at, place));
export async function countPeople(fields: Fields, place = S.place ?? ""): Promise<{ n: number | null; why: string }> {
  if (notReady("people-search")) return { n: null, why: "No people search is connected" };
  try {
    const r = await fetch("/api/v3/people-search/count", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ criteria: bodyOf(fields, null, place).criteria })
    });
    const a = r.ok ? await r.json() : null;
    if (a?.total != null && Number.isFinite(Number(a.total))) return { n: Number(a.total), why: "" };
    return { n: null, why: a?.why || "The people search gave no count" };
  } catch {
    return { n: null, why: "The people search did not answer" };
  }
}
/** how many people of the app's copy of the CRM have the first words of the search; null when nobody counted them */
export async function countCrm(words: string): Promise<number | null> {
  if (!words) return null;
  const { available, total } = await copyAsk("POST", "/people", { kind: "candidate", q: words, limit: 0 });
  return available === true && typeof total === "number" ? total : null;
}

/** what is said of that count once the search ran: a search the people search answers never asks the CRM */
export function crmSaid(n: number | null, asked: ReturnType<typeof askedOf>) {
  if (n == null) return "The CRM was not counted for this search.";
  if (asked === "crm") return `${plural(n, "person", "people")} found in the CRM.`;
  if (!n) return "Nobody in the CRM has these words.";
  return `${plural(n, "person", "people")} in the CRM ${n === 1 ? "has" : "have"} these words too. This search did not ask the CRM.`;
}

type Counts = { people: number | null; crm: number | null; busy: boolean; why: string; out: string[] };
export const N: Counts = { people: 0, crm: null, busy: false, why: "", out: [] };
let sig = "",
  timer: ReturnType<typeof setTimeout> | undefined;
/** counts again 0.4 s after the last change of the search; the answer for an older search is dropped */
export function recount() {
  const fields = S.srch ? fieldsOf(S.srch) : {};
  N.out = notAsked(likeOf(fields, null, S.place ?? ""));
  if (!real()) {
    const some = S.srch ? SAMPLE : { people: 0, crm: 0 };
    return void Object.assign(N, some);
  }
  const words = S.srch
      ? required(S.srch)
          .map(g => wordsOf(g)[0]?.word)
          .filter(Boolean)
          .slice(0, 3)
          .join(" ")
      : "",
    now = JSON.stringify([fields, words, notReady("people-search")]);
  if (now === sig) return;
  sig = now;
  clearTimeout(timer);
  if (!Object.keys(fields).length) return void Object.assign(N, { people: 0, crm: null, busy: false, why: "" });
  N.busy = true;
  timer = setTimeout(async () => {
    const [people, crm] = await Promise.all([countPeople(fields), countCrm(words)]);
    if (sig !== now) return;
    Object.assign(N, { people: people.n, crm, busy: false, why: people.why });
    draw();
  }, 400);
}

/* A person inside the open need: who is on the page, the way back to its people, and the passages marked in the profile. */
import type { App, Person } from "../../../../src/screen-types.ts";
import { data, idx, isReal } from "../people/members.ts";
import { personAt } from "../person/address.ts";
import { O01NEEDPPL, O01NEEDPAGE as P } from "../screen-need.ts";
import { quoteOf } from "./marks.ts";

export const S: {
  /** the criterion whose passages are marked */
  pick: string | null;
  /** where the person stood before they left the list (skipped) */
  at: number;
} = { pick: null, at: 0 };

/** the people of the open need in the order of their score, the skipped ones left out */
export const people = (K: App) => {
  const { open } = data(K);
  return open ? O01NEEDPPL.of(open).people : [];
};

/** the person the address names; without one its state says who */
export function personOf(K: App): Person | null {
  if (!data(K).open) return null;
  const given = personAt(K, K.arg("p"));
  if (given) return given;
  const list = people(K),
    first = list.find(p => p === K.P[3]) ?? list[0],
    state = K.state();
  if (state === "crm" && !isReal(K)) return list[1] ?? first;
  if (state === "next") return list[list.indexOf(first) + 1] ?? first;
  return first ?? null;
}

/** the words of the profile the reading of a criterion rests on */
export function quoteFor(K: App, p: Person, id: string | null) {
  const { model } = data(K),
    c = model.crit.find(x => x.id === id),
    r = c && model.read(p, c);
  return !r || r.pending || r.status === "not_stated" ? null : quoteOf(r.ev);
}
export function pick(K: App, id: string | null) {
  S.pick = S.pick === id ? null : id;
  K.redraw();
}

export function back(K: App, p: Person) {
  if (P.Q.person != null) P.Q.person = idx(K, p);
  K.go("o01-need");
}

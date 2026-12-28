/* A person in an address, by their own id: a place in the list moves as soon as a colleague's search adds people, and a reload, a
   bookmark or a link sent to a colleague would open someone else. */
import type { App, Person } from "../../../../src/screen-types.ts";

export const addressOf = (p: Pick<Person, "id">) => `p=${encodeURIComponent(p.id)}`;
/** the person an address names; a number is a place in the list, as the sample's addresses and older links have it */
export const personAt = (K: Pick<App, "P">, asked: string | null): Person | null =>
  asked ? (K.P.find(p => String(p.id) === asked) ?? K.P[Number(asked)] ?? null) : null;

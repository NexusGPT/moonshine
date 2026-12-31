/* The walk of the person panel over the list of a need: the order as it stood when the panel opened, and who already has a verdict. */

import { APP } from "../../_kit/app.ts";
import { isMaybe } from "../person/view/maybe.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";

/** the order the panel walks: kept from its opening, taken anew when the person is not in it */
export function walkOrder(): number[] {
  const { Q } = P;
  if (Q.person == null) return P.order();
  if (!Q.walk?.includes(Q.person)) Q.walk = P.order();
  return Q.walk;
}
/** a person who already has a yes, a no or a maybe on the open need */
export function judged(i: number) {
  const p = APP.P[i],
    X = P.data(APP);
  return !!p && (!!P.skipped(p) || isMaybe(p, X.needs.indexOf(X.open)) || P.stepOf(p) >= 1);
}
export function stepPerson(by: number) {
  const ids = walkOrder(),
    i = ids.findIndex(x => x === P.Q.person);
  if (!ids.length) return;
  P.Q.person = ids[Math.max(0, Math.min(ids.length - 1, i + by))];
  P.T.state.foc = P.Q.person;
  P.again(APP);
}

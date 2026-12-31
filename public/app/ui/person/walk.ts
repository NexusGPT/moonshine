/* The people a person is walked through, by the lines of the list they came from: those of the need when the page was opened inside
   it (view o01-profile), else the lines of People in their order, the same as the panel beside the list counts. J and K, the arrows
   of the page and the answer "no" go on along it. */
import type { App, Person } from "../../../../src/screen-types.ts";
import { personOf } from "../people/actions.ts";
import { byRecord } from "../people/copy.ts";
import { here, page, placeOf } from "../people/members.ts";
import { order } from "../people/state.ts";
import { people } from "../profile/state.ts";
import { O01NEEDPAGE } from "../screen-need.ts";
import type { Id } from "../table/model.ts";
import { addressOf } from "./address.ts";

/** the page is the one of a person inside the open need */
export const inNeed = () => globalThis.document?.body.dataset.cur === "o01-profile";
const view = () => (inNeed() ? "o01-profile" : "o01-person");

const lines = (K: App): Id[] => {
  if (inNeed()) {
    const shown = O01NEEDPAGE.order();
    return shown.length ? shown : people(K).map(p => K.idx(p));
  }
  /* a page opened by its address has no People table yet: the app's own list, in its order */
  const shown = page.T ? order() : [];
  return shown.length ? shown : here(K).map(p => K.idx(p));
};
/** the person of a line, when the app holds them */
const held = (K: App, id: Id) => (String(id).includes(":") ? byRecord(K).get(String(id)) : K.P[placeOf(id)]);

/** where a person stands: the lines, and the place of theirs, -1 when they are on none */
export function standing(K: App, p: Person) {
  const ids = lines(K);
  return { ids, at: ids.findIndex(id => held(K, id) === p) };
}

/** goes to the person before or after; false when there is none */
export function walk(K: App, p: Person, by: number) {
  const { ids, at } = standing(K, p),
    id = at < 0 ? undefined : ids[at + by];
  /* a line only the CRM holds joins the app as it does when its panel opens */
  const next = id === undefined ? null : (held(K, id) ?? personOf(K, String(id)));
  if (!next) return false;
  K.go(view(), addressOf(next));
  K.toast(`${by > 0 ? "Next" : "Previous"} person: ${at + by + 1} of ${ids.length}`);
  return true;
}

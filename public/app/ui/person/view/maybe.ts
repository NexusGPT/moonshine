/* "Maybe", between yes and no: the person stays in the need to be reviewed again. A mark on their record in that need. */
import type { App, Person, PersonNeedRecord } from "../../../../../src/screen-types.ts";
import { data } from "../../people/members.ts";
import { lastOfList } from "./kept.ts";

export const isMaybe = (p: Person, need: number) => !!p.pf?.[String(need)]?.maybe;

const blank = (): PersonNeedRecord => ({
  st: null,
  out: false,
  seq: null,
  bo: false,
  draft: null,
  notes: [],
  sent: [],
  act: []
});

export function setMaybe(K: App, p: Person, need: number, on: boolean) {
  if (isMaybe(p, need) === on) return;
  p.pf ??= {};
  const at = String(need);
  p.pf[at] ??= blank();
  const r = p.pf[at];
  r.maybe = on;
  data(K).save("data");
  K.redraw();
}
/** sets or takes the mark off, and offers the way back */
export function toggleMaybe(K: App, p: Person, need: number, moved?: () => (() => void) | undefined) {
  const on = !isMaybe(p, need);
  setMaybe(K, p, need, on);
  const back = on ? moved?.() : undefined;
  K.toast(lastOfList(on ? `${K.first(p)}: maybe, to review again` : "Maybe taken off"), () => {
    setMaybe(K, p, need, !on);
    back?.();
  });
}

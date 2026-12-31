/* The assessment criteria of a new need as the person changes them: added, renamed, made a must-have, weighed, removed and brought back. */
import type { NewNeedCriterion } from "../../../../src/screen-types-answers.ts";
import { APP } from "../../_kit/app.ts";
import type { Kind9 } from "../criteria/assess-types.ts";
import { type Host, openList, W } from "../criteria/window.ts";
import { again, draw, S } from "./state.ts";
import { even, weigh } from "./weights.ts";

const touched = (c: NewNeedCriterion) => {
  if (c.drafted) S.dtouch = true;
  S.wby = "hand";
};
export function setWeight(c: NewNeedCriterion, to: number) {
  weigh(c.id, to);
  touched(c);
  again();
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** it can be brought back for six seconds */
export function remove(c: NewNeedCriterion) {
  const undo = { c, at: S.ac.indexOf(c), w: { ...S.w } };
  if (undo.at < 0) return;
  touched(c);
  S.undo = undo;
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (S.undo !== undo) return;
    S.undo = null;
    draw();
  }, 6000);
  S.ac = S.ac.filter(x => x !== c);
  delete S.w[c.id];
  even();
  again();
}
export function undo() {
  const u = S.undo;
  if (!u) return;
  S.undo = null;
  S.ac.splice(Math.min(u.at, S.ac.length), 0, u.c);
  S.w = { ...u.w };
  even();
  APP.toast(`${u.c.name} is back`);
  again();
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const host: Host = {
  redraw: draw,
  many: true,
  add({ name, desc, must, w }, saved) {
    if (S.ac.some(c => same(c.name, name))) return `Already in the list: ${name}.`;
    if (wanted === "must") must = true;
    let k = 1;
    while (S.ac.some(c => c.id === `w${k}`)) k++;
    const id = `w${k}`;
    const priority = !must && (wanted === "important" || wanted === "nice") ? wanted : undefined;
    S.ac.push({ id, name, must, def: desc || name, isNew: true, ...(priority ? { priority } : {}) });
    /* a ready one is added without a weight chosen: it gets an equal share */
    const share = saved ? 100 / S.ac.filter(c => !c.must).length : Math.max(5, Math.min(80, w));
    if (!must) weigh(id, share);
    Object.assign(S, { wby: "hand", wline: "" });
    again();
    return "";
  },
  remove(id) {
    const c = S.ac.find(x => x.id === id);
    if (c) remove(c);
  }
};
/* the group whose "+" opened the window: what it adds goes there */
let wanted: Kind9 | undefined;
export const add = (kind?: Kind9) => {
  wanted = kind;
  openList(host);
};
export const adding = () => W.on?.host === host;

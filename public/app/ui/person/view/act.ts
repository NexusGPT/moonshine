/* What is done to a person in one need: a yes or a no with its reason, a step. The pages of a need read the open need, so it is opened
   first. */
import type { App, Person } from "../../../../../src/screen-types.ts";
import { judged } from "../../need/walk.ts";
import { data, Q, steps } from "../../people/members.ts";
import { keep, log } from "../../profile/actions.ts";
import { openAsk } from "../../reason/ask.tsx";
import { O01REASON } from "../../reason.ts";
import { O01NEEDPPL } from "../../screen-need.ts";
import { APPWORDS } from "../../words.ts";
import { addressOf } from "../address.ts";
import { inNeed, standing } from "../walk.ts";
import { lastOfList } from "./kept.ts";
import type { NeedRow } from "./model.ts";

function open(K: App, row: NeedRow) {
  const X = data(K);
  if (X.open?.i === row.n) return;
  X.ui.open = row.n;
  X.open = row.need;
  X.save("ui");
}
function setStep(K: App, p: Person, to: number, reason?: Parameters<typeof O01NEEDPPL.set>[2]) {
  O01NEEDPPL.set(p, to, reason);
  keep(K, p, r => {
    r.out = false;
    r.st = null;
  });
  p.skipped = to < 0;
  if (to >= 1 && !p.kept) {
    p.kept = true;
    p.stage ||= APPWORDS.KEY.sourced;
  }
  log(K, p, to < 0 ? "minus" : "check", to < 0 ? "Skipped" : `Status changed to ${steps()[to]}`, "By you");
  const mark = p.pf?.[String(data(K).open.i)];
  if (mark) mark.maybe = false;
  Q.M = null;
}
/** goes on once a person is decided, and hands back the way to them */
export type Moved = () => (() => void) | undefined;

/** what a decision changes of a person in a need, so that "Undo" can put it back */
export function before(K: App, p: Person, row: NeedRow) {
  const at = String(row.n),
    kept = p.pf?.[at] && structuredClone(p.pf[at]),
    flags = { skipped: p.skipped, kept: p.kept, stage: p.stage },
    step = steps().indexOf(row.step);
  return () => {
    open(K, row);
    O01NEEDPPL.set(p, step);
    Object.assign(p, flags);
    if (p.pf && kept) p.pf[at] = kept;
    else if (p.pf) delete p.pf[at];
    data(K).save("data");
    Q.M = null;
  };
}
/** says what was done to whom; "Undo" puts it back and returns to them */
export function said(K: App, words: string, undo: () => void, back?: () => void) {
  K.toast(lastOfList(words), () => {
    undo();
    back?.();
    K.redraw();
  });
}
/** yes moves them one step on, no takes them out of the need; both ask why where the need asks why */
export async function decide(K: App, p: Person, row: NeedRow, kind: "yes" | "no", moved?: Moved) {
  open(K, row);
  const undo = before(K, p, row);
  const at = steps().indexOf(row.step),
    to = kind === "no" ? -1 : Math.min(steps().length - 1, Math.max(0, at) + 1);
  /* a second yes does nothing: a later step is set by its own act, the status of the person (changeStep) */
  if (kind === "yes" && at >= 1) return K.toast(`${K.first(p)} is already ${steps()[at]}`);
  /* inside a need a no goes on to the next of its people without a verdict, named before this one leaves the list */
  const list = inNeed() && kind === "no" ? standing(K, p) : null,
    after = list?.ids
      .slice(list.at + 1)
      .map(i => K.P[Number(i)])
      .find(x => x && !judged(K.idx(x)));
  const a = await openAsk(K, { kind, round: () => ({ need: row.need, people: [p] }) });
  const why = a?.said[0];
  if (!why) return;
  O01REASON.save(row.need, p, kind, why.reason);
  setStep(K, p, to, why.reason);
  const back = after ? () => K.go("o01-profile", addressOf(p)) : moved?.();
  said(
    K,
    kind === "yes"
      ? `${K.first(p)} selected for this need, with your reason`
      : `${K.first(p)} skipped, with your reason${after ? ". Next person" : ""}`,
    undo,
    back
  );
  if (after) K.go("o01-profile", addressOf(after));
  else K.redraw();
}
export function changeStep(K: App, p: Person, row: NeedRow, to: number) {
  if (to < 0) return void decide(K, p, row, "no");
  open(K, row);
  if (to === 1 && steps().indexOf(row.step) < 1) return void decide(K, p, row, "yes");
  setStep(K, p, to);
  K.toast(`Status: ${steps()[to]}`);
  K.redraw();
}

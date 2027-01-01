/* "Draft again from the job text": the AI reads the text again; its criteria replace the need's only when the person says so. */
import type { App, Need, ReadNeedAnswer } from "../../../../../src/screen-types.ts";
import { drafted, isForCall } from "../../for-call.ts";
import { textOf } from "../../need-doc/text.ts";
import { O01NEEDPAGE as P } from "../../screen-need.ts";
import { AppStore } from "../../store.ts";

export type Drafted = NonNullable<ReadNeedAnswer["criteria"]>[number];
export type Redraft =
  | { is: "off" }
  | { is: "reads" | "failed"; of: Need }
  | { is: "asks"; of: Need; list: Drafted[]; sample: boolean };

let now: Redraft = { is: "off" };
const heard = new Set<() => void>();
const set = (next: Redraft) => {
  now = next;
  for (const h of heard) h();
};
export const redraftNow = () => now;
export function onRedraft(hear: () => void) {
  heard.add(hear);
  return () => void heard.delete(hear);
}
export const keepMine = () => set({ is: "off" });

export const canRedraft = (K: App, n: Need) =>
  !P.shut(n) && !!P.data(K).needOpen(n) && !!textOf(n).trim() && !!AppStore && !AppStore.off && !!AppStore.ai;

export async function redraft(n: Need) {
  if (now.is === "reads" && now.of === n) return;
  set({ is: "reads", of: n });
  let answer: ReadNeedAnswer | null = null;
  try {
    const got = await AppStore.ai("read-need", { text: textOf(n).trim() });
    answer = typeof got === "object" ? got : null;
  } catch {
    answer = null;
  }
  const list = answer?.criteria?.filter(c => String(c?.name || "").trim()) ?? [];
  /* with nothing to read on a profile there is no list to put in the place of the need's */
  set(
    list.some(c => !isForCall(c))
      ? { is: "asks", of: n, list, sample: answer?.sample === true }
      : { is: "failed", of: n }
  );
}

/* the old criteria leave as "remove" does, the new ones join as drafted ones, their weights made to total 100; the criteria count as
   drafted, not confirmed, and a finished calibration of this need is let go. What only a call settles joins the questions of the need. */
export function replace(K: App, n: Need, all: Drafted[]) {
  const { read: list, questions } = drafted(all, n.callQuestions),
    X = P.data(K),
    m = X.model,
    old = m.crit.slice(),
    ids = new Set(old.map(c => c.id));
  for (const c of old) delete m.S.w[c.id];
  m.crit.splice(0);
  m.musts.splice(0);
  m.scored.splice(0);
  X.spec._add = (X.spec._add || []).filter(c => !ids.has(c.id));
  X.spec._rm = [...new Set([...(X.spec._rm || []), ...old.filter(c => !c.isNew).map(c => c.id)])];
  X.save("spec");
  const made =
      X.addCrit(
        list.map(c => ({
          name: String(c.name).trim(),
          source: String(c.assess || c.name),
          must: c.type === "hard",
          importance: c.importance,
          drafted: true,
          what: String(c.what || "").trim(),
          quote: String(c.quote || "").trim(),
          origin: c.origin === "assumed" ? "assumed" : "stated"
        }))
      ) || [],
    scored = made.map((c, j) => ({ c, w: Math.max(0, Number(list[j]?.weight) || 0) })).filter(x => !x.c.must),
    total = scored.reduce((a, x) => a + x.w, 0);
  let given = 0;
  scored.forEach((x, i) => {
    const w =
      i === scored.length - 1 ? 100 - given : total ? Math.round((x.w * 100) / total) : Math.round(100 / scored.length);
    m.S.w[x.c.id] = w;
    given += w;
  });
  m.S.from = "hand";
  m.apply();
  X.save("model");
  n.critOK = null;
  if (questions.length) n.callQuestions = questions;
  X.save("needs");
  set({ is: "off" });
  P.again(K);
}

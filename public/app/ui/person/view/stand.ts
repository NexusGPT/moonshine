/* Where a person stands among the people of the open need: their place by score, and whether a must-have speaks against them. */
import type { App, Person } from "../../../../../src/screen-types.ts";
import { fitIn } from "../../need-people.ts";
import { data } from "../../people/members.ts";
import { people } from "../../profile/state.ts";
import { knownSaid } from "../../verdicts.ts";
import { fitSays } from "../../searches/judged.ts";
import { APPSERVICE, plural } from "../../words.ts";
import type { View } from "./model.ts";

/** "Rank 4 of 10", "" outside the open need or without a score */
export function rankOf(K: App, p: Person, v: View) {
  if (data(K).open?.i !== v.cur?.n || v.cur?.score == null) return "";
  const list = people(K),
    at = list.indexOf(p);
  return at < 0 ? "" : `Rank ${at + 1} of ${list.length}`;
}

/** whether a must-have speaks against them, in a few words; "" where the need has none */
export function mustsOf(v: View) {
  const musts = v.criteria.filter(x => x.c.must);
  if (!musts.length) return "";
  if (musts.some(x => !x.r.pending && x.r.status === "not_met" && x.r.sure >= 0.8)) return "A no on a must-have";
  const open = musts.filter(x => x.r.pending || x.r.status !== "met").length;
  return open ? `${plural(open, "must-have")} to check` : `Passes the ${plural(musts.length, "must-have")}`;
}

/** what one scored criterion gives: its weight and the points it adds to the score */
export function pointsOf(K: App, p: Person, id: string) {
  const M = data(K).model,
    c = M.scored.find(x => x.id === id);
  return c ? { weight: M.S.w[c.id], points: Math.round(M.pts(p, c) * 100) / 100 } : null;
}

/** how the score of the open need is made, for its tip: the points of each scored criterion and how many the profile answers */
export function madeOf(K: App, p: Person, v: View) {
  const score = v.cur?.score;
  if (score == null || data(K).open?.i !== v.cur?.n) return undefined;
  if (APPSERVICE.searchScores) return fitSays(fitIn(v.cur?.need, p) ?? {});
  const M = data(K).model,
    points = M.scored.map(c => Math.round(M.pts(p, c) * 100) / 100),
    whole = M.scored.reduce((a, c) => a + M.S.w[c.id], 0),
    sum = Math.round(points.reduce((a, b) => a + b, 0) * 100) / 100,
    known = knownSaid(M.scored.map(c => M.read(p, c)));
  return [
    `${points.join(" + ")} = ${sum}${whole && whole !== 100 ? `, times 100 ÷ ${whole} = ${score}` : ""}`,
    "Points are what counts (met 10, likely 7, not met 0) times the weight, over 10",
    known ? `${known} criteria answered` : ""
  ]
    .filter(Boolean)
    .join(". ");
}

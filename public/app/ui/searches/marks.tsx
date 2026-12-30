/* The marks of a person that the list, the panel and the first page share: the score, and what the CRM says of their time. */
import type { App, Person, SearchRec } from "../../../../src/screen-types.ts";
import { Html, Icon, Press } from "../../_kit/react/kit.tsx";
import { Answered } from "../table/cells.tsx";
import { openPanel } from "./score.ts";
import { data, sc } from "./base.ts";
import { fitHere, heldOf, scoreHere } from "./need-add.ts";
import { isOut, mustRankOf } from "./rows.ts";
import { searchScores } from "../search-score.ts";
import { fitSays } from "./judged.ts";
import { MUSTS } from "../verdicts.ts";

/** why somebody with a higher score can stand lower */
const AFTER: { [rank: number]: string } = {
  [MUSTS.likely]: "After those who meet every must-have: one is only likely",
  [MUSTS.open]: "After those who meet every must-have: the profile does not say one of them"
};
/** the score in its ring; with no confirmed criteria, a dashed ring that opens them */
export function Ring({ K, p, size, of: S }: { K: App; p: Person; size: number; of?: SearchRec }) {
  if (S && searchScores()) {
    const score = scoreHere(K, S, p);
    return (
      <span className="nd-score" data-tip={score == null ? undefined : fitSays(fitHere(K, S, p) ?? {})}>
        <Html html={score == null ? data(K).noScore(size) : K.ring({ ...p, score }, size)} />
      </span>
    );
  }
  const v = sc(K, p),
    out = isOut(K, p);
  if (v == null && S && !data(K).critOK())
    return (
      <Press
        label="Not scored yet: set the criteria"
        className="srs-ring0"
        style={{ "--s": `${size}px` }}
        data-tip="Not scored yet: set the criteria"
        data-noscore=""
        data-sr-setcrit=""
        onClick={() => openPanel(K, S)}
      >
        <Icon name="scale" size={12} />
      </Press>
    );
  return (
    <span
      className={`nd-score ${out ? "srs-out" : ""}`}
      data-tip={
        out
          ? "Out of the list: fails a must-have"
          : v == null
            ? undefined
            : [p.pdl && "Read by the AI on the criteria of this need", AFTER[mustRankOf(K, p)]]
                .filter(Boolean)
                .join(". ") || undefined
      }
    >
      <Html html={v != null && p.pdl ? K.ring(p, size) : data(K).ringOf(p, size)} />
      {v == null ? null : <Answered K={K} p={p.lite ? heldOf(K, p) : p} />}
    </span>
  );
}

/** when the CRM says the person is free; a date gone by says so */
export function Free({ p }: { p: Person }) {
  const at = p.bo?.availability;
  if (!at) return null;
  const day = String(at).slice(0, 10),
    t = Date.parse(day),
    later = Number.isFinite(t) && t > Date.now(),
    words = later
      ? `Free on ${new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
      : "Available now";
  return (
    <>
      <span data-avail={day} data-tip={`Availability in the CRM: ${day}`}>
        {words}
      </span>
      {p.bo?.overdue ? (
        <small
          className="w"
          data-date-passed=""
          data-tip="Their availability date in the CRM is past. The CRM may not be up to date."
        >
          date passed
        </small>
      ) : null}
    </>
  );
}

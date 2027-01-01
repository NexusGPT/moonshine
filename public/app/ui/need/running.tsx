/* One quiet line over a part of a need: a search that is running, with Stop; or, after the first run, the people to review and the call to
   calibrate. It never stands over the page as a box. */
import type { App, Need, Search } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { plus } from "../../_kit/react/page.tsx";
import { readingOf } from "../newneed/run.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { readyHeads, sourceHead } from "../search-asked.ts";
import { calibrateOff } from "../not-connected.ts";
import { isCredit } from "../searches/why.ts";
import { AppStore } from "../store.ts";
import { MUSTS } from "../verdicts.ts";
import { APPSERVICE } from "../words.ts";
import { Going } from "./going.tsx";
import { many } from "./parts.tsx";
import "./running.css";

/** the people a search of this need is bringing now: at most how many, and since when; null when none runs */
export function comingTo(n: Need) {
  const first = readingOf(n);
  if (first) return first;
  const s = P.searchesOf(n).find(s => P.running.runOf(s));
  return s ? { most: Number(P.running.runOf(s)?.total) || Number(s.max) || 25, since: 0 } : null;
}

const stop = (K: App, n: Need) => {
  P.running.stopRun(P.searchesOf(n).find(s => P.running.runOf(s)));
  K.redraw();
};
/** the calibration is offered once for a need */
const at = (K: App, n: Need) => String(P.data(K).needs.indexOf(n));
const calibrated = (K: App, n: Need) => P.running.seen().cal[at(K, n)];
const calibrate = (K: App, n: Need) => {
  P.running.seen().cal[at(K, n)] = true;
  if (!AppStore.off) AppStore.save("ui.needpage");
  K.go("o01-criteria");
};

/** the words of a search of the need whose run stopped because the account has no credits; "" for none */
export function creditsSaid(searches: Pick<Search, "pdlMiss">[]) {
  const miss = searches.find(s => isCredit(s.pdlMiss))?.pdlMiss;
  if (!miss) return "";
  return miss.v === "renidly"
    ? `${APPSERVICE.searchHead}, the paid people search, has no credits left`
    : `${APPSERVICE.searchCap} has no credits left`;
}

export function RunLine({ K, n }: { K: App; n: Need }) {
  const running = P.searchesOf(n).filter(s => P.running.runOf(s)),
    first = readingOf(n);
  if (n.state === "filled") return null;
  if (first || running.length) {
    const from =
        [...new Set(running.flatMap(s => s.src?.split(" and ") ?? []))].map(sourceHead).join(" and ") || readyHeads(),
      r = P.running.runOf(running[0]),
      here = P.ranked().length;
    return (
      <Going
        from={from}
        since={first?.since}
        here={here}
        of={r?.total ? { taken: r.taken ?? 0, total: r.total } : undefined}
        stop={running.length ? () => stop(K, n) : undefined}
      />
    );
  }
  const dry = creditsSaid(P.searchesOf(n));
  if (dry)
    return (
      <p className="nd-run" data-s-credits="">
        <Icon name="circle-alert" size={14} />
        <span>
          <b>{dry}</b>
        </span>
      </p>
    );
  const top = P.ranked(),
    fresh = !P.shut(n) && top.length > 0 && P.critOk(n) && top.every(p => P.stepOf(p) < 2) && !calibrated(K, n);
  if (!fresh) return null;
  const meet = top.filter(p => P.mustRankOf(p) === MUSTS.met).length,
    /* a people search that scores gives no verdict on a must-have, and takes no weight */
    own = !APPSERVICE.searchScores,
    scored = own && top.every(p => P.data(K).scoreOf(p) != null);
  return (
    <p className="nd-run" data-s-first="">
      <Icon name="circle-check" size={14} />
      <span>
        <b>{plus(top.length, "person", "people")} found</b>
        {scored ? `, ${many(meet)} of them ${meet === 1 ? "meets" : "meet"} every must-have` : ""}
      </span>
      <Button
        kind="quiet"
        small
        label={top.length === 1 ? "Review the person" : `Review the ${many(top.length)}`}
        data-s-review=""
        onClick={() => P.pickTab("people")}
      />
      {/* a nudge, so it goes where Calibrate could do nothing; the Assessment tab says why */}
      {!own || calibrateOff() ? null : (
        <Button
          kind="quiet"
          small
          icon="sliders-horizontal"
          label="Calibrate"
          data-s-cal=""
          onClick={() => calibrate(K, n)}
        />
      )}
    </p>
  );
}

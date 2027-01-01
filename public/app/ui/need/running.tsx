/* One quiet line over a part of a need: a search that is running, with Stop; or, after the first run, the people to review and the call to
   calibrate. It never stands over the page as a box. */
import type { App, Need, Search } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { plus } from "../../_kit/react/page.tsx";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { readyHeads, sourceHead } from "../search-asked.ts";
import { isCredit } from "../searches/why.ts";
import { AppStore } from "../store.ts";
import { MUSTS } from "../verdicts.ts";
import { APPSERVICE } from "../words.ts";
import { many } from "./parts.tsx";
import "./running.css";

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
  const running = P.searchesOf(n).filter(s => P.running.runOf(s));
  if (n.state === "filled") return null;
  if (running.length) {
    const r = P.running.runOf(running[0]),
      from =
        [...new Set(running.flatMap(s => s.src?.split(" and ") ?? []))].map(sourceHead).join(" and ") || readyHeads();
    return (
      <p className="nd-run" data-s-running="">
        <span className="nd-run-dot" aria-hidden="true" />
        <span>
          <b>{r?.total ? `Reading people: ${many(r.taken ?? 0)} of ${many(r.total)}` : `Searching ${from}`}</b>
          {r?.total ? "" : `, ${plus(P.ranked().length, "person", "people")} read so far`}
        </span>
        <Button kind="quiet" small icon="square" label="Stop" data-s-stop="" onClick={() => stop(K, n)} />
      </p>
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
    first = !P.shut(n) && top.length > 0 && P.critOk(n) && top.every(p => P.stepOf(p) < 2) && !calibrated(K, n);
  if (!first) return null;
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
      {own ? (
        <Button
          kind="quiet"
          small
          icon="sliders-horizontal"
          label="Calibrate"
          data-s-cal=""
          onClick={() => calibrate(K, n)}
        />
      ) : null}
    </p>
  );
}

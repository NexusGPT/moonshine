/* One quiet line over a part of a need: a search that is running, with Stop; or, after the first run, the people to review and the call to
   calibrate. It never stands over the page as a box. */
import type { App, Need } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { plus } from "../../_kit/react/page.tsx";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { readyHeads, sourceHead } from "../search-asked.ts";
import { AppStore } from "../store.ts";
import { MUSTS } from "../verdicts.ts";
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
  const top = P.ranked(),
    first = !P.shut(n) && top.length > 0 && P.critOk(n) && top.every(p => P.stepOf(p) < 2) && !calibrated(K, n);
  if (!first) return null;
  const meet = top.filter(p => P.mustRankOf(p) === MUSTS.met).length,
    scored = top.every(p => P.data(K).scoreOf(p) != null);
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
      <Button
        kind="quiet"
        small
        icon="sliders-horizontal"
        label="Calibrate"
        data-s-cal=""
        onClick={() => calibrate(K, n)}
      />
    </p>
  );
}

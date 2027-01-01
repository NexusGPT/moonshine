/* The Assessment part of a need: who confirmed the criteria, the sheet that lists them (criteria/sheet.tsx) and the windows the sheet
   opens: a criterion and the calibration. criteria/state.ts holds what they do. What an unsure answer counts as is set from the head. */
import { useState } from "react";
import type { App, Needs } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { Calibration, isEmpty } from "../calib/calibration.tsx";
import { Sheet } from "../criteria/sheet.tsx";
import { arrive, C, confirm, enter, leave, stop } from "../criteria/state.ts";
import { CriterionWindow } from "../criteria/window.tsx";
import "../criteria/criteria.css";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import "./brief/assessment.css";
import { canRedraft, redraft } from "./suggest/redraft.ts";
import { Redrafting } from "./suggest/redraft.tsx";
import { Suggestions } from "./suggest/suggest.tsx";
import { APPSERVICE } from "../words.ts";

function Confirmed({ K, X }: { K: App; X: Needs }) {
  if (!X.model.crit.length) return <span />;
  const ok = X.critOK();
  return ok ? (
    <p className="nd-as-ok" data-s-confirmed="">
      <Icon name="circle-check" size={14} />
      Confirmed{ok.by ? ` by ${ok.by}` : ""}, {X.okDate(ok)}
    </p>
  ) : (
    <p className="nd-as-ok wait">
      Not confirmed{APPSERVICE.searchScores ? "" : ": no person of this need has a score yet"}.
      <Button
        kind="white"
        small
        icon="check"
        label="Confirm criteria"
        data-cr-confirm=""
        onClick={() => confirm(K, X)}
      />
    </p>
  );
}

const UNSURE = [
  ["0", "Strict 0"],
  ["3", "Cautious 3"],
  ["5", "Middle 5"]
];

/** the rarer setting of the tab, under "..." in the head of the need */
export function AssessMore({ K }: { K: App }) {
  const [by, setBy] = useState<HTMLElement | null>(null),
    n = P.data(K).open,
    neutral = String(P.data(K).model.S.neutral);
  return (
    <>
      <Button
        kind="icon"
        icon="ellipsis"
        label="More"
        aria-haspopup="menu"
        data-as-more=""
        onClick={e => setBy(e.currentTarget)}
      />
      {by ? (
        <Menu
          by={by}
          label="More of the assessment"
          onClose={() => setBy(null)}
          items={[
            ...UNSURE.map(([v, label]) => ({
              label: `Unsure counts as ${label}`,
              icon: v === neutral ? "check" : undefined,
              hooks: { "data-s-neu": v },
              run: () => P.setNeutral(+v)
            })),
            ...(n && canRedraft(K, n)
              ? [
                  {
                    label: "Draft again from the job text",
                    icon: "sparkles",
                    apart: true,
                    hooks: { "data-s-redraft": "" },
                    run: () => void redraft(n)
                  }
                ]
              : [])
          ]}
        />
      ) : null}
    </>
  );
}

export function Assessment({ K }: { K: App }) {
  useState(arrive);
  const X = enter(K),
    calib = C.calib;
  return (
    <div className="nd-as cr" data-s-assess="">
      <Sheet
        K={K}
        X={X}
        lead={
          <span className="nd-as-lead">
            <Confirmed K={K} X={X} />
            {X.open ? <Suggestions K={K} n={X.open} /> : null}
          </span>
        }
      />
      {X.open ? <Redrafting K={K} n={X.open} /> : null}
      {calib ? (
        <Window
          title="Who fits this need better?"
          width={isEmpty(calib.of) ? 480 : 960}
          className="cr-calib"
          onClose={() => stop(K)}
          footer={null}
        >
          <Calibration
            K={K}
            of={calib.of}
            ways={{
              /* the page's own button: on a need that runs, the new one is part of a change that Save applies */
              add: () => leave(() => document.querySelector<HTMLElement>("#view [data-cr-add]")?.click()),
              search: () => leave(() => P.pickTab("searches"))
            }}
            onClose={() => (isEmpty(calib.of) ? leave() : stop(K))}
          />
        </Window>
      ) : null}
      <CriterionWindow />
    </div>
  );
}

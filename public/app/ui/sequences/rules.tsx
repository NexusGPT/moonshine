/* The rules of one sequence and the accounts it sends from. */
import { Switch } from "@astryxdesign/core/Switch";
import type { App } from "../../../../src/screen-types.ts";
import { useState } from "react";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Popup } from "../../_kit/react/popup.tsx";
import { SEQ } from "../screen-sequences.ts";
import { Ci } from "./signs.tsx";
import type { Seq } from "./types.ts";

export function Rules({ K, s }: { K: App; s: Seq }) {
  const rules = [
      ["Weekdays only", "Nothing on Saturday and Sunday"],
      ["Skip people contacted in 90 days", "By anyone of the firm"],
      ["Ask me before each send", SEQ.dryRuns() ? "Off: each send waits in dry run" : "Off: each step goes at its time"]
    ],
    from = [...new Map(s.steps.map(x => [SEQ.CH[x.ch].from, x.ch])).entries()],
    who = SEQ.sender(K, s),
    [hoursBy, setHoursBy] = useState<HTMLElement | null>(null);
  return (
    <div className="sq-rules">
      {rules.map(([name, says], i) => {
        /* the stored rules start with "Stop on a reply", which nobody can turn off; a campaign asks nobody before a send */
        const k = i + 1;
        return SEQ.campaigns() && k === 3 && !SEQ.rule(s, 3) ? null : (
          <span key={name} className="sq-rule" data-tip={says}>
            <Switch
              label={name}
              size="sm"
              labelPosition="start"
              labelSpacing="spread"
              value={SEQ.rule(s, k)}
              onChange={on => SEQ.setRule(K, k, on)}
              data-sq-tg={String(k)}
            />
          </span>
        );
      })}
      <Hit
        label={`Sends: ${SEQ.hours(s)}`}
        className="sq-rule sq-hours"
        aria-haspopup="dialog"
        data-sq-hours=""
        onClick={e => setHoursBy(e.currentTarget)}
      >
        <span className="sq-hl">
          <span>Sends</span>
          <span className="sq-hv">{SEQ.hours(s)}</span>
          <Icon name="chevron-right" size={13} />
        </span>
      </Hit>
      {hoursBy ? (
        <Popup by={hoursBy} label="Sending hours" className="sq-hp" onClose={() => setHoursBy(null)}>
          <p>The hours are set on the server, for every sequence. “Weekdays only” above leaves out the weekend.</p>
        </Popup>
      ) : null}
      <h3 className="sq-from">
        Sends from
        <Button kind="quiet" icon="plug" label="Connections" data-go="o01-connections" />
      </h3>
      {from.map(([f, ch]) => {
        const a = SEQ.account(f),
          on = a.is === "on" || a.is === "sample";
        return (
          <div
            key={f}
            className="sq-acc"
            data-tip={
              !who.me || !on || a.is === "sample"
                ? undefined
                : SEQ.CH[ch].subj
                  ? "Signed in, same thread for each email"
                  : "Signed in, through your own session"
            }
          >
            <Ci ch={ch} />
            <span>
              <b>
                {who.n}, {a.name}
              </b>
              <small className={on ? "" : "w"}>
                {!who.me
                  ? SEQ.locked(s)
                    ? "They started it, and it goes from their account only"
                    : "They set it up. Change or start it, and it sends from your account"
                  : a.is === "sample"
                    ? "Sample account"
                    : on
                      ? "Signed in"
                      : a.is === "off"
                        ? "Not connected, prepared only"
                        : "State not known"}
              </small>
            </span>
          </div>
        );
      })}
    </div>
  );
}

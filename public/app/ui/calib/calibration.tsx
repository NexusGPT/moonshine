/* The calibration on a screen: one person at a time or two. calib.ts holds its state. */
import { Button } from "@astryxdesign/core/Button";
import type { App } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { type Calibration as Held, nothingToWeigh } from "./calib.ts";
import { Pairs } from "./pair.tsx";
import { One } from "./review.tsx";
import "./calib.css";

/** the head of the window where the two people do not draw their own: the question, Cancel and the cross */
const Top = ({ onClose }: { onClose: () => void }) => (
  <div className="cal-top">
    <h2>Who fits this need better?</h2>
    <span className="ms-end">
      <Button size="sm" variant="secondary" label="Cancel" data-cd-cancel="" onClick={onClose} />
      <Button
        size="sm"
        variant="ghost"
        label="Close"
        icon={<Icon name="x" />}
        isIconOnly
        data-cd-close=""
        onClick={onClose}
      />
    </span>
  </div>
);

export function Calibration({ K, of, onClose }: { K: App; of: Held; onClose?: () => void }) {
  const two = of.two(),
    why = nothingToWeigh(of.cfg);
  if (why)
    return (
      <div className="cal-none" data-cd-noweigh="">
        <p>{why}</p>
        {onClose ? <Button size="sm" variant="primary" label="Back to the criteria" onClick={onClose} /> : null}
      </div>
    );
  if (two && two.step() !== "empty") return <Pairs K={K} of={of} two={two} onClose={onClose} />;
  return (
    <>
      {onClose ? <Top onClose={onClose} /> : null}
      {!of.cfg.people.length ? (
        <p className="cal-none" data-cd-empty="">
          No people to compare yet. Run a search for this need, or set the weights by hand.
        </p>
      ) : two ? (
        <Pairs K={K} of={of} two={two} />
      ) : (
        <One K={K} of={of} />
      )}
    </>
  );
}

/* The calibration on a screen: one person at a time or two. calib.ts holds its state. */
import { Button } from "@astryxdesign/core/Button";
import type { App } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { type Calibration as Held, nothingToWeigh } from "./calib.ts";
import { Empty, type Ways } from "./empty.tsx";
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

/** whether there is anything to compare: the window around it is small when there is not */
export const isEmpty = (of: Held) => !!nothingToWeigh(of.cfg) || !of.cfg.people.length;

export function Calibration({ K, of, ways = {}, onClose }: { K: App; of: Held; ways?: Ways; onClose?: () => void }) {
  const two = of.two();
  if (isEmpty(of)) return <Empty cfg={of.cfg} ways={ways} onClose={onClose} />;
  if (two && two.step() !== "empty") return <Pairs K={K} of={of} two={two} onClose={onClose} />;
  return (
    <>
      {onClose ? <Top onClose={onClose} /> : null}
      {two ? <Pairs K={K} of={of} two={two} /> : <One K={K} of={of} />}
    </>
  );
}

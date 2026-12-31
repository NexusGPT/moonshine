/* Calibration with nothing to compare yet: what is weighed now, what is missing, and the one press that brings it. */
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import type { Config } from "./types.ts";
import "./empty.css";

/** what a person can do about it, given by the page that holds the calibration */
export type Ways = { add?: () => void; search?: () => void; hand?: () => void };

/** the two people it will show, as shapes: the left one is the better fit */
const Two = () => (
  <div className="cal-e-two" aria-hidden="true">
    {["a", "b"].map(side => (
      <i key={side} className={side}>
        <s />
        <b />
        <em />
        <em />
        <em />
      </i>
    ))}
    <span>
      <Icon name="scale" size={18} />
    </span>
  </div>
);

export function Empty({ cfg, ways, onClose }: { cfg: Config; ways: Ways; onClose?: () => void }) {
  const list = cfg.criteria,
    few = list.length < 2,
    total = list.reduce((n, c) => n + c.w0, 0) || 1;
  return (
    <section className="cal-e" data-cd-noweigh={few ? "" : undefined} data-cd-empty={few ? undefined : ""}>
      <Two />
      <h2>{few ? (list.length ? "One more criterion to weigh" : "Two criteria to weigh") : "Nobody to compare yet"}</h2>
      <p>You say who of two people fits better. The weights follow your answers.</p>
      <ul>
        {list.slice(0, 4).map(c => (
          <li key={c.id}>
            <b>{c.name}</b>
            <span className="num">{Math.round((c.w0 / total) * 100)}%</span>
            <i style={{ "--v": c.w0 / total }} />
          </li>
        ))}
        {few && ways.add
          ? Array.from({ length: 2 - list.length }, (_, i) => (
              <li key={i ? "second" : "first"} className="slot">
                <Hit label="Add a weighted criterion" data-cd-add={i} onClick={ways.add}>
                  <Icon name="plus" size={14} />
                  Weighted criterion
                </Hit>
              </li>
            ))
          : null}
      </ul>
      <footer>
        {onClose ? <Button label="Close" data-cd-cancel="" onClick={onClose} /> : null}
        {few ? (
          ways.add ? (
            <Button kind="dark" icon="plus" label="Add a criterion" onClick={ways.add} />
          ) : null
        ) : (
          <>
            {ways.hand ? <Button label="Set the weights by hand" onClick={ways.hand} /> : null}
            {ways.search ? <Button kind="dark" icon="search" label="Find people" onClick={ways.search} /> : null}
          </>
        )}
      </footer>
    </section>
  );
}

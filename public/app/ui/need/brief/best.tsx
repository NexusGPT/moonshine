/* The three best people of the need, under its text, with the way to all of them; before anyone is found, the way to a search. */
import "./best.css";
import { Button, Hit } from "../../../_kit/react/button.tsx";
import { Html } from "../../../_kit/react/kit.tsx";
import { O01NEEDPAGE as P } from "../../screen-need.ts";
import { many, type PartOf } from "../parts.tsx";

export function Best({ K, n }: PartOf) {
  const top = P.ranked(),
    running = P.searchesOf(n).some(s => P.running.runOf(s));
  return (
    <section className="nd-bp" data-s-best="">
      <h2>
        Best people
        {top.length ? (
          <small className="nd-bp-count">{`${Math.min(3, top.length)} of ${many(top.length)}`}</small>
        ) : null}
        {top.length ? (
          <Button kind="quiet" small label="Open all" data-s-openall="" onClick={() => P.pickTab("people")} />
        ) : null}
      </h2>
      {top.slice(0, 3).map(p => (
        <Hit
          key={K.idx(p)}
          label={p.short ?? p.name}
          className="nd-bp-row"
          data-s-bmrow={K.idx(p)}
          onClick={() => {
            Object.assign(P.Q, { person: K.idx(p) });
            P.pickTab("people");
          }}
        >
          <span className="nd-bp-in">
            <Html html={K.av(p, 28)} />
            <span className="nd-bp-who">
              <b>{p.short ?? p.name}</b>
              <small>{[P.STEPS[P.stepOf(p)], p.current].filter(Boolean).join(" · ")}</small>
            </span>
            <Html html={P.data(K).ringOf(p, 30)} />
          </span>
        </Hit>
      ))}
      {top.length ? null : (
        <p className="nd-bp-none">
          {running ? "Searching. People appear here as they are found." : "No one yet."}
          {!running && (n.started || n.boId || n.jobText) ? (
            <Button kind="quiet" small icon="search" label="Set up a search" onClick={() => P.pickTab("searches")} />
          ) : null}
        </p>
      )}
    </section>
  );
}

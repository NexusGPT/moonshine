/* The line over the people of a need while a search brings them: who is asked, for how long, and how many came. Nothing of it moves once
   the search has ended. */
import { useEffect, useRef, useState } from "react";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { plus } from "../../_kit/react/page.tsx";
import { many } from "./parts.tsx";

/** a number that runs up to what it is now */
function Count({ to }: { to: number }) {
  const [n, setN] = useState(to),
    at = useRef(to);
  useEffect(() => {
    const from = at.current,
      start = performance.now(),
      still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const step = (t: number) => {
      const k = still ? 1 : Math.min(1, (t - start) / 700);
      at.current = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      setN(at.current);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    if (from !== to) frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <span className="num">{many(n)}</span>;
}

type Props = {
  from: string;
  since?: number;
  here: number;
  of?: { taken: number; total: number };
  stop?: () => void;
};
export function Going({ from, since, here, of, stop }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, [since]);
  const seconds = since ? Math.max(0, Math.round((Date.now() - since) / 1000)) : 0;
  return (
    <div className="nd-going" role="status" data-s-running="" data-run-line="">
      <span className="nd-orb" aria-hidden="true">
        <Icon name="search" size={15} />
      </span>
      <b>{here ? "More people are coming in" : `Searching ${from}`}</b>
      {here ? (
        <span>
          <Count to={here} /> {here === 1 ? "person" : "people"} found
          {of ? (
            <>
              {", "}
              <span data-sr-count="">{many(of.taken)}</span> of {many(of.total)} read
            </>
          ) : null}
        </span>
      ) : (
        <span aria-hidden="true">{seconds > 1 ? `${plus(seconds, "second", "seconds")}` : ""}</span>
      )}
      {stop ? <Button kind="quiet" small icon="square" label="Stop" data-s-stop="" onClick={stop} /> : null}
      <i className="nd-sweep" aria-hidden="true" />
    </div>
  );
}

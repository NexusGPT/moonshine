/* The Brief part of a need: the same document as the page of a new need. Its facts in two columns, then the job in words; each one is
   changed where it stands. */
import "../newneed/newneed.css";
import "./brief/brief.css";
import { useEffect } from "react";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { Best } from "./brief/best.tsx";
import { Facts } from "./brief/facts.tsx";
import { Calls, Terms } from "./brief/more.tsx";
import { Words } from "./brief/text.tsx";
import type { PartOf } from "./parts.tsx";

export function Brief(part: PartOf) {
  const { n, bump } = part,
    shut = P.shut(n),
    /* a new need opens here until its first people arrive: the page is drawn again, and moves to them by itself */
    waits = !shut && P.searchesOf(n).length > 0 && P.peopleCount(n) === 0;
  useEffect(() => {
    if (!waits) return;
    const again = setInterval(bump, 500);
    return () => clearInterval(again);
  }, [waits, bump]);
  return (
    <div className="nn nd-br" data-s-brief="">
      <div className="nn-page">
        <Facts {...part} shut={shut} />
        <Words key={n.uid ?? n.i} {...part} shut={shut} />
        <Best {...part} />
        <Calls {...part} shut={shut} />
        <Terms {...part} shut={shut} />
      </div>
    </div>
  );
}

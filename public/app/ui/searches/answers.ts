/* What arrives while a search is on screen: contact details, and a reading of the AI on a person of the open search. */
import { useEffect } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { RN } from "./contact.ts";
import { decideAll, savePdl } from "./keep.ts";
import { fillRn } from "./reads.ts";
import { openOne } from "./visit.ts";

export function useAnswers(K: App) {
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined;
    const draw = () => K.redraw(),
      read = (e: Event) => {
        const S = openOne(K),
          id: unknown = e instanceof CustomEvent ? e.detail?.id : null,
          p = S?.people.find(x => x.id === id);
        if (!S || !p) return;
        if (p.pdl) {
          decideAll(K, [p]);
          if (S.at != null) savePdl(K, S);
        }
        /* several readings in a row give one drawing */
        clearTimeout(wait);
        wait = setTimeout(draw, 60);
      };
    RN.fill = (p, x) => fillRn(K, p, x);
    RN.hooks.push(draw);
    window.addEventListener("app:readings", read);
    return () => {
      RN.fill = undefined;
      RN.hooks.splice(RN.hooks.indexOf(draw), 1);
      window.removeEventListener("app:readings", read);
      clearTimeout(wait);
    };
  }, [K]);
}

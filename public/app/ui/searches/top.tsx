/* The name of a search as it is changed, and where it looks, by the name of the service. */

import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import type { App, SearchRec } from "../../../../src/screen-types.ts";
import { APPSERVICE } from "../words.ts";
import { nameOf } from "./base.ts";
import { rename } from "./moves.ts";
import { simOf } from "./similar-run.ts";

/** where it looks, by the name of the service: a search keeps the people search as "LinkedIn" */
export const sourceSaid = (S: SearchRec) =>
  String(S.src)
    .replace(/\bCrm\b/g, "CRM")
    .replace("LinkedIn", APPSERVICE.searchHead);
/** from whom, how deep and how many: what a similar search was asked, and where its run stands */
export function similar(K: App, S: SearchRec) {
  const sim = simOf(K, S);
  if (!sim) return [];
  const names = sim.seeds
      .map(z =>
        z.t === "p" ? K.P.find(p => p?.id === z.id)?.name || z.name : z.t === "li" ? "a profile address" : z.name
      )
      .filter(Boolean)
      .join(", "),
    ran = S.run?.kind === "similar",
    at = S.o01skGo ? "running" : !ran ? "not run yet" : S.run?.status === "failed" ? "stopped" : "done",
    most = Number(sim.max) || Number(S.max) || 100;
  return [
    <span key="sim" data-sr-sim="">
      Similar search from {names || "no profile"}, depth {Number(sim.depth) || 4}, at most{" "}
      {most.toLocaleString("en-GB")} people
    </span>,
    <span key="step" data-sr-simstep="">
      First search {at}
    </span>
  ];
}
/** the name while it is changed: Enter or a click elsewhere keeps it, Escape leaves the old one */
export function Name({ K, S }: { K: App; S: SearchRec }) {
  const shown = nameOf(S),
    [v, set] = useState(shown === S.name ? S.name : "");
  return (
    <TextInput
      label="Name of the search"
      isLabelHidden
      hasAutoFocus
      value={v}
      onChange={x => set(x.slice(0, 80))}
      placeholder={shown}
      data-sr-name=""
      onBlur={() => rename(K, S, v)}
      onKeyDown={e => {
        if (e.key === "Enter") rename(K, S, v);
        if (e.key !== "Escape") return;
        e.stopPropagation();
        rename(K, S, null);
      }}
    />
  );
}

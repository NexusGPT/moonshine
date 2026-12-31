/* The three answers on a person in one need: no, maybe, yes, each with its key. */
import "../../say/index.ts";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Button } from "../../../_kit/react/button.tsx";
import { steps } from "../../people/members.ts";
import { decide, type Moved } from "./act.ts";
import { isMaybe, toggleMaybe } from "./maybe.ts";
import type { NeedRow } from "./model.ts";

/** the answer a key gives, when it is one of the three */
export function answer(K: App, p: Person, row: NeedRow, key: string, moved?: Moved) {
  if (key === "y" || key === "n") void decide(K, p, row, key === "y" ? "yes" : "no", moved);
  else if (key === "m") toggleMaybe(K, p, row.n, moved);
  else return false;
  return true;
}

/** the same by key: who was chosen already stays where they are, so a key pressed twice moves nobody on */
export const byKey: typeof answer = (K, p, row, key, moved) =>
  (key === "y" && steps().indexOf(row.step) >= 1) || answer(K, p, row, key, moved);

export function Decide({ K, p, row, moved }: { K: App; p: Person; row: NeedRow; moved?: Moved }) {
  const on = isMaybe(p, row.n),
    all = [
      ["n", "No", "data-pf-skip"],
      ["m", "Maybe", "data-pf-maybe"],
      ["y", "Yes", "data-pf-select"]
    ] as const;
  return (
    <>
      {all.map(([key, label, hook]) => (
        <Button
          key={key}
          kind={key === "y" ? "dark" : "white"}
          className={key === "m" && on ? "pr-picked" : ""}
          label={label}
          aria-pressed={key === "m" ? on : undefined}
          data-say={`person:d-${key}`}
          {...{ [hook]: "" }}
          onClick={() => answer(K, p, row, key, moved)}
          endContent={<kbd>{key.toUpperCase()}</kbd>}
        />
      ))}
    </>
  );
}

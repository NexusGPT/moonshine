/* Somebody taken out of the open need: why, and the way back. */
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Button } from "../../../_kit/react/button.tsx";
import { data } from "../../people/members.ts";
import { O01NEEDPAGE as P } from "../../screen-need.ts";

export function Skipped({ K, p, n }: { K: App; p: Person; n: number | undefined }) {
  const skip = data(K).open?.i === n ? P.skipped(p) : null;
  return skip ? (
    <div className="pr-skip" data-s-skr-p="">
      <span>
        <b>Skipped</b>
        {skip.reason ? `: ${skip.reason}` : ""}
      </span>
      <Button kind="quiet" small icon="undo-2" label="Undo skip" onClick={() => P.takeBackSkip(K.idx(p))} />
    </div>
  ) : null;
}

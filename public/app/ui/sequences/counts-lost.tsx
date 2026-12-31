/* The line where the counts of the steps are shown and could not be read. */
import { Button } from "../../_kit/react/button.tsx";
import { readCountsAgain, useCountsLost } from "./figures.ts";

export function CountsLost() {
  return useCountsLost() ? (
    <p className="sq-fail" role="alert" data-sq-countslost="">
      The counts could not be read.
      <Button label="Try again" onClick={readCountsAgain} />
    </p>
  ) : null;
}

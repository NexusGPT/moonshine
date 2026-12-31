/* A window that holds typed words asks once before it closes: the first press on its cross, Cancel, Back or Escape shows the
   question in place of its buttons, the next one closes. */
import { type ReactNode, useState } from "react";
import { Button } from "./button.tsx";

export function useAskClose(typed: boolean, close: () => void) {
  const [asked, setAsked] = useState(false),
    asking = asked && typed;
  return {
    onClose: () => (typed && !asked ? setAsked(true) : close()),
    /** the window's line of buttons, or the question while it is asked */
    footer: (buttons: ReactNode) =>
      asking ? (
        <>
          <span role="alert">Close and lose what you typed?</span>
          <span className="ms-end">
            <Button label="Keep writing" data-lose-keep="" onClick={() => setAsked(false)} />
            <Button kind="dark" label="Close" data-lose="" onClick={close} />
          </span>
        </>
      ) : (
        buttons
      )
  };
}

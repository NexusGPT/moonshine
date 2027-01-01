/* Why the need just launched is not saved, or not yet, with the way on. */
import type { FlushFail } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";

export const SaveLine = ({ fail }: { fail: FlushFail }) => (
  <p className="nn-line" role="alert" data-s-unsaved={fail.reason}>
    <Icon name="triangle-alert" />
    <span>{fail.line}</span>
    {fail.reason === "signed-out" ? (
      <Button small label="Sign in" data-s-signin="" onClick={() => location.assign("/app/welcome/index.html")} />
    ) : null}
  </p>
);

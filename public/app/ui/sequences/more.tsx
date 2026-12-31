/* The "..." of a head: what can be done with the whole table. */
import { useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { exportActions } from "../table/files.ts";
import type { Model } from "../table/model.ts";

export function More<R>({ K, T }: { K: App; T: Model<R> }) {
  const [by, setBy] = useState<HTMLElement | null>(null);
  if (!exportActions(K, T).length) return null;
  return (
    <>
      <Button
        kind="icon"
        icon="ellipsis"
        label="More"
        aria-haspopup="menu"
        data-sq-more=""
        onClick={e => setBy(e.currentTarget)}
      />
      {by ? <Menu by={by} label="More" items={exportActions(K, T)} onClose={() => setBy(null)} /> : null}
    </>
  );
}

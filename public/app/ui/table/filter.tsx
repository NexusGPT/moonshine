/* "Filter" as a button, for a page that wants it among its tools: the columns it can filter by; a press on one puts its tag
   in the search with the values open. */
import { useState } from "react";
import { Button } from "../../_kit/react/button.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import type { Model } from "./model.ts";

export function FilterButton<R>({ T }: { T: Model<R> }) {
  const [by, setBy] = useState<HTMLElement | null>(null);
  return (
    <>
      <Button
        kind="quiet"
        small
        icon="list-filter"
        label="Filter"
        aria-haspopup="menu"
        data-mt-filter=""
        onClick={e => setBy(e.currentTarget)}
      />
      {by ? (
        <Menu
          by={by}
          label="Filter by"
          onClose={() => setBy(null)}
          items={T.filterable(T.cols()).map(c => ({
            label: c.l,
            icon: c.icon ?? "type",
            run: () => T.filterOn(c.id),
            hooks: { "data-mt-filter-by": c.id }
          }))}
        />
      ) : null}
    </>
  );
}

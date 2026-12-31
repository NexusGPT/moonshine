/* The rarer things done to a person, behind "...": their address, a file of what is shown, one more need, taking them off the list. */
import { csvOf } from "../../table/rules.ts";
import { useState } from "react";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Button } from "../../../_kit/react/button.tsx";
import { Menu } from "../../../_kit/react/popup.tsx";
import { askRemove, openAdd } from "../../people/actions.ts";
import { addressOf } from "../address.ts";
import type { View } from "./model.ts";

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function More({ K, p, v }: { K: App; p: Person; v: View }) {
  const [by, setBy] = useState<HTMLElement | null>(null),
    copy = (what: string) => {
      void navigator.clipboard?.writeText(what);
      K.toast("Link copied");
    },
    items = [
      /* People, the page of a person and the panel draw the window of the needs */
      {
        label: "Add to a need",
        icon: "briefcase",
        run: () => {
          openAdd(K, [p]);
          K.redraw();
        }
      },
      {
        label: "Copy link",
        icon: "link",
        run: () => copy(`${location.origin}${location.pathname}?view=o01-person&${addressOf(p)}`)
      },
      ...(p.linkedin
        ? [{ label: "Copy the profile link", icon: "external-link", run: () => copy(p.linkedin ?? "") }]
        : []),
      {
        label: "Export to a file",
        icon: "download",
        run: () =>
          download(
            `${v.name}.csv`,
            /* the guard of the table's exports: a cell that starts like a formula is written as words */
            csvOf([
              ["Name", "Title", "Company", "Place", "Email", "Phone"],
              [v.name, v.title, v.company, v.place, v.emails[0] ?? "", v.phones[0] ?? ""]
            ])
          )
      },
      ...(document.body.dataset.cur === "o01-people"
        ? [{ label: "Remove", icon: "trash-2", bad: true, run: () => askRemove(K, [p]) }]
        : [])
    ];
  return (
    <>
      <Button
        kind="icon"
        small
        icon="ellipsis"
        label="More on this person"
        aria-haspopup="menu"
        data-pr-more=""
        onClick={e => setBy(e.currentTarget)}
      />
      {by ? <Menu by={by} label="More" items={items} onClose={() => setBy(null)} /> : null}
    </>
  );
}

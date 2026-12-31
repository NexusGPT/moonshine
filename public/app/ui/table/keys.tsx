/* The window of keys and gestures of a table with cells. */
import { Button } from "../../_kit/react/button.tsx";
import { Window } from "../../_kit/react/window.tsx";

const KEYS: [string, [string, string][]][] = [
  [
    "Cells",
    [
      ["Into the heads, the cells, out", "Tab"],
      ["Move", "← ↑ → ↓"],
      ["Edit", "↵, or type"],
      ["Save, go down or right", "↵ or Tab"],
      ["Choose several", "⇧ and arrows, or pull"],
      ["Copy, paste, from a sheet too", "⌘ C, ⌘ V"],
      ["Fill down", "⌘ D, or pull the corner"],
      ["Empty", "⌫"],
      ["Undo, redo", "⌘ Z, ⇧ ⌘ Z"]
    ]
  ],
  [
    "Lines",
    [
      ["Open", "Space"],
      ["Choose several", "Pull over the boxes"],
      ["Move to a place or a group", "Carry the name"],
      ["More", "Right click"]
    ]
  ],
  [
    "Columns",
    [
      ["Sort", "Press the title, or Space on it"],
      ["Then by a second column", "⇧ and press"],
      ["Move", "Carry the title, or its menu"],
      ["Hide", "Carry it out of the table"],
      ["Width", "Pull the edge, or ⌥ and arrows"],
      ["Width of the text", "Press the edge twice"],
      ["From head to head, its menu", "← →, ↵"]
    ]
  ],
  [
    "Search",
    [
      ["Read the words as filters", "↵"],
      ["Finish a word", "Tab"],
      ["Go over the offers", "↑ ↓"],
      ["Go over the filters", "← →"],
      ["Change a filter, drop it", "↵, ⌫"]
    ]
  ]
];

export function Keys({ onClose }: { onClose(): void }) {
  return (
    <Window
      title="Keys and gestures"
      width={640}
      onClose={onClose}
      footer={<Button kind="white" label="Close" onClick={onClose} />}
      data-mt-keys=""
    >
      <div className="mt-keys">
        {KEYS.map(([title, rows]) => (
          <section key={title}>
            <h3>{title}</h3>
            {rows.map(([what, key]) => (
              <p key={what}>
                <span>{what}</span>
                <kbd>{key}</kbd>
              </p>
            ))}
          </section>
        ))}
      </div>
    </Window>
  );
}

/* A stop cannot be undone, so every "Stop for …" asks once, with the same window. */
import { Button } from "../../_kit/react/button.tsx";
import { Window } from "../../_kit/react/window.tsx";

export function StopAsk({ names, onClose, onStop }: { names: string[]; onClose(): void; onStop(): void }) {
  return (
    <Window
      title={names.length === 1 ? `Stop for ${names[0]}?` : `Stop for ${names.length} people?`}
      width={420}
      onClose={onClose}
      footer={
        <span className="ms-end">
          <Button label="Cancel" onClick={onClose} />
          <Button kind="dark" label="Stop" data-sq-stopok="" onClick={onStop} />
        </span>
      }
    >
      <p>Nothing more is sent to them in this sequence. This cannot be undone.</p>
    </Window>
  );
}

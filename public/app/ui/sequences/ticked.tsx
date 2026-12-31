/* The ticked sequences: what the menu of a line offers for them, and their export. Starting several asks once, with how many
   people would get a message. */
import type { App } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { SEQ } from "../screen-sequences.ts";
import { saveCsv } from "../table/files.ts";
import type { Model } from "../table/model.ts";
import type { Seq } from "./types.ts";

/** the people of these sequences who have a step still to get */
const toWrite = (K: App, rows: Seq[]) =>
  rows.reduce((all, s) => {
    const none = SEQ.people(K, s).filter(p => {
      const w = SEQ.where(K, s, p);
      return SEQ.stopped(w) || w.done >= s.steps.length || !!SEQ.keptOf(K, s, p);
    }).length;
    return all + Math.max(0, s.people - none);
  }, 0);

export function TickedBar({ K, T }: { K: App; T: Model<Seq> }) {
  const rows = (SEQ.Q.seqs ?? []).filter(s => T.state.tick.has(s.id));
  return (
    <>
      {T.spec.menu?.(rows).map(a => (
        <Button
          key={a.label}
          small
          label={a.label}
          icon={a.icon}
          data-sq-bulk={a.label}
          onClick={() => {
            a.on();
            /* done: the ticks go, and the bar with them, so the toast's "Undo" is not on top of it */
            T.untick();
          }}
        />
      ))}
      <Button small label="Export CSV" icon="download" data-sq-bulk="csv" onClick={() => saveCsv(K, T, "ticked")} />
    </>
  );
}

export function StartAsk({ K, rows, onClose, onStart }: { K: App; rows: Seq[]; onClose(): void; onStart(): void }) {
  const n = toWrite(K, rows);
  return (
    <Window
      title={`Start ${rows.length} sequences?`}
      width={420}
      onClose={onClose}
      footer={
        <span className="ms-end">
          <Button label="Cancel" onClick={onClose} />
          <Button kind="dark" label="Start" data-sq-startok="" onClick={onStart} />
        </span>
      }
    >
      <p data-sq-startn={n}>
        {n} {n === 1 ? "person" : "people"} would get a message{SEQ.dryRuns() ? " (dry run: nothing is sent)" : ""}.
      </p>
    </Window>
  );
}

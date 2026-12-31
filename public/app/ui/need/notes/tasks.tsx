/* The tasks of a need at the right of the notes: who does each and by which day, a tick to finish it. A ticked task stays where it
   was for a moment, so that its tick is seen, then goes under Done. */
import { useEffect, useRef, useState } from "react";
import { Hit } from "../../../_kit/react/button.tsx";
import { Icon } from "../../../_kit/react/kit.tsx";
import type { Task } from "./book.ts";
import { pieces } from "./text.ts";
import type { Mentionable } from "./writer.tsx";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
export const dayText = (due: string | undefined) => (due ? day.format(new Date(`${due}T12:00:00`)) : "");

const HOLD = 260;

export function Tasks(props: {
  tasks: Task[];
  people: Mentionable[];
  off: boolean;
  onTick: (noteId: string, i: number) => void;
}) {
  const [held, setHeld] = useState<string[]>([]),
    timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const key = (t: Task) => `${t.note.id}|${t.i}`,
    /* held: it keeps the group it was in before the tick */
    done = (t: Task) => t.todo.c !== held.includes(key(t)),
    open = props.tasks.filter(t => !done(t)),
    over = props.tasks.filter(done);
  const tick = (t: Task) => {
    const k = key(t);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setHeld(h => [...h, k]);
      timers.current.push(setTimeout(() => setHeld(h => h.filter(x => x !== k)), HOLD));
    }
    props.onTick(t.note.id, t.i);
  };
  const line = (t: Task) => {
    const who = (t.todo.who || t.note.who).split(" ")[0],
      said = pieces(t.todo.x, props.people, [])
        .map(p => p.mention?.name ?? p.text)
        .join("");
    return (
      <Hit
        key={key(t)}
        label={said}
        role="checkbox"
        aria-checked={t.todo.c}
        isDisabled={props.off}
        className="nt-task"
        data-nt-task={key(t)}
        onClick={() => tick(t)}
      >
        <i className="nt-box">
          <Icon name="check" size={11} />
        </i>
        <span className="nt-said">
          <b className="nt-tb">{said}</b>
          <small className="nt-ts">{t.todo.c ? who : `${who}, ${dayText(t.todo.due) || "no date"}`}</small>
        </span>
      </Hit>
    );
  };
  return (
    <section className="nt-card nt-tasks" data-nt-tasks="">
      <header>
        <h2>Tasks</h2>
        <small>{open.length} open</small>
      </header>
      {open.length ? open.map(line) : <p>Nothing open</p>}
      {over.length ? <h3>Done</h3> : null}
      {over.map(line)}
    </section>
  );
}

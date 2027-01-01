/* Where a note or a task is written. What is typed stays when another part of the need is opened and this one is opened again. */
import "../../say/index.ts";
import { useRef, useState } from "react";
import type { Member } from "../../../../../src/screen-types.ts";
import { Button, Hit } from "../../../_kit/react/button.tsx";
import { Choose } from "../../../_kit/react/choose.tsx";
import { DateTime } from "../../../_kit/react/date.tsx";
import { Face, Icon } from "../../../_kit/react/kit.tsx";
import { Segment } from "../../../_kit/react/tabs.tsx";
import { dayText } from "./tasks.tsx";
import { type Mentionable, Writer, type WriterHandle } from "./writer.tsx";

export type Draft = { task: boolean; text: string; client: boolean; who: string; due: string };
export const EMPTY: Draft = { task: false, text: "", client: false, who: "", due: "" };

/* one draft for each need, for as long as the page is open */
const drafts = new Map<string, Draft>();

export function useDraft(key: string) {
  const [draft, set] = useState(() => drafts.get(key) ?? EMPTY);
  const change = (next: Partial<Draft>) =>
    set(was => {
      const d = { ...was, ...next };
      drafts.set(key, d);
      return d;
    });
  return [draft, change] as const;
}

export function Compose(props: {
  draft: Draft;
  onChange: (d: Partial<Draft>) => void;
  people: Mentionable[];
  team: Member[];
  me: string;
  onAdd: () => void;
}) {
  const { draft: d, onChange } = props,
    writer = useRef<WriterHandle>(null),
    [whoBy, setWhoBy] = useState<HTMLElement | null>(null),
    [dayBy, setDayBy] = useState<HTMLElement | null>(null),
    who = d.who || props.me,
    member = props.team.find(m => m.n === who) ?? { n: who, i: who.slice(0, 2).toUpperCase() },
    add = () => {
      if (!d.text.trim()) return;
      props.onAdd();
      writer.current?.focus();
    };
  return (
    <section className="nt-card nt-write" data-s-comp="">
      <Segment
        label="What you write"
        value={d.task ? "task" : "note"}
        onChange={v => {
          onChange({ task: v === "task" });
          requestAnimationFrame(() => writer.current?.focus());
        }}
        items={[
          { id: "note", label: "Note", hooks: { "data-nt-kind": "note" } },
          { id: "task", label: "Task", hooks: { "data-nt-kind": "task" } }
        ]}
      />
      <Writer
        handle={writer}
        value={d.text}
        onChange={text => onChange({ text })}
        people={props.people}
        label={d.task ? "Write a task" : "Write a note"}
        placeholder={d.task ? "What has to be done" : "Write a note, @ to mention someone"}
        onDone={add}
        hooks={{ "data-s-notein": "" }}
      />
      <div className="nt-foot">
        {d.task ? (
          <>
            <Hit
              label={`Who does it: ${who}`}
              className="nt-pill line"
              aria-haspopup="dialog"
              data-nt-who-does=""
              onClick={e => setWhoBy(e.currentTarget)}
            >
              <Face who={member} size={20} />
              <span>{who.split(" ")[0]}</span>
              <Icon name="chevron-down" size={11} />
            </Hit>
            <Hit
              label={d.due ? `By ${dayText(d.due)}` : "No date"}
              className="nt-pill line"
              aria-haspopup="dialog"
              data-nt-due=""
              onClick={e => setDayBy(e.currentTarget)}
            >
              <Icon name="calendar" size={13} />
              <span>{dayText(d.due) || "No date"}</span>
              <Icon name="chevron-down" size={11} />
            </Hit>
          </>
        ) : (
          <>
            <Hit
              label="Mention"
              className="nt-pill"
              data-nt-mention=""
              onPointerDown={e => e.preventDefault()}
              onClick={() => writer.current?.mention()}
            >
              <Icon name="at-sign" size={13} />
              <span>Mention</span>
            </Hit>
            <Hit
              label="From the client"
              className="nt-pill line check"
              aria-pressed={d.client}
              data-s-notecl=""
              onClick={() => onChange({ client: !d.client })}
            >
              <i className="nt-ck">
                <Icon name="check" size={10} />
              </i>
              <span data-say="need:fromclient">From the client</span>
            </Hit>
          </>
        )}
        <span className="nt-sp" />
        <kbd>⌘ Enter</kbd>
        <Button
          kind="dark"
          label={d.task ? "Add task" : "Save note"}
          isDisabled={!d.text.trim()}
          data-s-noteadd=""
          onClick={add}
        />
      </div>
      {whoBy ? (
        <Choose
          by={whoBy}
          label="Who does it"
          options={props.team.map(m => ({ id: m.n, label: m.n, picture: <Face who={m} size={20} /> }))}
          chosen={[who]}
          onChange={([id]) => onChange({ who: id })}
          onClose={() => setWhoBy(null)}
        />
      ) : null}
      {dayBy ? (
        <DateTime
          by={dayBy}
          label="The day"
          day={d.due}
          onChange={due => onChange({ due })}
          onClose={() => setDayBy(null)}
        />
      ) : null}
    </section>
  );
}

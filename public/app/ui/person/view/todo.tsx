/* What is to do about this person: the app's own tasks that name them. */
import { useState } from "react";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Hit } from "../../../_kit/react/button.tsx";
import { Icon } from "../../../_kit/react/kit.tsx";
import { dueOf } from "../../need-dates.ts";
import { data } from "../../people/members.ts";
import { Section } from "./parts.tsx";

export function ToDo({ K, p }: { K: App; p: Person }) {
  const [text, setText] = useState(""),
    X = data(K),
    id = String(p.id),
    mine = X.tasks.filter(t => t.p === id),
    save = () => {
      X.save("tasks");
      K.redraw();
    };
  return (
    <Section className="pg-c" title="To do" said={mine.filter(t => !t.done).length || null}>
      {mine.map(t => (
        <Hit
          key={`${t.t}${t.on ?? ""}`}
          label={t.t}
          role="checkbox"
          aria-checked={!!t.done}
          className={`pg-td ${t.done ? "done" : ""}`}
          onClick={() => {
            t.done = !t.done;
            save();
          }}
        >
          <span className="pg-tdr">
            <i>{t.done ? <Icon name="check" size={11} /> : null}</i>
            <span>{t.t}</span>
            {t.on || t.due ? <small>{dueOf(t).said}</small> : null}
          </span>
        </Hit>
      ))}
      <form
        className="pg-add"
        onSubmit={e => {
          e.preventDefault();
          if (!text.trim()) return;
          X.tasks.push({
            t: text.trim().slice(0, 200),
            s: p.name,
            p: id,
            due: "",
            tone: "mute",
            ic: "bell",
            go: "o01-people"
          });
          setText("");
          save();
        }}
      >
        <Icon name="plus" size={14} />
        <input
          aria-label="Add something to do"
          placeholder="Add something to do"
          value={text}
          onChange={e => setText(e.target.value)}
        />
      </form>
    </Section>
  );
}

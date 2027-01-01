/* The notes of a need: each with who wrote it and when, the names it mentions as marks, the files it names, the meeting recorder's
   words, and Edit, Move to the top and Remove. */
import { useRef, useState } from "react";
import type { Member } from "../../../../../src/screen-types.ts";
import { Button, Hit } from "../../../_kit/react/button.tsx";
import { Face, Icon } from "../../../_kit/react/kit.tsx";
import { Menu } from "../../../_kit/react/popup.tsx";
import { Segment } from "../../../_kit/react/tabs.tsx";
import type { DocFile, DocNote } from "../../need-doc.ts";
import { plural } from "../../words.ts";
import { pieces } from "./text.ts";
import { type Mentionable, Writer, type WriterHandle } from "./writer.tsx";

export type Note = DocNote & { when: string };
export type Which = "all" | "team" | "client";

export type ListDoes = {
  person: (id: string) => void;
  file: (id: string) => void;
  recording: (noteId: string) => void;
  save: (noteId: string, text: string) => void;
  top: (noteId: string) => void;
  remove: (noteId: string) => void;
};

function Words({
  text,
  people,
  files,
  does
}: {
  text: string;
  people: Mentionable[];
  files: DocFile[];
  does: ListDoes;
}) {
  return pieces(text, people, files).map((p, i) => {
    const key = `${i}${p.text}`;
    if (p.mention) {
      const { name, initials, id } = p.mention,
        who = { n: name, i: initials };
      return id ? (
        <Hit key={key} label={name} className="nt-tag" data-nt-person={id} onClick={() => does.person(id)}>
          <Face who={who} size={20} />
          <span>{name}</span>
        </Hit>
      ) : (
        <span key={key} className="nt-tag">
          <Face who={who} size={20} />
          <span>{name}</span>
        </span>
      );
    }
    if (p.file) {
      const { file } = p;
      return (
        <Hit key={key} label={file.name} className="nt-file" data-nt-named={file.id} onClick={() => does.file(file.id)}>
          {file.name}
        </Hit>
      );
    }
    return p.text;
  });
}

function Edit(props: { note: Note; people: Mentionable[]; done: (text: string | null) => void }) {
  const [text, setText] = useState(props.note.text),
    handle = useRef<WriterHandle>(null),
    save = () => text.trim() && props.done(text);
  return (
    <div className="nt-edit">
      <Writer
        handle={handle}
        value={text}
        onChange={setText}
        people={props.people}
        label="Edit the note"
        placeholder="Write a note"
        onDone={save}
        onCancel={() => props.done(null)}
        autoFocus
        hooks={{ "data-nt-edit": "" }}
      />
      <div className="nt-foot">
        <Button kind="quiet" small icon="at-sign" label="Mention" onClick={() => handle.current?.mention()} />
        <span className="nt-sp" />
        <Button small label="Cancel" onClick={() => props.done(null)} />
        <Button kind="dark" small label="Save" isDisabled={!text.trim()} data-nt-save="" onClick={save} />
      </div>
    </div>
  );
}

function Row(props: { note: Note; who: Member; people: Mentionable[]; files: DocFile[]; does: ListDoes }) {
  const { note: n, who, does } = props,
    [by, setBy] = useState<HTMLElement | null>(null),
    [editing, setEditing] = useState(false),
    tasks = n.todos ?? [];
  return (
    <article className="nt-note" data-s-note="" data-nid={n.id}>
      <Face who={who} size={28} />
      <div>
        <header>
          <b>{n.who}</b>
          <small>{n.when}</small>
          {n.tag === "Client" ? (
            <span className="nt-cl">
              <Icon name="building-2" size={12} />
              From the client
            </span>
          ) : null}
          <span className="nt-sp" />
          <Button
            kind="icon"
            small
            icon="ellipsis"
            label="Actions on this note"
            aria-haspopup="menu"
            className={`nt-more ${by ? "open" : ""}`}
            onClick={e => setBy(e.currentTarget)}
          />
        </header>
        {editing ? (
          <Edit
            note={n}
            people={props.people}
            done={text => {
              if (text != null) does.save(n.id, text);
              setEditing(false);
            }}
          />
        ) : (
          <p>
            {n.title ? <b className="nt-title">{n.title}</b> : null}
            <Words text={n.text} people={props.people} files={props.files} does={does} />
          </p>
        )}
        {n.recorder ? (
          <div className="nt-rec">
            {n.link ? (
              <Button
                kind="icon"
                small
                icon="play"
                label="Open the recording"
                data-nt-rec=""
                onClick={() => does.recording(n.id)}
              />
            ) : (
              <Icon name="mic" />
            )}
            <small>Written by the meeting recorder</small>
          </div>
        ) : null}
        {tasks.length ? (
          <small className="nt-count">
            <Icon name="list-checks" size={13} />
            {plural(tasks.length, "task")}, {tasks.filter(t => t.c).length} done
          </small>
        ) : null}
      </div>
      {by ? (
        <Menu
          by={by}
          label="Actions on this note"
          onClose={() => setBy(null)}
          items={[
            { label: "Edit", icon: "pencil", run: () => setEditing(true), hooks: { "data-nt-act": "edit" } },
            { label: "Move to the top", icon: "pin", run: () => does.top(n.id), hooks: { "data-nt-act": "top" } },
            { label: "Remove", icon: "trash-2", run: () => does.remove(n.id), hooks: { "data-nt-act": "remove" } }
          ]}
        />
      ) : null}
    </article>
  );
}

export function NoteList(props: {
  notes: Note[];
  which: Which;
  onWhich: (w: Which) => void;
  whoOf: (n: Note) => Member;
  people: Mentionable[];
  files: DocFile[];
  does: ListDoes;
}) {
  const client = props.notes.filter(n => n.tag === "Client"),
    team = props.notes.filter(n => n.tag !== "Client"),
    shown = props.which === "client" ? client : props.which === "team" ? team : props.notes;
  return (
    <section className="nt-card nt-list" data-s-nlist="">
      <header>
        <h2>Notes</h2>
        <Segment
          label="Which notes"
          value={props.which}
          onChange={props.onWhich}
          items={(
            [
              ["all", "All", props.notes.length],
              ["team", "Team", team.length],
              ["client", "Client", client.length]
            ] as const
          ).map(([id, label, count]) => ({ id, label, count, hooks: { "data-s-nf": id } }))}
        />
      </header>
      {shown.map(n => (
        <Row key={n.id} note={n} who={props.whoOf(n)} people={props.people} files={props.files} does={props.does} />
      ))}
      {shown.length ? null : (
        <div className="nt-none" data-s-nonote="">
          <Icon name="notebook-pen" size={22} />
          <strong>No note yet</strong>
        </div>
      )}
    </section>
  );
}

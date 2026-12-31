/* The Notes part of one need: a note or a task to write, the notes, and the tasks at the right. They are kept by the need's document;
   a name written with "@" is a mark, and a person of the need opens their panel. */
import { useEffect, useState } from "react";
import type { Member } from "../../../../src/screen-types.ts";
import { TEAM } from "../../_kit/team.ts";
import { O01NEEDDOC } from "../need-doc.ts";
import { PersonPanel } from "../person/panel.tsx";
import { initials } from "../person-notes.ts";
import { O01NEEDPPL, O01NEEDPAGE as P } from "../screen-need.ts";
import { addTask, book, editNote, removeFile, removeNote, tasksOf, tickTask, topNote, written } from "./notes/book.ts";
import { Compose, EMPTY, useDraft } from "./notes/compose.tsx";
import { Files } from "./notes/files.tsx";
import { type ListDoes, type Note, NoteList, type Which } from "./notes/list.tsx";
import { Player } from "./notes/player.tsx";
import { addRecording, recordings, removeRecording } from "./notes/recordings.ts";
import { Tasks } from "./notes/tasks.tsx";
import type { Mentionable } from "./notes/writer.tsx";
import { docId, noteList } from "./notes-of.ts";
import type { PartOf } from "./parts.tsx";
import "./notes/notes.css";

export function Notes({ K, n, bump }: PartOf) {
  const id = docId(n),
    [draft, change] = useDraft(String(id)),
    [which, setWhich] = useState<Which>("all"),
    [person, setPerson] = useState<string | null>(null),
    [recording, setRecording] = useState<string | null>(null),
    all = noteList(n),
    { files, me } = book(id),
    team: Member[] = TEAM?.members ?? [],
    people: Mentionable[] = [
      ...team.map(m => ({
        name: m.n,
        said: m.me ? "You" : (TEAM?.name ?? ""),
        group: "Team" as const,
        initials: m.i
      })),
      ...O01NEEDPPL.of(n).people.map(p => ({
        name: p.name,
        said: p.headline || p.current || "",
        group: "People in this need" as const,
        initials: p.initials || initials(p.name),
        id: String(p.id)
      }))
    ],
    whoOf = (o: Note): Member => team.find(m => m.n === o.who) ?? { n: o.who, i: initials(o.who), me: o.who === me };

  /* a window left open goes with the tab */
  useEffect(() => () => O01NEEDDOC.closeViewer(), []);

  const add = () => {
    const text = draft.text.trim();
    if (!text) return;
    if (draft.task) {
      const named = team.find(m => text.includes(`@${m.n}`))?.n,
        said = named ? text.replace(`@${named}`, "").replace(/\s+/g, " ").trim() || text : text;
      addTask(id, said, draft.who || named || me, draft.due);
    } else O01NEEDDOC.addNote(id, text, draft.client ? "Client" : "");
    change(EMPTY);
    setWhich("all");
    bump();
    K.toast(draft.task ? "Task added" : "Note saved");
  };

  const does: ListDoes = {
    person: setPerson,
    file: fid => {
      O01NEEDDOC.openFile(id, fid);
    },
    recording: noteId => {
      O01NEEDDOC.openRecording(id, noteId, bump);
    },
    save: (noteId, text) => {
      editNote(id, noteId, text);
      bump();
    },
    top: noteId => {
      topNote(id, noteId);
      bump();
    },
    remove: noteId => {
      const back = removeNote(id, noteId);
      bump();
      if (back)
        K.toast("Note removed", () => {
          back();
          bump();
        });
    }
  };

  return (
    <div className="nt" data-s-notes="">
      <div className="nt-main">
        <Compose draft={draft} onChange={change} people={people} team={team} me={me} onAdd={add} />
        <NoteList
          notes={written(all)}
          which={which}
          onWhich={setWhich}
          whoOf={whoOf}
          people={people}
          files={files}
          does={does}
        />
      </div>
      <div className="nt-side">
        <Tasks
          tasks={tasksOf(all)}
          people={people}
          off={P.shut(n)}
          onTick={(noteId, i) => {
            tickTask(id, noteId, i);
            bump();
          }}
        />
        <Files
          recordings={recordings(id)}
          onRecording={setRecording}
          onLink={link => {
            addRecording(id, link);
            bump();
          }}
          onRemoveRecording={rid => {
            const back = removeRecording(id, rid);
            setRecording(r => (r === rid ? null : r));
            bump();
            if (back)
              K.toast("Recording removed", () => {
                back();
                bump();
              });
          }}
          files={files}
          off={P.shut(n)}
          onAdd={async picked => {
            for (const f of picked) if (!(await O01NEEDDOC.addFile(id, f))) K.toast(`${f.name}: 5 MB at most`);
            bump();
          }}
          onOpen={does.file}
          onRemove={fid => {
            const back = removeFile(id, fid);
            bump();
            if (back)
              K.toast("File removed", () => {
                back();
                bump();
              });
          }}
        />
      </div>
      {recording ? (
        <Player need={id} id={recording} off={P.shut(n)} onClose={() => setRecording(null)} onChange={bump} />
      ) : null}
      {person ? (
        <PersonPanel
          key={person}
          K={K}
          person={person}
          need={P.data(K).needs.indexOf(n)}
          onClose={() => setPerson(null)}
        />
      ) : null}
    </div>
  );
}

/* The notes and tasks of one need as the tab reads and changes them. They are kept by the need's document (need-doc.ts), which merges two
   people's writing by the id of each note; this file only says what each change does. */
import { type DocNote, type DocTodo, O01NEEDDOC } from "../../need-doc.ts";

export type Task = { note: DocNote; todo: DocTodo; i: number };

const newId = () => crypto.randomUUID().slice(0, 8);

/** what a list shows: the newest first, a note moved to the top before them */
export const ordered = <T extends DocNote>(notes: T[]): T[] =>
  [...notes].sort((a, b) => String(b.top || b.at).localeCompare(String(a.top || a.at)));

/** the notes with words; a task alone is no note */
export const written = <T extends DocNote>(notes: T[]): T[] => ordered(notes).filter(n => n.text);

export const tasksOf = (notes: DocNote[]): Task[] =>
  ordered(notes).flatMap(note => (note.todos || []).map((todo, i) => ({ note, todo, i })));

export const book = (id: string | number) => O01NEEDDOC.noteBook(id);

export const addTask = (id: string | number, x: string, who: string, due: string) =>
  O01NEEDDOC.addNote(id, "", "", { todos: [{ id: newId(), x, c: false, who, due }] });

export function editNote(id: string | number, noteId: string, text: string) {
  const b = book(id),
    n = b.notes.find(x => x.id === noteId);
  if (!n || !text.trim()) return;
  n.text = text.trim();
  b.save();
}

export function topNote(id: string | number, noteId: string) {
  const b = book(id),
    n = b.notes.find(x => x.id === noteId);
  if (!n) return;
  n.top = new Date().toISOString();
  b.save();
}

/** takes a file off the need and gives back the way to put it back; its bytes stay, so that Undo brings it back whole */
export function removeFile(id: string | number, fileId: string): (() => void) | null {
  const b = book(id),
    i = b.files.findIndex(x => x.id === fileId);
  if (i < 0) return null;
  const [gone] = b.files.splice(i, 1);
  b.save();
  return () => {
    const now = book(id);
    if (now.files.some(x => x.id === gone.id)) return;
    now.files.splice(Math.min(i, now.files.length), 0, gone);
    now.save();
  };
}

/** takes a note away and gives back the way to put it where it was */
export function removeNote(id: string | number, noteId: string): (() => void) | null {
  const b = book(id),
    i = b.notes.findIndex(x => x.id === noteId);
  if (i < 0) return null;
  const [gone] = b.notes.splice(i, 1);
  b.save();
  return () => {
    const now = book(id);
    if (now.notes.some(x => x.id === gone.id)) return;
    now.notes.splice(Math.min(i, now.notes.length), 0, gone);
    now.save();
  };
}

export function tickTask(id: string | number, noteId: string, i: number) {
  const b = book(id),
    t = b.notes.find(x => x.id === noteId)?.todos?.[i];
  if (!t) return;
  t.c = !t.c;
  b.save();
}

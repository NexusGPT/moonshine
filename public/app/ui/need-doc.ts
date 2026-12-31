/* The notes and the job text of a need, and the viewer of files: what the screens call. The parts are in need-doc/. */
import type { App } from "../../../src/screen-types.ts";
import { addFile } from "./need-doc/files.ts";
import { kindOf } from "./need-doc/kinds.ts";
import { addNote, noteBook, notes } from "./need-doc/notes.ts";
import { docFor, documentId, persist } from "./need-doc/store.ts";
import type { Detail, DocFile, DocNote } from "./need-doc/types.ts";
import { type ViewerHandle, viewer } from "./need-doc/viewer/mount.tsx";

export type { Detail, Doc, DocFile, DocNote, DocTodo } from "./need-doc/types.ts";

export type NeedDoc = {
  documentId: typeof documentId;
  /** The viewer's window for any list of files. files: [{ id, name, mime, size, read() }] (read only for the file that is opened; kind
      comes from the name and mime). key: the file to open at once. onChange: "viewer-open" | "viewer-close" (detail.key). */
  openFiles(o: {
    id?: string;
    files: (Omit<DocFile, "kind"> & { kind?: string })[];
    key?: string;
    K?: App;
    onChange?: (kind: string, detail?: Detail) => void;
  }): ViewerHandle | null;
  addNote: typeof addNote;
  notes: typeof notes;
  /** the notes and files as kept now, and the way to keep a change */
  noteBook: typeof noteBook;
  /** null when the file is larger than 5 MB */
  addFile: typeof addFile;
  /** a file, or the recording of a note, of this need: in a window over the page */
  openFile(needId: unknown, fileId: string): boolean;
  /** onTick: told after an action point is ticked in the window, so that the page behind shows it */
  openRecording(needId: unknown, noteId: string, onTick?: () => void): boolean;
  /** takes the window away, when the screen it was opened from leaves */
  closeViewer(): void;
};

/* the one viewer a need opens: a recording or a file of it */
let shown: ViewerHandle | null = null;
function show(needId: unknown, key: string, note?: DocNote, told?: () => void) {
  shown?.destroy();
  shown = viewer({
    id: String(needId),
    files: note ? [] : docFor(needId).files,
    note,
    onTick: () => {
      void persist(needId);
      told?.();
    }
  });
  shown.open(key);
  return true;
}

export const O01NEEDDOC: NeedDoc = {
  documentId,
  openFiles(o) {
    if (!o || !Array.isArray(o.files)) return null;
    const files = o.files.map(f => Object.assign({}, f, { kind: f.kind || kindOf(f.name, f.mime) }));
    const handle = viewer({ id: `files.${o.id || "x"}`, files, onChange: o.onChange });
    if (o.key) handle.open(o.key);
    return handle;
  },
  addNote,
  notes,
  noteBook,
  addFile,
  openFile(needId, fileId) {
    return docFor(needId).files.some(f => f.id === fileId) && show(needId, fileId);
  },
  openRecording(needId, noteId, onTick) {
    const note = docFor(needId).notes.find(x => x.id === noteId);
    return !!note && show(needId, `note:${noteId}`, note, onTick);
  },
  closeViewer() {
    shown?.destroy();
    shown = null;
  }
};

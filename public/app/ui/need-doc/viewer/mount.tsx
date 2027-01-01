/* The one viewer of the app, in a window over the darkened page: a picture, a PDF, a PowerPoint, a Word file, a text, a
   recording. A file is read only when it is opened. A note of a need may open the recording of its call in it. */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Detail, DocFile, DocNote, ViewPlace } from "../types.ts";
import { Shell } from "./shell.tsx";
import "./viewer.css";
import "./pages.css";

export type ViewerHandle = { open(key: string): void; close(): void; destroy(): void };

/** where the person was in each file */
const places = new Map<string, ViewPlace>();

export type Given = {
  id: string | number;
  files: DocFile[];
  /** a note whose recording is shown: its summary and its to-dos stand under the player */
  note?: DocNote;
  /** a to-do under the recording was ticked */
  onTick?: () => void;
  onChange?: (kind: string, detail?: Detail) => void;
};

export function viewer(given: Given): ViewerHandle {
  const { id, onChange } = given,
    home = document.createElement("div");
  home.className = "ned-home";
  const root = createRoot(home);
  let key: string | null = null,
    gone = false;

  const place = (of: string) => {
    let p = places.get(`${id}|${of}`);
    if (!p) {
      p = {};
      places.set(`${id}|${of}`, p);
    }
    return p;
  };
  const fire = (kind: "viewer-open" | "viewer-close") => {
    try {
      onChange?.(kind, key === null ? {} : { key });
    } catch (e) {
      console.error(e);
    }
  };
  /* nothing stands in the page while nothing is shown */
  const draw = () => {
    if (key !== null && !home.isConnected) document.body.appendChild(home);
    flushSync(() =>
      root.render(key === null ? null : <Shell {...given} shown={key} place={place} open={open} close={close} />)
    );
    if (key === null) home.remove();
  };
  function open(next: string) {
    const there = next.startsWith("note:") ? !!given.note : given.files.some(f => f.id === next);
    if (gone || !there || key === next) return;
    key = next;
    draw();
    fire("viewer-open");
  }
  function close() {
    if (key === null) return;
    key = null;
    draw();
    fire("viewer-close");
  }
  return {
    open,
    close,
    destroy() {
      if (gone) return;
      gone = true;
      /* a destroy can come while React is drawing the caller */
      queueMicrotask(() => root.unmount());
      home.remove();
    }
  };
}

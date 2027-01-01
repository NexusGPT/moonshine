/* A file dropped on the need's page, or pasted there, joins the need's files. A part that takes a drop or a paste of its own, and the
   panels over the page, keep theirs. */
import { useEffect, useRef } from "react";
import type { App, Need } from "../../../../src/screen-types.ts";
import { O01NEEDDOC } from "../need-doc.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { docId } from "./notes-of.ts";
import "./notes/notes.css";

const over = (e: Event) => e.target instanceof Element && !!e.target.closest("[popover], dialog");
const carries = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files") && !e.defaultPrevented && !over(e);

export function DropFiles({ K, n, bump }: { K: App; n: Need; bump: () => void }) {
  const box = useRef<HTMLDivElement>(null),
    shut = P.shut(n);
  useEffect(() => {
    if (shut) return;
    const id = docId(n),
      show = (on: boolean) => {
        if (box.current && box.current.matches(":popover-open") !== on) box.current.togglePopover(on);
      };
    const add = async (files: File[]) => {
      let kept = 0;
      for (const f of files)
        if (await O01NEEDDOC.addFile(id, f)) kept++;
        else K.toast(`${f.name}: 5 MB at most`);
      if (!kept) return;
      bump();
      K.toast(kept === 1 ? "File added to this need" : `${kept} files added to this need`);
    };
    const listening = new AbortController(),
      { signal } = listening;
    addEventListener(
      "dragover",
      e => {
        if (!carries(e)) return;
        e.preventDefault();
        show(true);
      },
      { signal }
    );
    /* the drag left the window */
    addEventListener("dragleave", e => e.relatedTarget || show(false), { signal });
    addEventListener("dragend", () => show(false), { signal });
    addEventListener(
      "drop",
      e => {
        show(false);
        if (!carries(e) || !e.dataTransfer?.files.length) return;
        e.preventDefault();
        add([...e.dataTransfer.files]);
      },
      { signal }
    );
    addEventListener(
      "paste",
      e => {
        const data = e.clipboardData;
        /* words copied from a document can carry a picture of themselves: those are a paste of words */
        if (!data?.files.length || data.types.includes("text/plain") || e.defaultPrevented || over(e)) return;
        e.preventDefault();
        add([...data.files]);
      },
      { signal }
    );
    return () => {
      listening.abort();
      show(false);
    };
  }, [K, n, bump, shut]);
  return (
    <div ref={box} popover="manual" className="nt-dropping">
      <p data-nt-dropping="">Drop to add to this need</p>
    </div>
  );
}

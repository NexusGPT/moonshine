/* The line above People, for the day an import can be undone: a window closed by mistake does not cost the undo. An administrator sees
   the import of a colleague too: the line says whose it is, and its undo asks first. */
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useEffect, useRef, useState } from "react";
import type { LastImport } from "../../../../src/contracts/import.ts";
import { O01COPY } from "../copy.ts";
import { SaidLine } from "../missing.tsx";
import { focusIn, type Said } from "../not-connected.ts";
import { addedSaid, undoImport } from "./undo.ts";

const last = (): Promise<LastImport | null> =>
  fetch("/api/v3/import/last", { credentials: "same-origin" })
    .then(async r => (r.ok ? (await r.json()).last : null))
    .catch(() => null);

export function LastImportLine() {
  const [one, setOne] = useState<LastImport | null>(null),
    [said, setSaid] = useState<Said | null>(null),
    [busy, setBusy] = useState(false),
    [sure, setSure] = useState(false),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (O01COPY.mode !== "real") return;
    let here = true;
    const read = () => {
      setSaid(null);
      void last().then(l => here && setOne(l));
    };
    read();
    document.addEventListener("app:imported", read);
    return () => {
      here = false;
      document.removeEventListener("app:imported", read);
    };
  }, []);
  const undo = async () => {
    setSure(false);
    if (busy || !one) return;
    setBusy(true);
    const end = await undoImport(one.id);
    setBusy(false);
    if ("said" in end) return setSaid({ icon: "check", words: end.said });
    if (end.over) setOne(null);
    setSaid({ icon: "triangle-alert", tone: "bad", words: end.failed });
  };
  const act = one && { says: "Undo", name: "Undo the import", busy, press: () => (one.by ? setSure(true) : undo()) };
  /* "Undo" went with what it undid: a keyboard and a screen reader stay on the line that says so */
  useEffect(() => {
    if (said && document.activeElement === document.body && box.current) focusIn(box.current);
  }, [said]);
  if (!one && !said) return null;
  const line: Said = said ?? {
    icon: "file-up",
    words: one ? `${addedSaid(one)} from ${one.file}${one.by ? ` by ${one.by}` : ""}` : ""
  };
  return (
    <div ref={box} data-im-last="">
      <SaidLine said={act && (!said || said.tone === "bad") ? { ...line, act } : line} />
      {one?.by ? (
        <AlertDialog
          isOpen={sure}
          title={`Undo the import of ${one.by}?`}
          description={`${addedSaid(one)} from ${one.file}. The undo takes back all of it. Whoever the agency works with, has a note about, or a later file names stays.`}
          cancelLabel="Keep it"
          actionLabel="Undo their import"
          onAction={undo}
          onOpenChange={setSure}
        />
      ) : null}
    </div>
  );
}

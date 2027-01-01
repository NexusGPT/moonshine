/* A Word file: its pages as Word lays them out, made harmless and moved into one closed frame, scaled to the width; zoom, page n of N. */
import { useEffect, useRef, useState } from "react";
import { bytesOf } from "../bytes.ts";
import { BLANK, closedFrame, DOCX_CSS, docxLib, paintFirst, SAFE, tame } from "../office-safe.ts";
import type { Drawn } from "./body.tsx";
import { Bar, Busy, usePaging, useZoom } from "./paged.tsx";
import { Loading } from "./parts.tsx";

const OPTIONS = {
  className: "ned-dx",
  inWrapper: true,
  breakPages: true,
  ignoreLastRenderedPageBreak: true,
  renderHeaders: true,
  renderFooters: true,
  renderFootnotes: true,
  renderEndnotes: true,
  useBase64URL: false,
  experimental: false
};
/* a bullet in Word's Symbol fonts shows as an empty box on a Mac: the same mark from the page's font */
const MARKS: { [c: string]: string } = {
  "\uf0b7": "•",
  "\uf0a7": "▪",
  "\uf0d8": "➢",
  "\uf076": "❖",
  "\uf0fc": "✓",
  "\uf06e": "■",
  "\uf071": "□"
};

/** the file's styles and pages, drawn in detached boxes; a picture it does not hold gets a blank in its place, never a request */
async function readDocx(u: Uint8Array<ArrayBuffer>) {
  const lib = await docxLib(),
    sheet = document.createElement("div"),
    pages = document.createElement("div");
  pages.className = "ned-dxw";
  const file = await lib.parseAsync(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength), OPTIONS);
  for (const k of ["loadDocumentImage", "loadNumberingImage"] as const) {
    const load = file[k];
    if (typeof load === "function")
      file[k] = async (...a: string[]) => {
        const url = await load.apply(file, a).catch(() => null);
        return SAFE(url) ? url : BLANK;
      };
  }
  for (const node of await lib.renderDocument(file, OPTIONS))
    (node.nodeName === "STYLE" ? sheet : pages).appendChild(node);
  if (!pages.querySelector("section")) throw new Error("no page");
  for (const s of sheet.querySelectorAll("style")) {
    const was = s.textContent ?? "",
      now = was
        .replace(/[\uf000-\uf0ff]/g, c => MARKS[c] ?? c)
        .replace(/font-family:\s*["']?(Symbol|Wingdings)["']?\s*;/gi, "");
    if (now !== was) s.textContent = now;
  }
  tame(sheet);
  tame(pages);
  return { sheet, pages };
}

export function Word({ id, file, place, ready, busy, fail }: Drawn & { busy?: string; fail: () => void }) {
  const pages = useRef<HTMLDivElement>(null),
    host = useRef<HTMLDivElement>(null),
    inside = useRef<{ frame: HTMLIFrameElement; doc: HTMLElement; marks: HTMLElement[] } | null>(null),
    [shape, setShape] = useState<{ count: number; width: number } | null>(null),
    zoom = useZoom(place, pages, shape?.width ?? 0, [0.25, 2]),
    paging = usePaging(place, pages, shape?.count ?? 0),
    now = useRef({ ready, fail, busy, go: paging.go });
  now.current = { ready, fail, busy, go: paging.go };
  useEffect(() => {
    let stop = false;
    (async () => {
      if (now.current.busy) await paintFirst();
      const bytes = bytesOf(id, file);
      if (!bytes) throw new Error("no bytes");
      const made = await readDocx(bytes),
        into = host.current;
      if (stop || !into) return;
      const frame = closedFrame(into, "ned-dxf", DOCX_CSS);
      for (const n of [...made.sheet.childNodes]) frame.doc.head.appendChild(frame.doc.adoptNode(n));
      frame.doc.body.appendChild(frame.doc.adoptNode(made.pages));
      tame(frame.doc.body);
      /* in the frame now: they are not elements of this window's kind */
      const sections: NodeListOf<HTMLElement> = made.pages.querySelectorAll("section.ned-dx"),
        list = [...sections];
      /* one mark for each page over the frame, so the page in view is read as for the other files */
      const marks = list.map((_, i) => {
        const m = document.createElement("i");
        m.className = "ned-dxm";
        m.dataset.nedPage = String(i + 1);
        into.appendChild(m);
        return m;
      });
      inside.current = { frame: frame.el, doc: made.pages, marks };
      setShape({ count: list.length, width: Math.max(1, ...list.map(s => s.offsetWidth)) });
      now.current.ready();
    })().catch(() => {
      if (!stop) now.current.fail();
    });
    return () => {
      stop = true;
      inside.current?.frame.remove();
      for (const m of inside.current?.marks ?? []) m.remove();
      inside.current = null;
    };
  }, [id, file]);
  /* the frame takes the height (and, zoomed in, the width) of the pages, so the viewer's own scroll moves them */
  useEffect(() => {
    const at = inside.current,
      box = pages.current;
    if (!shape || !at || !box) return;
    at.doc.style.zoom = String(zoom.zoom);
    const r = at.doc.getBoundingClientRect();
    at.frame.style.height = `${Math.ceil(r.height)}px`;
    at.frame.style.width = `${Math.max(box.clientWidth, Math.ceil(r.width))}px`;
    const sections: NodeListOf<HTMLElement> = at.doc.querySelectorAll("section.ned-dx");
    for (const [i, s] of [...sections].entries()) {
      const m = at.marks[i];
      if (m) m.style.top = `${s.getBoundingClientRect().top}px`;
    }
  }, [shape, zoom.zoom]);
  useEffect(() => {
    if (shape && place.page && place.page > 1) now.current.go(place.page, false);
  }, [shape, place]);
  return (
    <>
      <Bar word="Page" arrows count={shape?.count ?? 0} zoom={zoom} paging={paging} />
      <div className="ned-pdfm">
        <div className="ned-pages ned-docx" ref={pages} onScroll={paging.onScroll}>
          {shape ? null : (
            <>
              <Loading />
              {busy ? <Busy name={busy} /> : null}
            </>
          )}
          <div className="ned-dxh" ref={host} />
        </div>
      </div>
    </>
  );
}

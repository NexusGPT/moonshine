/* A PowerPoint or Word file can do nothing but be looked at. The readers draw into a closed frame of their own: nothing runs in it,
   it asks for nothing, links are inert, and every picture or url that points outside the file is dropped. */
import type { DocxLib, PdfLib, PptxLib } from "./types.ts";
/* ---------- the PDF library, loaded the first time a PDF is near ---------- */
export let pdfP: Promise<PdfLib> | null = null;
export const pdfLib = () => {
  pdfP ??= import("../pdf-lib.ts").catch(e => {
    pdfP = null;
    throw e;
  });
  return pdfP;
};
export const warmPdf = () => void pdfLib().catch(() => {});
/*
 The old binary forms (.ppt, .doc) keep Download with one line that says why. */
export const VROOT = new URL(`${import.meta.env?.BASE_URL ?? "/"}app/_vendor/`, location.href).href;
export let pptxP: Promise<PptxLib> | null = null,
  docxP: Promise<DocxLib> | null = null;
export const pptxLib = () => {
  pptxP ??= import(/* @vite-ignore */ `${VROOT}pptx-renderer/pptx-renderer.min.mjs`).catch(e => {
    pptxP = null;
    throw e;
  });
  return pptxP;
};
export const docxLib = () => {
  docxP ??= import(/* @vite-ignore */ `${VROOT}docx-preview/docx-preview.min.mjs`).catch(e => {
    docxP = null;
    throw e;
  });
  return docxP;
};
/* viewer-safe: a PowerPoint or Word file can do nothing but be looked at. The readers run in this page but draw INTO a closed frame of their own:
 sandbox="allow-same-origin" only (nothing runs in it, it opens nothing), its document written here with a strict policy as its first tag (no request at all;
 pictures and fonts only from the file's own blob: and data:). Before anything is shown, every link is made inert (its address kept as a tip), every picture
 that points outside the file is dropped and every outside url() of a style is removed. A file over OFFICE_DRAW_MAX bytes is drawn only on a click. */
export const OFFICE_DRAW_MAX = 8000000; /* bytes; the row for docs/CONSTANTS.md is in the viewer-safe handover */
export const FRAME_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:";
export const FRAME_CSS =
  "html,body{margin:0;padding:0;background:transparent}body{font:400 16px/normal Arial,Helvetica,sans-serif;color:#000;text-align:left;overflow:hidden}:root:root *,:root:root *::before,:root:root *::after{box-sizing:content-box}a{color:inherit;cursor:text}@keyframes ned-fade{from{opacity:0}to{opacity:1}}html.still *{animation:none!important}@media (prefers-reduced-motion:reduce){*{animation:none!important}}";
export const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
export const SAFE = (x: unknown) => {
  const u = String(x == null ? "" : x).trim();
  return /^(blob:|data:)/i.test(u) && u !== BLANK;
};
/* fix-batch S2: a CSS escape that spells a letter, a digit, "-", "_" or "@" is read first (u\72l( and \75rl( are url(, @\69mport is @import),
 then every @import, every url() that does not point at data:, blob: or # and every image-set() (also -webkit-, which takes a plain string address) is removed */
export const cssUnesc = (t: string) =>
  String(t)
    .replace(/\\([0-9a-fA-F]{1,6})[ \t\n\r\f]?/g, (m, h) => {
      const c = parseInt(h, 16),
        ch = c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : "";
      return /^[\w@-]$/.test(ch) ? ch : m;
    })
    .replace(
      /\\([g-zG-Z_@-])/g,
      "$1"
    ); /* a backslash before a hex digit starts a hex escape: kept when it spells something else */
export const dropFn = (t: string, re: RegExp) => {
  for (let m = re.exec(t); m; m = re.exec(t)) {
    let i = m.index + m[0].length,
      d = 1;
    while (i < t.length && d) {
      const ch = t[i];
      if (ch === "(") d++;
      else if (ch === ")") d--;
      else if (ch === '"' || ch === "'") {
        const j = t.indexOf(ch, i + 1);
        i = j < 0 ? t.length - 1 : j;
      }
      i++;
    }
    t = `${t.slice(0, m.index)}none${t.slice(i)}`;
    re.lastIndex = m.index + 4;
  }
  return t;
};
export const tameCss = (t: string) =>
  dropFn(
    cssUnesc(t)
      .replace(/@import[^;]*;?/gi, "")
      .replace(/url\(\s*(?!['"]?\s*(?:data:|blob:|#))[^)]*\)/gi, "none"),
    /(?:-webkit-)?image-set\(/gi
  );
export function tame<T extends ParentNode>(root: T): T {
  root.querySelectorAll("script,iframe,frame,frameset,object,embed,applet,link,base,meta,form,portal").forEach(n => {
    n.remove();
  });
  root.querySelectorAll("img").forEach(n => {
    if (!SAFE(n.getAttribute("src"))) n.remove();
  });
  root.querySelectorAll("*").forEach(e => {
    if (e.localName === "style") {
      const t = e.textContent ?? "",
        u = tameCss(t);
      if (u !== t) e.textContent = u;
    }
    for (const a of [...e.attributes]) {
      const n = a.name.toLowerCase(),
        ref = /^(image|feimage|use)$/i.test(e.localName);
      if (
        n.startsWith("on") ||
        n === "srcset" ||
        n === "ping" ||
        n === "action" ||
        n === "formaction" ||
        n === "target"
      )
        e.removeAttribute(a.name);
      else if (n === "href" || n === "xlink:href") {
        if (ref && (SAFE(a.value) || /^#/.test(a.value))) continue;
        if (ref) {
          e.remove();
          break;
        }
        if (a.value && !e.getAttribute("title")) e.setAttribute("title", a.value);
        e.removeAttribute(a.name);
      } else if ((n === "src" || n === "poster" || n === "background" || n === "data") && !SAFE(a.value))
        e.removeAttribute(a.name);
      else if (n === "style") {
        const u = tameCss(a.value);
        if (u !== a.value) e.setAttribute("style", u);
      } /* fix-batch S2: an escaped form is found only by tameCss itself */
    }
  });
  return root;
}
/* the closed frame: put in its host first, then its document written with the policy as the first tag of its head */
export function closedFrame(host: Element, cls: string, css?: string) {
  const f = document.createElement("iframe");
  f.className = cls;
  f.setAttribute("sandbox", "allow-same-origin");
  f.setAttribute("referrerpolicy", "no-referrer");
  f.setAttribute("title", "File page");
  host.appendChild(f);
  const d = f.contentDocument;
  if (!d) throw new Error("no frame document");
  d.open();
  d.write(
    `<!doctype html><html${document.documentElement.classList.contains("still") ? ' class="still"' : ""}><head><meta http-equiv="Content-Security-Policy" content="${FRAME_CSP}"><style>${FRAME_CSS}${css || ""}</style></head><body></body></html>`
  );
  d.close();
  /* Escape and the arrows typed while the frame has the focus still reach the viewer */
  d.addEventListener("keydown", e => {
    if (e.key === "Escape" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: e.key, shiftKey: e.shiftKey, bubbles: true, cancelable: true })
      );
    }
  });
  return { el: f, doc: d };
}
export const DOCX_CSS =
  ".ned-dxw{width:max-content;margin:0 auto}.ned-dxw .ned-dx-wrapper{background:none;padding:12px 0;display:flex;flex-direction:column;align-items:center;gap:12px}.ned-dxw .ned-dx-wrapper>section.ned-dx{margin:0;box-shadow:0 1px 3px rgba(16,24,40,.12),0 8px 20px -10px rgba(16,24,40,.2);animation:ned-fade .18s cubic-bezier(.2,.8,.2,1)}";
export const paintFirst = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 40)));
export const legacyOf = (name: string | null | undefined, kind: string) => {
  const e = ((/\.([a-z0-9]+)$/i.exec(name || "") || [])[1] || "").toLowerCase();
  return kind === "slides" && e === "ppt" ? "PowerPoint" : kind === "doc" && e === "doc" ? "Word" : "";
};

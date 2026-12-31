/* The small parts the block editor is made of: its elements, its icons, the caret and the list of blocks "/" offers. */

export const uid = () => Math.random().toString(36).slice(2, 9);
export const ESC_OF: { [c: string]: string } = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s: unknown) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC_OF[c]);
export const el$ = (html: string) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  const e = t.content.firstElementChild;
  if (!(e instanceof HTMLElement)) throw new Error("no element");
  return e;
};
/* the same, for an input */
export const closestIn = (e: Event, sel: string) => {
  const m = closest(e, sel);
  return m instanceof HTMLInputElement ? m : null;
};
/* the nearest matching element of an event the code reads into without a check: it fails the same way when there is none */
export const must = (e: Event, sel: string) => {
  const m = closest(e, sel);
  if (!m) throw new TypeError(`no ${sel}`);
  return m;
};
/* true when the event happened inside the element */
export const inside = (el: Element, e: Event) => e.target instanceof Node && el.contains(e.target);
/* the nearest ancestor a built element is known to have */
export const ancestor = (el: Element, sel: string) => {
  const e = el.closest(sel);
  if (!(e instanceof HTMLElement)) throw new Error(`missing ${sel}`);
  return e;
};
/* the nearest element of the event's target that matches (null when the target is no element) */
export const closest = (e: Event, sel: string) => {
  const m = e.target instanceof Element ? e.target.closest(sel) : null;
  return m instanceof HTMLElement ? m : null;
};
/* the element a built document is known to hold */
export const holdOf = <T extends HTMLElement>(r: ParentNode, sel: string, C: new () => T): T => {
  const e = r.querySelector(sel);
  if (!(e instanceof C)) throw new Error(`missing ${sel}`);
  return e;
};
export const hold = (r: ParentNode, sel: string) => holdOf(r, sel, HTMLElement);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const REDUCED = () =>
  !!(typeof window.matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
export const IC: { [name: string]: string } = {
  doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  crit: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  notes:
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M13 8H7"/><path d="M17 12H7"/>',
  pen: '<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/>',
  image:
    '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
  video:
    '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  grip: '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
  trash:
    '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  download:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  max: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  min: '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  zin: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
  zout: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="8" x2="14" y1="11" y2="11"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/>',
  chl: '<path d="m15 18-6-6 6-6"/>',
  chr: '<path d="m9 18 6-6-6-6"/>',
  chd: '<path d="m6 9 6 6 6-6"/>',
  chu: '<path d="m18 15-6-6-6 6"/>',
  thumbs: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  fit: '<polyline points="18 8 22 12 18 16"/><polyline points="6 8 2 12 6 16"/><line x1="2" x2="22" y1="12" y2="12"/>',
  sliders:
    '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  sparkles:
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  al: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  ar: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'
};
export const ic = (n: string, c?: string) =>
  `<svg class="ned-i${c ? ` ${c}` : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ""}</svg>`;
/* ---------- file kinds and sizes ---------- */
export const EXT: { [extension: string]: string } = {
  pdf: "pdf",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  txt: "text",
  md: "text",
  markdown: "text",
  csv: "text",
  json: "text",
  log: "text",
  mp3: "audio",
  wav: "audio",
  m4a: "audio",
  ogg: "audio",
  aac: "audio",
  mp4: "video",
  webm: "video",
  mov: "video",
  docx: "doc",
  doc: "doc",
  xlsx: "sheet",
  xls: "sheet",
  pptx: "slides",
  ppt: "slides"
};
export const KIND: { [kind: string]: string } = {
  pdf: "PDF",
  image: "Picture",
  text: "Text",
  audio: "Audio",
  video: "Video",
  doc: "Word",
  sheet: "Excel",
  slides: "PowerPoint",
  other: "File"
};
export const KIC: { [kind: string]: string } = {
  pdf: "doc",
  image: "image",
  text: "doc",
  audio: "mic",
  video: "video"
};
/* the picture of a file: its kind is what a colleague's page stored, so only a known one is written */
export function caretOf(t: Element) {
  const s = getSelection();
  const a = s?.anchorNode;
  if (!s?.rangeCount || !a || !t.contains(a)) return null;
  const r = s.getRangeAt(0).cloneRange();
  r.selectNodeContents(t);
  r.setEnd(a, s.anchorOffset);
  return r.toString().length;
}
export function setCaret(t: Element, off?: number | null) {
  const s = getSelection(),
    r = document.createRange(),
    w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
  if (!s) return;
  let n,
    left = off == null ? Infinity : off,
    last = null;
  for (n = w.nextNode(); n; n = w.nextNode()) {
    last = n;
    if (left <= (n.nodeValue || "").length) {
      r.setStart(n, left);
      r.collapse(true);
      s.removeAllRanges();
      s.addRange(r);
      return;
    }
    left -= (n.nodeValue || "").length;
  }
  if (last) r.setStart(last, (last.nodeValue || "").length);
  else r.setStart(t, 0);
  r.collapse(true);
  s.removeAllRanges();
  s.addRange(r);
}
export const caretRect = (t: Element) => {
  const s = getSelection();
  if (s?.rangeCount) {
    const r = s.getRangeAt(0).cloneRange();
    r.collapse(true);
    const rs = r.getClientRects();
    if (rs.length) return rs[0];
    const b = r.getBoundingClientRect();
    if (b && (b.width || b.height || b.top)) return b;
  }
  return t.getBoundingClientRect();
};
export const SLASH = [
  { k: "p", l: "Text", h: "Plain paragraph", g: "Aa", kw: "text paragraph plain" },
  { k: "h1", l: "Heading 1", h: "Big section title", g: "H1", kw: "heading title h1" },
  { k: "h2", l: "Heading 2", h: "Medium title", g: "H2", kw: "heading h2" },
  { k: "h3", l: "Heading 3", h: "Small title", g: "H3", kw: "heading h3" },
  { k: "ul", l: "Bulleted list", h: "A simple list", g: "•", kw: "bullet list unordered" },
  { k: "ol", l: "Numbered list", h: "A list with numbers", g: "1.", kw: "numbered list ordered" },
  { k: "todo", l: "To-do", h: "A line to tick off", g: "☐", kw: "todo task checkbox" },
  { k: "quote", l: "Quote", h: "A quoted line", g: "“", kw: "quote citation" },
  { k: "div", l: "Divider", h: "A thin line", g: "—", kw: "divider line separator rule" },
  {
    k: "file",
    l: "File",
    h: "A PDF, a picture or a document",
    g: "file",
    kw: "file upload pdf picture image attach"
  },
  { k: "rec", l: "Recording", h: "A meeting recording by its link", g: "mic", kw: "recording meeting call audio" },
  { k: "note", l: "Note", h: "A signed note, as the team", g: "pen", kw: "note comment" }
];
export const slashFilter = (q0: unknown) => {
  const q = String(q0 || "")
    .toLowerCase()
    .trim();
  return SLASH.filter(s => !q || s.l.toLowerCase().includes(q) || s.kw.includes(q));
};
export const TURN = SLASH.slice(0, 8);
export const MDS: [RegExp, string][] = [
  [/^# $/, "h1"],
  [/^## $/, "h2"],
  [/^### $/, "h3"],
  [/^[-*] $/, "ul"],
  [/^1\. $/, "ol"],
  [/^> $/, "quote"],
  [/^\[ ?\] $/, "todo"]
];
export const MDL: [RegExp, string][] = [
  [/^### /, "h3"],
  [/^## /, "h2"],
  [/^# /, "h1"],
  [/^[-*] \[[ x]\] /i, "todo"],
  [/^[-*] /, "ul"],
  [/^\d+\. /, "ol"],
  [/^> /, "quote"]
];
export const mdLine = (line: string) => {
  for (const [re, t] of MDL) if (re.test(line)) return { t, x: line.replace(re, "") };
  return { t: "p", x: line };
};
export const BM = [
  ["up", "Move up", "up"],
  ["down", "Move down", "down"],
  ["dup", "Duplicate", "copy"],
  ["del", "Delete", "trash"]
];

/** the picture of a file: its kind is what a colleague's page stored, so only a known one is written */
export const fi = (kind: string) =>
  `<span class="ned-fi k-${kind === "link" || Object.hasOwn(KIC, kind) ? kind : "other"}">${ic(kind === "link" ? "link" : KIC[kind] || "file")}</span>`;

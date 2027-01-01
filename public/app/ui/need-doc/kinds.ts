/* The kinds of a file, its picture and its size; a date said as a person says it. */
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
/* a file's kind is what a colleague's page stored: only a known one names a class */
export const kindClass = (kind: string) => `k-${kind === "link" || Object.hasOwn(KIND, kind) ? kind : "other"}`;

export const kindOf = (name: string | null | undefined, mime: string | null | undefined) => {
  const e = (/\.([a-z0-9]+)$/i.exec(name || "") || [])[1];
  if (e && EXT[e.toLowerCase()]) return EXT[e.toLowerCase()];
  const m = String(mime || "");
  return m === "application/pdf"
    ? "pdf"
    : /^image\//.test(m)
      ? "image"
      : /^audio\//.test(m)
        ? "audio"
        : /^video\//.test(m)
          ? "video"
          : /^text\//.test(m)
            ? "text"
            : "other";
};
export const fmtSize = (n: number) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;
export const MON = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];
export const when = (iso: string | number | Date) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const n = new Date(),
    p = (v: number) => String(v).padStart(2, "0"),
    hm = `${p(d.getHours())}:${p(d.getMinutes())}`,
    day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(),
    diff = Math.round((day(n) - day(d)) / 864e5);
  return diff === 0
    ? `Today ${hm}`
    : diff === 1
      ? `Yesterday ${hm}`
      : `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== n.getFullYear() ? ` ${d.getFullYear()}` : ""}`;
};
export const initials = (s: unknown) =>
  String(s || "?")
    .trim()
    .split(/\s+/)
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";
export const isMedia = (k: string) => k === "audio" || k === "video";

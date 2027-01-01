/* The names a need's document and the pieces of its files are kept under. */
const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
export const san = (s: unknown) => {
  const t = String(s),
    c = t
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  return (c.length > 24 || /[^a-z0-9_-]/.test(t) ? `${c.slice(0, 20)}-${hash(t)}` : c) || "x";
};
export const keyOf = (id: unknown) => `needdoc.${san(id)}`;
export const chunkKey = (id: unknown, fid: string, k: number) => `needdoc-f.${san(id)}.${fid}.${k}`;

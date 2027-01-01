/* The bytes of a file: in memory once read. A file of a need is kept in the store in pieces; a file given by a page has its own reader. */
import { AppStore } from "../store.ts";
import { chunkKey } from "./keys.ts";
import type { DocFile } from "./types.ts";

export const bytesC = new Map<string, Uint8Array<ArrayBuffer>>();
const isPiece = (c: unknown): c is { d: string } =>
  typeof c === "object" && c !== null && "d" in c && typeof c.d === "string";
export const b64 = (u8: Uint8Array) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
  return btoa(s);
};
const unb64 = (s: string) => {
  const bin = atob(s),
    u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};
export const bytesOf = (_id: unknown, f: DocFile) => bytesC.get(f.id) || null;
const reading = new Map<string, Promise<Uint8Array<ArrayBuffer> | undefined>>();
export function bytesAsync(id: unknown, f: DocFile) {
  if (bytesC.has(f.id)) return Promise.resolve(bytesC.get(f.id));
  if (typeof f.read === "function") {
    if (reading.has(f.id)) return reading.get(f.id);
    const q = Promise.resolve()
      .then(() => f.read?.())
      .then(u => {
        if (!(u instanceof Uint8Array)) throw new Error("no bytes");
        bytesC.set(f.id, u);
        return u;
      })
      .finally(() => reading.delete(f.id));
    reading.set(f.id, q);
    return q;
  } /* a file given by a page (openFiles): its own lazy reader */
  if (reading.has(f.id)) return reading.get(f.id);
  if (!AppStore || !f.n || typeof AppStore.load !== "function") return Promise.reject(new Error("no pieces"));
  const p = Promise.all(Array.from({ length: f.n }, (_, k) => AppStore.load(chunkKey(id, f.id, k), 1)))
    .then(cs => {
      let len = 0;
      const parts = cs.map(c => {
        if (!isPiece(c)) throw new Error("a piece is missing");
        const u = unb64(c.d);
        len += u.length;
        return u;
      });
      const out = new Uint8Array(len);
      let o = 0;
      parts.forEach(u => {
        out.set(u, o);
        o += u.length;
      });
      bytesC.set(f.id, out);
      return out;
    })
    .finally(() => reading.delete(f.id));
  reading.set(f.id, p);
  return p;
}
export const blobUrl = (() => {
  const c = new Map();
  return (id: unknown, f: DocFile) => {
    if (c.has(f.id)) return c.get(f.id);
    const u = bytesOf(id, f);
    if (!u) return null;
    const url = URL.createObjectURL(new Blob([u], { type: f.mime || "application/octet-stream" }));
    c.set(f.id, url);
    return url;
  };
})();

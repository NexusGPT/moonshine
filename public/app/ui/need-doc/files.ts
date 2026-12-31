/* A file attached to a need: its line in the document, and its bytes cut into pieces the store can hold (a stored document stays small). */
import { AppStore } from "../store.ts";
import { bytesC } from "./bytes.ts";
import { chunkKey } from "./keys.ts";
import { kindOf } from "./kinds.ts";
import { docFor, persist } from "./store.ts";
import type { DocFile } from "./types.ts";

export const MOST_BYTES = 5 * 1024 * 1024;
const PIECE = 600000;

const base64 = (u8: Uint8Array) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
  return btoa(s);
};

/** null when the file is too large to keep */
export async function addFile(needId: unknown, file: File): Promise<DocFile | null> {
  if (file.size > MOST_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer()),
    id = crypto.randomUUID().slice(0, 8),
    kept: DocFile = { id, name: file.name, mime: file.type, size: file.size, kind: kindOf(file.name, file.type) };
  bytesC.set(id, bytes);
  if (AppStore && !AppStore.off) {
    const text = base64(bytes),
      pieces = Math.max(1, Math.ceil(text.length / PIECE));
    for (let k = 0; k < pieces; k++)
      AppStore.set(chunkKey(needId, id, k), { d: text.slice(k * PIECE, (k + 1) * PIECE) }, 1);
    kept.n = pieces;
  }
  docFor(needId).files.push(kept);
  await persist(needId);
  return kept;
}

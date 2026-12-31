/* "A file" under an empty Brief: its words, read as New need reads them, become the job text, unless words were typed meanwhile. */
import { textOf } from "../../newneed/file-text.ts";

export async function fillFrom(file: File, written: () => string, put: (text: string) => void) {
  const text = (await textOf(file)).trim();
  if (!text) return "unread";
  if (written().trim()) return "kept";
  put(text);
  return "filled";
}

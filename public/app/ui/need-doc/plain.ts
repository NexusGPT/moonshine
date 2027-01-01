/* The blocks of a need's document as one plain text a person can read and change. */
import type { DocBlock } from "./types.ts";

const LIST: { [t: string]: true } = { ul: true, ol: true, todo: true };

/** a block whose words are part of the text */
export const written = (b: DocBlock) => (b.t === "job" || LIST[b.t] || /^(p|h[1-3]|quote)$/.test(b.t)) && !!b.x?.trim();

/* the lines of one list stand together; a tick stays as "[x]", a numbered line keeps its number */
export function plainText(blocks: DocBlock[]) {
  let text = "",
    last = "",
    nth = 0;
  for (const b of blocks.filter(written)) {
    nth = b.t === "ol" && last === "ol" ? nth + 1 : 1;
    const mark = b.t === "ul" ? "- " : b.t === "ol" ? `${nth}. ` : b.t === "todo" ? (b.c ? "[x] " : "[ ] ") : "";
    text += `${!text ? "" : LIST[b.t] && last === b.t ? "\n" : "\n\n"}${mark}${b.x?.trim()}`;
    last = b.t;
  }
  return text;
}

/* The job text of a need: in its document, the job block and the text blocks under it. A change writes one text back and keeps it on the
   need too, which is what a search reads. Files and recordings of an older version stay where they are. */
import type { Need, Needs } from "../../../../src/screen-types.ts";
import { plainText, written } from "./plain.ts";
import { changed, docFor, documentId, persist } from "./store.ts";

export function textOf(n: Partial<Need>): string {
  return plainText(docFor(documentId(n), n).blocks) || (n.jobText ?? "").trim();
}

/** what is typed goes into the document and onto the need at once, marked unsaved: a page that closes in the same moment keeps it */
export function typeText(X: Pick<Needs, "save">, n: Partial<Need>, typed: string) {
  const text = typed.trim();
  if (text === textOf(n)) return;
  const id = documentId(n),
    d = docFor(id, n),
    job = d.blocks.find(b => b.t === "job");
  if (job) job.x = text;
  d.blocks = d.blocks.filter(b => b.t === "job" || !written(b));
  if (text) n.jobText = text;
  else delete n.jobText;
  X.save("needs");
  changed(id);
}

/** the same, sent now: a text that comes whole, from a file */
export function setText(X: Pick<Needs, "save">, n: Partial<Need>, text: string) {
  typeText(X, n, text);
  void persist(documentId(n));
}

/** a block of the document changed: the need's own text follows at once and both are marked unsaved; returns the text */
export function keptText(X: Pick<Needs, "save">, n: Partial<Need>) {
  const id = documentId(n),
    text = plainText(docFor(id, n).blocks);
  if (text) n.jobText = text;
  else delete n.jobText;
  X.save("needs");
  changed(id);
  return text;
}

/* A text read into search fields for a window that works on a copy (window.tsx): the order of run.ts readText, with nothing kept and
   nothing run. */
import type { Needs, SearchFieldState } from "../../../../src/screen-types.ts";
import { AppStore } from "../store.ts";
import { readOf } from "./sentence.ts";
import type { ReadOut } from "./types.ts";

const holds = (r: ReadOut) => Object.values(r.fields).some(v => v.inc.length || v.range);

/** `sample`: the fields are a canned answer, which the window then says (ai-sample-line.ts) */
export type Read = { fields: { [fieldId: string]: SearchFieldState }; sample: boolean };

export async function readFields(X: Needs, text: string): Promise<Read> {
  const here = () => readOf(X, text, null, "box");
  let r: ReadOut | null = null,
    sample = false;
  if (!AppStore.off) {
    const written = await AppStore.ai("write-search", { sentence: text }).catch(() => null);
    if (written?.available === true && written.fields)
      [r, sample] = [readOf(X, text, written, "write"), written.sample === true];
    else {
      const read = await AppStore.ai("read-search", { sentence: text }).catch(() => null);
      if (read?.available === true) [r, sample] = [readOf(X, text, read, "read"), read.sample === true];
    }
  }
  /* an answer that read nothing (the sample, no AI) keeps what this computer reads itself */
  const answered = !!r && holds(r),
    own = here(),
    { fields, kg } = r && answered ? r : own;
  /* an answer that cannot say what is not wanted keeps what the sentence leaves out */
  for (const [id, v] of Object.entries(own.fields))
    if (v.exc.length) {
      const had = fields[id] ?? { inc: [], exc: [], range: null },
        no = v.exc.map(x => x.toLowerCase());
      fields[id] = {
        ...had,
        inc: had.inc.filter(x => !no.some(n => x.toLowerCase().includes(n))),
        exc: [...new Set([...had.exc, ...v.exc])]
      };
    }
  if (fields.key && kg?.length) fields.key.groups = kg;
  return { fields, sample: answered && sample };
}

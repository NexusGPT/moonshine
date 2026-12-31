/* The search of a new need as it is now. It comes from the reading of the text (S.srch) until the person saves the window of the search:
   from then on the values of that window (S.sfields) are the search. The two shapes of a field are turned into each other here. */
import type { SearchValue } from "../search/values.ts";
import { type Fields, fieldsOf } from "./search.ts";
import { S } from "./state.ts";

function toRequest(fields: SearchValue["fields"]): Fields {
  const out: Fields = {};
  for (const [id, v] of Object.entries(fields)) {
    const labels = v.labels?.map(l => l ?? "");
    out[id] = {
      inc: v.inc,
      ...(v.exc.length ? { exc: v.exc } : {}),
      ...(v.range ? { range: { min: v.range[0], max: v.range[1] } } : {}),
      /* the second choice of the languages is "all of these" */
      ...(id === "lang" && v.oi ? { when: "all" } : {}),
      ...(v.groups ? { groups: v.groups } : {}),
      ...(v.more ? { more: v.more } : {}),
      ...(labels ? { labels } : {})
    };
  }
  return out;
}

function toWindow(fields: Fields): SearchValue["fields"] {
  const out: SearchValue["fields"] = {};
  for (const [id, v] of Object.entries(fields))
    out[id] = {
      inc: [...v.inc],
      exc: [...(v.exc ?? [])],
      range: v.range ? [v.range.min, v.range.max] : null,
      ...(v.when === "all" ? { oi: 1 } : {}),
      ...(v.groups ? { groups: v.groups } : {}),
      ...(v.more ? { more: v.more } : {}),
      ...(v.labels ? { labels: v.labels } : {})
    };
  return out;
}

const read = () => (S.srch ? fieldsOf(S.srch) : {});
/** the fields a count and a run are asked with */
export const draftFields = (): Fields => (S.sfields ? toRequest(S.sfields) : read());
/** what the window of the search is opened with */
export const draftValue = (): SearchValue => ({ fields: S.sfields ?? toWindow(read()), sources: [...S.src] });
export const searchSet = () => !!S.boolTxt?.trim() || Object.keys(draftFields()).length > 0;

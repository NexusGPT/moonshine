/* The fields an agency adds itself, and their values, in the shapes of src/contracts/documents.ts: "x.fields" holds one record
   per field, "x.field-values.<of>" the values by record and field. The one door to them. */
import type { FIELD_OF, Field } from "../../../../src/contracts/documents.ts";
import { AppStore } from "../store.ts";

export type { Field };
export type Of = (typeof FIELD_OF)[number];
export type FieldType = Field["ty"];
export type FileValue = { id: string; name: string; mime: string; size: number; at: string; key?: string; by?: string };
/** what one record holds in one field; a choice is kept by its id */
export type Held = string | number | boolean | string[] | FileValue | null | undefined;
type Values = { [record: string]: { [field: string]: Held } };

/* with nostore=1, and in a test with no store, the fields live as long as the page */
const local: { fields: Field[]; values: { [of: string]: Values } } = { fields: [], values: {} };
const live = () => !!AppStore && !AppStore.off;
const all = (): Field[] => (live() ? AppStore.get<Field[]>("x.fields", [], 1) : local.fields);
const valuesDoc = (of: Of): Values => {
  if (live()) return AppStore.get<Values>(`x.field-values.${of}`, {}, 1);
  local.values[of] ??= {};
  return local.values[of];
};

/* the server refuses a value of a field it does not hold yet: the store sends values after the fields (store.ts) */
function saveFields() {
  if (live()) AppStore.save("x.fields");
}

export const newId = () => `f-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
const byWhom = () => (live() ? (AppStore.me()?.email ?? null) : null);

export const fieldsOf = (of: Of): Field[] => all().filter(f => f.of === of && !f.gone);
export const fieldById = (id: string) => all().find(f => f.id === id);

export function addField(f: Pick<Field, "of" | "n" | "ty" | "op">): Field {
  const made: Field = { ...f, id: newId(), at: new Date().toISOString(), by: byWhom() };
  all().push(made);
  saveFields();
  return made;
}
export function changeField(id: string, patch: Partial<Pick<Field, "n" | "ty" | "op">>) {
  const f = fieldById(id);
  if (!f) return;
  Object.assign(f, patch);
  saveFields();
}
/** a deleted field keeps its record and its values, so that taking the delete back brings them */
export function removeField(id: string, gone = true) {
  const f = fieldById(id);
  if (!f) return;
  if (gone) f.gone = new Date().toISOString();
  else delete f.gone;
  saveFields();
}

export const heldValue = (of: Of, record: string, field: string): Held => valuesDoc(of)[record]?.[field];
export function setValue(of: Of, record: string, field: string, v: Held) {
  const d = valuesDoc(of);
  d[record] ??= {};
  const row = d[record];
  if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) delete row[field];
  else row[field] = v;
}
export function saveValues(of: Of) {
  /* marked at once: a tab closed while the store is busy keeps them */
  if (live()) AppStore.save(`x.field-values.${of}`);
}

/** the content of a file kept before, or "" */
export async function readFile(v: FileValue) {
  if (!v.key || !live()) return "";
  const d: unknown = await AppStore.load(v.key, 1);
  return d && typeof d === "object" && "data" in d && typeof d.data === "string" ? d.data : "";
}

/** keeps the content of a file under a key of its own, read only when it is opened */
export function keepFile(file: { name: string; type: string; size: number }, content: string): FileValue {
  const id = newId(),
    key = `needdoc-f.field-${id}`;
  if (live()) AppStore.set(key, { data: content });
  const by = byWhom();
  return {
    id,
    name: file.name.slice(0, 300),
    mime: file.type.slice(0, 200),
    size: file.size,
    at: new Date().toISOString(),
    ...(live() ? { key } : {}),
    ...(by ? { by } : {})
  };
}

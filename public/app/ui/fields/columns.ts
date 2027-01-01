/* The columns of the fields an agency added, made from their type; a list gets them through its spec (fields: { of, key }).
   The table shows a choice and a team member by name; what is kept is the id. */
import { APP } from "../../_kit/app.ts";
import { emptyOf, isNumber, KIND, type Kind, type Option, read, say, wrong } from "../table/kinds.ts";
import type { Col } from "../table/model.ts";
import type { TCell } from "../table/rules.ts";
import {
  changeField,
  type Field,
  type FileValue,
  fieldsOf,
  type Held,
  heldValue,
  newId,
  type Of,
  saveValues,
  setValue
} from "./store.ts";

export type OwnFields<R> = {
  of: Of;
  key(r: R): string;
  /** who a team member field can name, with their user ids; the sample team without it */
  members?(): Option[];
};

const members = <R>(own: OwnFields<R>): Option[] =>
  own.members?.() ?? (APP?.T?.members ?? []).map(m => ({ id: m.n, label: m.n }));

/** a type the filters and the sorts of the table know */
const typeOf = (k: Kind) =>
  isNumber(k) ? "num" : k === "many" ? "list" : k === "one" || k === "per" ? "enum" : "text";

const isFile = (v: Held): v is FileValue => !!v && typeof v === "object" && !Array.isArray(v);

/** the choices of a field as options of the table */
const choices = (f: Field): Option[] => (f.op?.choices ?? []).map((c, i) => ({ id: c.id, label: c.n, tone: i % 5 }));

/** the id of a choice of this name, added to the field when it has none */
function choiceId(f: Field, name: string) {
  const held = f.op?.choices ?? [],
    found = held.find(c => c.n.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const made = { id: newId(), n: name.slice(0, 80) };
  changeField(f.id, { op: { ...f.op, choices: [...held, made] } });
  return made.id;
}

/** what a cell shows of what is kept */
export function shown<R>(f: Field, v: Held, own: OwnFields<R>): TCell {
  if (v === undefined || v === null) return emptyOf(f.ty);
  const name = (list: Option[], id: unknown) => list.find(o => o.id === id)?.label;
  if (f.ty === "chk") return v === true ? "yes" : "";
  if (f.ty === "one") return name(choices(f), v) ?? "";
  if (f.ty === "many") return [v].flat().flatMap(id => name(choices(f), id) ?? []);
  if (f.ty === "per") return name(members(own), v) ?? String(v);
  if (f.ty === "file") return isFile(v) ? v.name : "";
  if (typeof v === "number") return v;
  return typeof v === "string" ? v : emptyOf(f.ty);
}

/** what is kept of what a cell was given */
function kept<R>(f: Field, v: TCell, own: OwnFields<R>, was: Held): Held {
  if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return null;
  if (f.ty === "chk") return true;
  if (f.ty === "one") return choiceId(f, String(v));
  if (f.ty === "many") return [...new Set([v].flat().map(x => choiceId(f, String(x))))];
  if (f.ty === "per") return members(own).find(o => o.label === v)?.id ?? String(v);
  /* a file is not made of text: only the file already there stays */
  if (f.ty === "file") return isFile(was) && was.name === v ? was : null;
  return v;
}

const LATEST: [string, string] = ["Latest first", "Soonest first"];

export function fieldColumn<R>(f: Field, own: OwnFields<R>, save: () => void): Col<R> {
  return {
    id: f.id,
    g: "Own fields",
    l: f.n,
    w: KIND[f.ty].w,
    t: typeOf(f.ty),
    kind: f.ty,
    icon: KIND[f.ty].icon,
    field: true,
    say: `table:field-${f.ty}`,
    sayLine: f.by ? `Made by ${f.by}` : "Made here",
    free: f.ty === "one" || f.ty === "many",
    group: f.ty === "one" || f.ty === "per" || f.ty === "chk",
    ...(f.ty === "one" ? { opts: [...choices(f).map(o => o.label), ""] } : {}),
    ...(f.ty === "date" || f.ty === "datetime" ? { dir: LATEST } : {}),
    v: r => shown(f, heldValue(f.of, own.key(r), f.id), own),
    set(r, value: TCell) {
      const record = own.key(r);
      setValue(f.of, record, f.id, kept(f, value, own, heldValue(f.of, record, f.id)));
    },
    save,
    ...(f.ty === "one" || f.ty === "many" ? { options: () => choices(f) } : {}),
    ...(f.ty === "per" ? { options: () => members(own) } : {}),
    ...(f.ty === "file"
      ? {
          file: {
            held: (r: R) => {
              const v = heldValue(f.of, own.key(r), f.id);
              return isFile(v) ? v : null;
            },
            put(r: R, v: FileValue | null) {
              setValue(f.of, own.key(r), f.id, v);
              save();
            }
          }
        }
      : {}),
    check: (text: string) => wrong(f.ty, text)
  };
}

/* one save function per list of records: a paste over five own fields writes their document once */
const savers = new Map<Of, () => void>();
const saver = (of: Of) => {
  const s = savers.get(of);
  if (s) return s;
  const made = () => saveValues(of);
  savers.set(of, made);
  return made;
};
export const fieldColumns = <R>(own: OwnFields<R>): Col<R>[] =>
  fieldsOf(own.of).map(f => fieldColumn(f, own, saver(own.of)));

/** a field takes another type: each value that reads in the new type stays. What it was, to take it back */
export function retype<R>(f: Field, ty: Kind, rows: R[], own: OwnFields<R>) {
  const was = { ty: f.ty, op: f.op },
    before = rows.map(r => ({ k: own.key(r), v: heldValue(f.of, own.key(r), f.id) })),
    texts = before.map(x => say(f.ty, shown(f, x.v, own)));
  let lost = 0;
  const read_ = texts.map(t => {
    const v = t ? read(ty, t, ty === "per" ? members(own) : [], true) : undefined;
    if (t && (v === undefined || v === "" || v === null)) lost++;
    return v;
  });
  const redo = () => {
    changeField(f.id, { ty, op: ty === "one" || ty === "many" ? f.op : {} });
    before.forEach((x, i) => {
      setValue(f.of, x.k, f.id, kept({ ...f, ty }, read_[i] ?? "", own, x.v));
    });
    saveValues(f.of);
  };
  const undo = () => {
    changeField(f.id, was);
    for (const x of before) setValue(f.of, x.k, f.id, x.v);
    saveValues(f.of);
  };
  return { lost, redo, undo };
}

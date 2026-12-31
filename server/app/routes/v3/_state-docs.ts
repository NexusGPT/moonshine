/* The check of the documents of the redrawn screens, on write (src/contracts/documents.ts). A key named here is saved as
   { v, d }, the form the page's store writes, and d has one shape. Any other key is not looked at. The router skips this
   file (its name starts with "_"). */

import { z } from "zod";
import type { Queryable, Rows } from "../../db/database.ts";
import {
  FIELD_OF,
  clientTeamsSchema,
  fieldValuesSchema,
  fieldsSchema,
  homeSchema,
  valueFault,
  viewsSchema,
  type Field,
  type FieldValues
} from "../../../../src/contracts/documents.ts";
import { sendingScheduleSchema } from "../../../../src/contracts/sending.ts";

const SHAPES: { [key: string]: z.ZodType | undefined } = {
  "ui.views": viewsSchema,
  "x.fields": fieldsSchema,
  "x.client-teams": clientTeamsSchema
};
const listed = z.object({ list: z.array(z.object({ schedule: z.unknown() }).passthrough()).optional() }).passthrough();
/* saved as { v, d }, or bare */
const scheduled = listed.extend({ d: listed.optional() });
const VALUES = "x.field-values.";
const envelope = z.object({ v: z.union([z.number(), z.string()]), d: z.unknown() });

export type Refuse = (message: string) => never;

function shaped<S extends z.ZodType>(schema: S, d: unknown, refuse: Refuse): z.output<S> {
  const out = schema.safeParse(d);
  if (out.success) return out.data;
  const [issue] = out.error.issues,
    at = issue.path.join(".");
  return refuse(at ? `${at}: ${issue.message}` : issue.message);
}
const inner = (value: unknown, refuse: Refuse) => {
  const out = envelope.safeParse(value);
  return out.success ? out.data.d : refuse("this document is saved as { v, d }");
};
const stored = async (db: Queryable, key: string) => {
  const { rows }: Rows<{ value: unknown }> = await db.query("select value from app_state where key = $1", [key]);
  const out = envelope.safeParse(rows[0]?.value);
  return out.success ? out.data.d : undefined;
};

/* Only a value that is new or changed is checked: a field whose choices or type changed must not block every other save. */
async function checkValues(
  db: Queryable,
  { pre, row, of, d, refuse }: { pre: string; row: string; of: string; d: unknown; refuse: Refuse }
) {
  if (!FIELD_OF.some(k => k === of)) refuse("values are kept of a person, need, client or sequence");
  const next = shaped(fieldValuesSchema, d, refuse),
    before: FieldValues = fieldValuesSchema.safeParse(await stored(db, row)).data ?? {},
    known = fieldsSchema.safeParse(await stored(db, pre + "x.fields")).data ?? [],
    fields = new Map<string, Field>(known.filter(f => f.of === of).map(f => [f.id, f]));
  for (const [record, values] of Object.entries(next))
    for (const [id, value] of Object.entries(values)) {
      if (before[record] && JSON.stringify(before[record][id]) === JSON.stringify(value)) continue;
      const field = fields.get(id);
      if (!field) return refuse(`no field ${id} of a ${of}: save the field first`);
      const why = valueFault(field, value);
      if (why) refuse(`${field.n}: ${why}`);
    }
}

/** Refuses a value that does not have the shape of its key. key: as the page names it; pre: the scope's prefix; row: the
    database's key of the document. */
export async function checkDocument(
  db: Queryable,
  { pre, row, key, value, refuse }: { pre: string; row: string; key: string; value: unknown; refuse: Refuse }
) {
  if (key.startsWith(VALUES))
    return checkValues(db, { pre, row, of: key.slice(VALUES.length), d: inner(value, refuse), refuse });
  /* Home's document is older than its tiles: it is looked at only when it holds them */
  if (key === "ui.home") {
    const d = envelope.safeParse(value).data?.d;
    if (d && typeof d === "object" && "layout" in d) shaped(homeSchema, d, refuse);
    return;
  }
  /* the sequences' list is the screen's own; of it, the sending schedule decides when messages leave, so it has one shape */
  if (key === "x.sequences") {
    const read = scheduled.safeParse(value);
    for (const one of read.success ? ((read.data.d ?? read.data).list ?? []) : [])
      if (one.schedule !== undefined) shaped(sendingScheduleSchema, one.schedule, refuse);
    return;
  }
  const schema = SHAPES[key];
  if (schema) shaped(schema, inner(value, refuse), refuse);
}

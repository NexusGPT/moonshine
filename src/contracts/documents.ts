// The documents of app_state that the redrawn screens keep: views per person, own fields and their values, the teams of a
// client, the tiles of Home, and the companies made in the CRM. One schema each: the server checks every write with it
// (server/app/routes/v3/_state-docs.ts), and a screen imports the same type.
import { z } from "zod";
import { isoDateSchema, isoTimeSchema, jsonValueSchema } from "./base.ts";

/** An id a document is keyed by: letters, numbers and . : @ - _, never a name every object answers to. */
export const keySchema = z
  .string()
  .regex(/^[A-Za-z0-9][\w.:@-]{0,199}$/, "an id is 1 to 200 letters, numbers or . : @ - _")
  .refine(k => !(k in Object.prototype) && k !== "prototype", "this id is reserved");
const line = z.string().min(1).max(200);
const words = (most: number) => z.string().trim().min(1).max(most);
const once = <T>(list: T[], of: (item: T) => string) => new Set(list.map(of)).size === list.length;
const byId = <S extends z.ZodType<{ id: string }>>(item: S, most: number) =>
  z
    .array(item)
    .max(most)
    .refine(list => once(list, i => i.id), "each id is there once");

// ---- ui.views: one document per person ----
export const LISTS = ["people", "needs", "clients", "sequences", "queue"] as const;
export const TOTALS = ["sum", "avg", "med", "min", "max", "pc", "fil", "emp", "uni"] as const;
export const LINE_HEIGHTS = ["short", "medium", "tall"] as const;
const direction = z.union([z.literal(1), z.literal(-1)]);
export const viewSchema = z.strictObject({
  id: line,
  n: words(80),
  /** the columns shown, in their order */
  cols: z.array(line).max(300).optional(),
  widths: z.record(line, z.number().int().min(20).max(2000)).optional(),
  /** the last column that stays when the others move sideways; null: none */
  frozen: line.nullable().optional(),
  sorts: z
    .array(z.strictObject({ k: line, d: direction }))
    .max(20)
    .optional(),
  group: line.nullable().optional(),
  groupDir: direction.optional(),
  /** the groups that are folded */
  folded: z.array(z.string().max(200)).max(1000).optional(),
  filters: z
    .array(
      z.strictObject({ c: line, op: line, v: z.union([z.string().max(500), z.array(z.string().max(500)).max(500)]) })
    )
    .max(50)
    .optional(),
  totals: z.record(line, z.enum(TOTALS)).optional(),
  line: z.enum(LINE_HEIGHTS).optional(),
  /** the person's own order of the lines, by their ids */
  order: z.array(line).max(50_000).optional(),
  /** the person's own names of columns */
  names: z.record(line, words(80)).optional()
});
export const LAYOUTS = ["cards", "table"] as const;
const listViews = z.strictObject({
  current: line.optional(),
  views: byId(viewSchema, 100),
  /** how the person looks at the list */
  layout: z.enum(LAYOUTS).optional()
});
export const viewsSchema = z.strictObject({ lists: z.partialRecord(z.enum(LISTS), listViews) });
export type View = z.infer<typeof viewSchema>;
export type Views = z.infer<typeof viewsSchema>;

// ---- x.fields and x.field-values.<of> ----
export const FIELD_OF = ["person", "need", "client", "sequence"] as const;
export const FIELD_TYPES = [
  "text",
  "long",
  "num",
  "money",
  "pct",
  "date",
  "datetime",
  "one",
  "many",
  "chk",
  "email",
  "phone",
  "link",
  "per",
  "file",
  /** a rating, 1 to 5 */
  "rate"
] as const;
export const fieldSchema = z.strictObject({
  id: keySchema,
  of: z.enum(FIELD_OF),
  n: words(80),
  ty: z.enum(FIELD_TYPES),
  op: z
    .strictObject({
      /** the choices of "one" and "many"; c: a colour code of the screen */
      choices: byId(z.strictObject({ id: keySchema, n: words(80), c: line.optional() }), 200).optional(),
      /** of "money": the ISO 4217 code */
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional()
    })
    .optional(),
  by: z.string().max(200).nullable(),
  at: isoTimeSchema,
  /** set when the field is deleted: its values stay, so an undo brings them back */
  gone: isoTimeSchema.optional()
});
export const fieldsSchema = byId(fieldSchema, 500);
export type Field = z.infer<typeof fieldSchema>;

export const fileValueSchema = z.strictObject({
  id: line,
  name: z.string().min(1).max(300),
  mime: z.string().max(200),
  size: z.number().int().min(0),
  at: isoTimeSchema,
  /** the key of the document that holds the file's content; only such a key, as erasing a person deletes it */
  key: z
    .string()
    .regex(/^needdoc-f\.field-[a-z0-9._-]{1,64}$/, "the content of a field file is kept under needdoc-f.field-<id>")
    .optional(),
  by: z.string().max(200).optional()
});
const num = z.number("a number");
const VALUE: { [ty in Exclude<Field["ty"], "one" | "many">]: z.ZodType } = {
  text: z.string("a text").max(500, "a text of at most 500 characters"),
  long: z.string("a text").max(20_000, "a text of at most 20000 characters"),
  num,
  money: num,
  pct: num,
  date: isoDateSchema,
  datetime: z.string().datetime({ offset: true }),
  chk: z.boolean("true or false"),
  email: z
    .string()
    .max(200)
    .regex(/^\S+@\S+\.\S{2,}$/, "not an e-mail address"),
  phone: z.string().regex(/^\+?[\d ().\/-]{8,40}$/, "not a phone number"),
  link: z
    .string()
    .max(500)
    .regex(/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/, "not a link"),
  per: line,
  file: fileValueSchema,
  rate: z
    .number("a rating of 1 to 5")
    .int("a whole number of stars")
    .min(1, "a rating of 1 to 5")
    .max(5, "a rating of 1 to 5")
};
/** Why this value does not fit its field, or null. null as a value is "empty" and fits every field. */
export function valueFault(field: Pick<Field, "ty" | "op">, value: unknown): string | null {
  if (value === null) return null;
  const ids = (field.op?.choices ?? []).map(c => c.id),
    choice = z.string().refine(v => ids.includes(v), "not one of the field's choices");
  const schema =
    field.ty === "one"
      ? choice
      : field.ty === "many"
        ? z
            .array(choice)
            .max(200)
            .refine(list => once(list, v => v), "each choice once")
        : VALUE[field.ty];
  const out = schema.safeParse(value);
  return out.success ? null : out.error.issues[0].message;
}
/** { <record id>: { <field id>: value } }. A client with no CRM is keyed by its name, so a record id is any short text. */
export const fieldValuesSchema = z.record(
  line.refine(k => !(k in Object.prototype), "this id is reserved"),
  z.record(keySchema, z.unknown())
);
export type FieldValues = z.infer<typeof fieldValuesSchema>;

// ---- x.client-teams ----
export const TEAM_ROLES = ["decides", "approves", "interviews", "contact"] as const;
export const clientTeamSchema = z
  .strictObject({
    id: keySchema,
    /** the client's id in the CRM, or its name when no CRM holds it */
    client: line,
    n: words(80),
    /** the team it stands inside; absent or "": the company itself */
    up: z.string().max(200).optional(),
    place: z.string().max(200).optional(),
    doing: z.string().max(2000).optional(),
    people: byId(z.strictObject({ id: line, role: z.enum(TEAM_ROLES) }), 500),
    /** the steps a person goes through to be hired by this team */
    steps: z.array(words(80)).max(20).optional()
  })
  .refine(t => t.up !== t.id, "a team is not inside itself");
export const clientTeamsSchema = byId(clientTeamSchema, 5000);
export type ClientTeam = z.infer<typeof clientTeamSchema>;

// ---- ui.home: the tiles a person arranged (the rest of the document is as it was) ----
const chart = z.looseObject({
  /** the figure and the chart kind */
  m: line,
  k: line,
  /** split, colour */
  by: z.string().max(80).optional(),
  c: z.string().max(80).optional(),
  /** how many weeks, and whether to compare with the weeks before */
  per: z.number().int().min(1).max(520).optional(),
  cmp: z.union([z.boolean(), z.literal(0), z.literal(1)]).optional(),
  n: z.string().max(80).optional(),
  /** filters: a split (source among them) and the values kept */
  f: z.record(line, z.array(z.string().max(200)).max(500)).optional()
});
const whole = (least: number) => z.number().int().min(least).max(1000);
export const tileSchema = z.strictObject({
  id: keySchema,
  t: line,
  x: whole(0),
  y: whole(0),
  w: whole(1),
  h: whole(1),
  s: chart.optional(),
  o: z.record(z.string(), jsonValueSchema).optional()
});
export const homeSchema = z.looseObject({ layout: byId(tileSchema, 100).optional() });
export type Tile = z.infer<typeof tileSchema>;

// ---- x.crm-write: written by the server alone ----
export const crmWritesSchema = z.strictObject({
  companies: z.record(
    z.string(),
    z.strictObject({
      name: z.string(),
      state: z.enum(["asked", "made"]),
      at: isoTimeSchema,
      by: z.string().nullable(),
      crmId: z.string().optional()
    })
  )
});
export type CrmWrites = z.infer<typeof crmWritesSchema>;

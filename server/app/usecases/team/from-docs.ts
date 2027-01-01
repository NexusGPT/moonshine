/* Team and Inbox figures from the documents the screens save: x.needs, data, x.found and x.found.<n>.
   The leftover need and pipeline_entry tables are not the source. Page modules that read window stay out. */

import { z } from "zod";
import type { Queryable, Rows } from "../../db/database.ts";
import { readSettings } from "../../../settings/load.ts";

const DEFAULT_ZONE = "Europe/Brussels";
const DEFAULT_STAGES = ["Sourced", "Selected", "Contacted", "Replied", "Interviewed", "Submitted"] as const;
const WORKDAYS = 5;

const ownSchema = z.union([z.string(), z.object({ n: z.string() }).passthrough()]);
const addedSchema = z.union([
  z.string(),
  z.number(),
  z
    .object({ id: z.union([z.string(), z.number()]).optional(), who: z.string().optional(), s: z.number().optional() })
    .passthrough()
]);
const needSchema = z
  .object({
    id: z.union([z.string(), z.number()]).nullable().optional(),
    need: z.string().optional(),
    state: z.string().optional(),
    own: z.array(ownSchema).optional(),
    added: z.array(addedSchema).optional(),
    people: z.array(z.union([z.string(), z.number()])).optional(),
    gone: z.array(z.union([z.string(), z.number()])).optional()
  })
  .passthrough();
const personSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    bo: z
      .object({ id: z.union([z.string(), z.number()]).optional() })
      .passthrough()
      .optional(),
    o01st: z.record(z.string(), z.number()).optional(),
    o01on: z.record(z.string(), z.record(z.string(), z.string())).optional(),
    o01skip: z.record(z.string(), z.unknown()).optional()
  })
  .passthrough();
const dataDocSchema = z.object({ people: z.array(personSchema).optional() }).passthrough();
const foundDocSchema = z.record(z.string(), z.object({ person: personSchema.optional() }).passthrough());
const envelopeSchema = z.object({ d: z.unknown() }).passthrough();

export type NeedDoc = z.infer<typeof needSchema>;
export type PersonDoc = z.infer<typeof personSchema>;
export type TeamMember = { memberId: string; name: string; role: string };
export type Docs = { needs: NeedDoc[]; people: PersonDoc[] };

const inner = (value: unknown): unknown => {
  const env = envelopeSchema.safeParse(value);
  if (env.success && env.data.d !== undefined && typeof env.data.d === "object" && env.data.d !== null)
    return env.data.d;
  return value;
};

const needOpen = (n: NeedDoc) => n.state !== "closed";
export const needKey = (n: NeedDoc, index: number) => String(n.id ?? index);

const has = (v: unknown) => v != null && v !== "";
const whoOf = (p: PersonDoc) => (has(p.bo?.id) ? `bo:${p.bo?.id}` : has(p.id) ? `id:${p.id}` : null);
const storedAs = (p: PersonDoc) => [whoOf(p), has(p.id) ? `id:${p.id}` : null].filter((v): v is string => v !== null);
const addedName = (a: z.infer<typeof addedSchema>) => (typeof a === "object" && a !== null ? (a.who ?? a.id) : a);

/** The person sits on the need: stored identity, not listed in gone. Skip is a review mark, not a leave. */
export function sitsOnNeed(n: NeedDoc, p: PersonDoc) {
  const gone = new Set((n.gone ?? []).map(String));
  if (storedAs(p).some(v => gone.has(v)) || (has(p.id) && gone.has(String(p.id)))) return false;
  const names = new Set([...storedAs(p), String(p.id ?? "")]);
  for (const a of n.added ?? []) {
    const name = addedName(a);
    if (has(name) && names.has(String(name))) return true;
  }
  for (const v of n.people ?? []) {
    if (typeof v === "string" && /^(bo|id):./.test(v) && storedAs(p).includes(v)) return true;
    if (has(p.id) && String(v) === `id:${p.id}`) return true;
  }
  return false;
}

const skippedOn = (p: PersonDoc, key: string) => {
  const mark = p.o01skip?.[key];
  return !!mark && typeof mark === "object";
};

const ownerName = (o: z.infer<typeof ownSchema>) => (typeof o === "string" ? o.trim() : o.n);

export function ownsNeed(n: NeedDoc, name: string, lead: boolean) {
  return lead || (n.own ?? []).some(o => ownerName(o) === name);
}

const dayIn = (zone: string) => {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: zone });
  return (t: Date | string) => f.format(new Date(t));
};
const dayAfter = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

export function sendingZone() {
  return readSettings().settings?.sending_hours.time_zone ?? DEFAULT_ZONE;
}
export function liveStages() {
  const stages = readSettings().settings?.stages;
  return stages && stages.length === 6 ? stages : [...DEFAULT_STAGES];
}

export function weekdayOf(zone: string, now: Date) {
  const today = dayIn(zone)(now);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const iso = dow === 0 ? 7 : dow;
  return Math.min(iso, WORKDAYS);
}

async function readValue(db: Queryable, key: string) {
  const { rows }: Rows<{ value: unknown }> = await db.query("select value from app_state where key = $1", [key]);
  return rows[0]?.value;
}

const emptyDocs = (): Docs => ({ needs: [], people: [] });

/** Load the screen documents. Missing keys give empty lists. Unreadable JSON logs a code and gives empty lists. */
export async function loadDocs(db: Queryable): Promise<Docs> {
  try {
    const needsValue = await readValue(db, "x.needs");
    const dataValue = await readValue(db, "data");
    const needsRaw = needsValue == null ? [] : inner(needsValue);
    const dataRaw = dataValue == null ? {} : inner(dataValue);
    const needsParsed = z.array(needSchema).safeParse(needsRaw ?? []);
    const dataParsed = dataDocSchema.safeParse(dataRaw ?? {});
    if (!needsParsed.success || !dataParsed.success) {
      console.error("[app:docs] docs-unreadable");
      return emptyDocs();
    }
    const people: PersonDoc[] = [...(dataParsed.data.people ?? [])];
    const seen = new Set(people.flatMap(p => (p.id == null ? [] : [String(p.id)])));
    for (let k = -1; ; k++) {
      const raw = await readValue(db, k < 0 ? "x.found" : `x.found.${k}`);
      if (raw == null) {
        if (k >= 0) break;
        continue;
      }
      const found = foundDocSchema.safeParse(inner(raw) ?? {});
      if (!found.success) {
        console.error("[app:docs] docs-unreadable");
        return emptyDocs();
      }
      for (const [id, rec] of Object.entries(found.data)) {
        if (!rec.person) continue;
        const person = { ...rec.person, id: rec.person.id ?? id };
        const pid = person.id == null ? "" : String(person.id);
        if (pid && seen.has(pid)) continue;
        if (pid) seen.add(pid);
        people.push(person);
      }
    }
    return { needs: needsParsed.data, people };
  } catch {
    console.error("[app:docs] docs-unreadable");
    return emptyDocs();
  }
}

export function openNeedsOf(needs: NeedDoc[], memberName: string, lead: boolean) {
  return needs.filter(n => needOpen(n) && ownsNeed(n, memberName, lead)).length;
}

export function interviewsThisWeekOf(
  needs: NeedDoc[],
  people: PersonDoc[],
  memberName: string,
  lead: boolean,
  zone: string,
  now = new Date()
) {
  const dayOf = dayIn(zone);
  const today = dayOf(now);
  const monday = dayAfter(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  let n = 0;
  needs.forEach((need, index) => {
    if (!needOpen(need) || !ownsNeed(need, memberName, lead)) return;
    const key = needKey(need, index);
    for (const p of people) {
      if (!sitsOnNeed(need, p) || skippedOn(p, key)) continue;
      const on = p.o01on?.[key];
      const first = on?.["4"] ?? on?.["5"];
      if (first && dayOf(first) >= monday && dayOf(first) <= today) n += 1;
    }
  });
  return n;
}

/** Interviews this week over every open need, each person-need once. */
export function interviewsOnce(needs: NeedDoc[], people: PersonDoc[], zone: string, now = new Date()) {
  return interviewsThisWeekOf(needs, people, "", true, zone, now);
}

export function openNeedsOnce(needs: NeedDoc[]) {
  return needs.filter(needOpen).length;
}

const personOfInbox = (people: PersonDoc[], inboxId: string) =>
  people.find(p => p.id != null && String(p.id) === String(inboxId));

export function noMatchYetOf(needs: NeedDoc[], people: PersonDoc[], inboxPersonId: string) {
  const person = personOfInbox(people, inboxPersonId);
  if (!person) return true;
  return !needs.some(n => needOpen(n) && sitsOnNeed(n, person));
}

const stepOf = (n: NeedDoc, p: PersonDoc, key: string) => {
  const saved = p.o01st?.[key];
  if (saved != null && !Number.isNaN(saved)) return Math.max(0, Math.min(5, saved));
  for (const a of n.added ?? []) {
    if (typeof a !== "object" || a === null) continue;
    const name = addedName(a);
    const names = new Set([...storedAs(p), String(p.id ?? "")]);
    if (has(name) && names.has(String(name)) && a.s != null && !Number.isNaN(a.s)) return Math.max(0, Math.min(5, a.s));
  }
  return 0;
};

const ownerMemberId = (n: NeedDoc, members: TeamMember[], leadId: string) => {
  for (const o of n.own ?? []) {
    const name = ownerName(o);
    const hit = members.find(m => m.name === name);
    if (hit) return hit.memberId;
  }
  return leadId;
};

export function stagesOf(
  needs: NeedDoc[],
  people: PersonDoc[],
  inboxPersonId: string,
  members: TeamMember[],
  leadId: string,
  stages: string[]
) {
  const person = personOfInbox(people, inboxPersonId);
  if (!person) return [];
  const rows: { needId: string; needTitle: string; stage: string; memberId: string }[] = [];
  needs.forEach((n, index) => {
    if (!needOpen(n) || !sitsOnNeed(n, person)) return;
    const key = needKey(n, index);
    const step = stepOf(n, person, key);
    rows.push({
      needId: key,
      needTitle: n.need ?? "",
      stage: stages[step] ?? DEFAULT_STAGES[step] ?? DEFAULT_STAGES[0],
      memberId: ownerMemberId(n, members, leadId)
    });
  });
  return rows;
}

const teamPayloadSchema = z
  .object({
    members: z.array(
      z
        .object({
          memberId: z.string(),
          name: z.string(),
          role: z.string(),
          week: z
            .object({
              openNeeds: z.number(),
              interviews: z.number(),
              interviewTarget: z.number(),
              underPace: z.boolean()
            })
            .passthrough()
        })
        .passthrough()
    ),
    totals: z
      .object({
        interviews: z.number(),
        openNeeds: z.number()
      })
      .passthrough()
  })
  .passthrough();

const rec = (v: unknown): v is { [k: string]: unknown } => !!v && typeof v === "object" && !Array.isArray(v);

export async function withTeamFigures(db: Queryable, data: object, now = new Date()) {
  const parsed = teamPayloadSchema.safeParse(data);
  if (!parsed.success || !rec(data) || !Array.isArray(data.members) || !rec(data.totals)) {
    console.error("[app:docs] docs-unreadable");
    if (rec(data) && Array.isArray(data.members)) {
      for (const row of data.members) {
        if (!rec(row) || !rec(row.week)) continue;
        row.week.openNeeds = 0;
        row.week.interviews = 0;
      }
    }
    if (rec(data) && rec(data.totals)) {
      data.totals.openNeeds = 0;
      data.totals.interviews = 0;
    }
    return;
  }
  const memberRows = data.members;
  const totals = data.totals;
  const docs = await loadDocs(db);
  const zone = sendingZone();
  const weekday = weekdayOf(zone, now);
  parsed.data.members.forEach((m, i) => {
    const lead = m.role === "partner";
    const openNeeds = openNeedsOf(docs.needs, m.name, lead);
    const interviews = interviewsThisWeekOf(docs.needs, docs.people, m.name, lead, zone, now);
    const underPace = interviews * WORKDAYS < m.week.interviewTarget * weekday;
    const row = memberRows[i];
    if (!rec(row) || !rec(row.week)) return;
    row.week.openNeeds = openNeeds;
    row.week.interviews = interviews;
    row.week.underPace = underPace;
  });
  totals.openNeeds = openNeedsOnce(docs.needs);
  totals.interviews = interviewsOnce(docs.needs, docs.people, zone, now);
}

const inboxItemSchema = z
  .object({
    kind: z.string(),
    person: z.object({ id: z.string() }).passthrough().optional(),
    noMatchYet: z.boolean().optional()
  })
  .passthrough();
const inboxPayloadSchema = z
  .object({
    items: z.array(inboxItemSchema),
    openThread: z
      .object({
        person: z.object({ id: z.string() }).passthrough(),
        stages: z.array(z.unknown())
      })
      .passthrough()
      .nullable()
  })
  .passthrough();

const TEAM_MEMBERS_SQL = `
select b.id as "memberId", b.name, ms.role
  from member me
  join lateral (
    select team_id from membership
     where member_id = me.id and effective_from <= current_date
     order by effective_from desc, id desc limit 1
  ) mine on true
  join lateral (
    select distinct on (m.member_id) m.member_id, m.role, m.team_id
      from membership m
     where m.effective_from <= current_date
     order by m.member_id, m.effective_from desc, m.id desc
  ) ms on ms.team_id = mine.team_id
  join member b on b.id = ms.member_id
 where me.id = $1`;

export async function teamMembersOf(db: Queryable, memberId: string) {
  const { rows }: Rows<TeamMember> = await db.query(TEAM_MEMBERS_SQL, [memberId]);
  return rows;
}

export async function withInboxFigures(db: Queryable, data: object, memberId: string) {
  const parsed = inboxPayloadSchema.safeParse(data);
  if (!parsed.success) {
    console.error("[app:docs] docs-unreadable");
    if (rec(data) && Array.isArray(data.items)) {
      for (const row of data.items) {
        if (rec(row) && row.kind === "thread") row.noMatchYet = true;
      }
    }
    if (rec(data) && rec(data.openThread)) data.openThread.stages = [];
    return;
  }
  const docs = await loadDocs(db);
  const members = await teamMembersOf(db, memberId);
  const lead = members.find(m => m.role === "partner");
  const leadId = lead?.memberId ?? memberId;
  const stages = liveStages();
  if (!rec(data) || !Array.isArray(data.items)) return;
  const itemRows = data.items;
  parsed.data.items.forEach((item, i) => {
    if (item.kind !== "thread" || !item.person) return;
    const row = itemRows[i];
    if (!rec(row)) return;
    row.noMatchYet = noMatchYetOf(docs.needs, docs.people, item.person.id);
  });
  if (parsed.data.openThread && rec(data.openThread)) {
    data.openThread.stages = stagesOf(
      docs.needs,
      docs.people,
      parsed.data.openThread.person.id,
      members,
      leadId,
      stages
    );
  }
}

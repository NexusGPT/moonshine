/* Team and Inbox figures from the documents the screens save: x.needs, data, x.found and x.found.<n>.
   The leftover need and pipeline_entry tables are not the source. Page modules that read window stay out. */

import { z } from "zod";
import { DatabaseError, type Queryable, type Rows } from "../../db/database.ts";
import { readSettings } from "../../../settings/load.ts";
import { memberPlaces } from "../../../../src/need-people.ts";
import { dayIn, interviewedThisWeek } from "../../../../src/step-days.ts";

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
    people: z.array(z.unknown()).optional(),
    gone: z.array(z.unknown()).optional()
  })
  .passthrough();
const personSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    bo: z.unknown().optional(),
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
const addedName = (a: z.infer<typeof addedSchema>) => (typeof a === "object" && a !== null ? (a.who ?? a.id) : a);
const boId = (bo: unknown) => {
  if (!bo || typeof bo !== "object" || !("id" in bo)) return null;
  const id = bo.id;
  return typeof id === "string" || typeof id === "number" ? id : null;
};
const storedAs = (p: PersonDoc) =>
  [has(boId(p.bo)) ? `bo:${boId(p.bo)}` : has(p.id) ? `id:${p.id}` : null, has(p.id) ? `id:${p.id}` : null].filter(
    (v): v is string => v !== null
  );

/** The person sits on the need: stored identity, not listed in gone. Skip is a review mark, not a leave. */
export function sitsOnNeed(n: NeedDoc, p: PersonDoc, people: PersonDoc[] = [p]) {
  const at = people.indexOf(p);
  if (at < 0) return memberPlaces([p], n, true).length > 0;
  return memberPlaces(people, n, true).includes(at);
}

const skippedOn = (p: PersonDoc, key: string) => {
  const mark = p.o01skip?.[key];
  return !!mark && typeof mark === "object";
};

const ownerName = (o: z.infer<typeof ownSchema>) => (typeof o === "string" ? o.trim() : o.n);

export function ownsNeed(n: NeedDoc, name: string, lead: boolean) {
  return lead || (n.own ?? []).some(o => ownerName(o) === name);
}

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

const unreadable = (): never => {
  console.error("[app:docs] docs-unreadable");
  throw new DatabaseError("unavailable", "the Team and Inbox figures could not be read");
};

/** Load the screen documents in one statement. Missing keys give empty lists. Unreadable JSON is unavailable. */
export async function loadDocs(db: Queryable): Promise<Docs> {
  let rows: { key: string; value: unknown }[] = [];
  try {
    ({ rows } = await db.query<{ key: string; value: unknown }>(
      "select key, value from app_state where key in ('x.needs', 'data', 'x.found') or key like 'x.found.%'"
    ));
  } catch (e) {
    if (e instanceof DatabaseError) throw e;
    unreadable();
  }
  const byKey = new Map(rows.map(r => [r.key, r.value]));
  const needsValue = byKey.get("x.needs");
  const dataValue = byKey.get("data");
  const needsRaw = needsValue == null ? [] : inner(needsValue);
  const dataRaw = dataValue == null ? {} : inner(dataValue);
  const needsParsed = z.array(needSchema).safeParse(needsRaw ?? []);
  const dataParsed = dataDocSchema.safeParse(dataRaw ?? {});
  if (!needsParsed.success || !dataParsed.success) unreadable();
  const people: PersonDoc[] = [...(dataParsed.success ? (dataParsed.data.people ?? []) : [])];
  const seen = new Set(people.flatMap(p => (p.id == null ? [] : [String(p.id)])));
  const foundKeys = [
    "x.found",
    ...[...byKey.keys()].filter(k => /^x\.found\.\d+$/.test(k)).sort((a, b) => Number(a.slice(8)) - Number(b.slice(8)))
  ];
  for (const key of foundKeys) {
    if (!byKey.has(key)) continue;
    const found = foundDocSchema.safeParse(inner(byKey.get(key)) ?? {});
    if (!found.success) unreadable();
    for (const [id, rec] of Object.entries(found.success ? found.data : {})) {
      if (!rec.person) continue;
      const person = { ...rec.person, id: rec.person.id ?? id };
      const pid = person.id == null ? "" : String(person.id);
      if (pid && seen.has(pid)) continue;
      if (pid) seen.add(pid);
      people.push(person);
    }
  }
  return { needs: needsParsed.success ? needsParsed.data : [], people };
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
  let n = 0;
  needs.forEach((need, index) => {
    if (!needOpen(need) || !ownsNeed(need, memberName, lead)) return;
    const key = needKey(need, index);
    const onNeed = memberPlaces(people, need, true)
      .map(i => people[i])
      .filter((p): p is PersonDoc => !!p && !skippedOn(p, key));
    n += interviewedThisWeek(onNeed, key, zone, now);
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
  const at = people.indexOf(person);
  return !needs.some(n => needOpen(n) && memberPlaces(people, n, true).includes(at));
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

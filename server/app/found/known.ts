/* The people an agency already knows, for a need: found for another need (found_person) or held in the copy of the CRM (crm_person), each
   once. The main work must be in the profile: the first group of the need's keywords. The other groups and the place only put people first.
   The rules of contact are asked here, so nobody they keep out joins a need; whom they keep out is told apart, with the reason.
   A search of a service may never answer the same person again, so without this somebody found for one need is lost for the next. */
import { z } from "zod";
import type { Criteria } from "../../connectors/contracts/people-search.ts";
import { positionsOf } from "../../../src/contracts/crm-connector.ts";
import { looksOf } from "../../../src/same-person.ts";
import { answersOf, JOBS } from "../crm-copy/doubles.ts";
import { NOT_TWICE } from "../crm-copy/sources.ts";
import type { Database, Queryable, Rows } from "../db/database.ts";
import { rulesOfSearch } from "../rules/of-search.ts";
import type { Why } from "../schedule/stored-docs.ts";
import { handleOfValue } from "./identity.ts";
import { ensureFoundSchema } from "./schema.ts";
import type { FoundRecord } from "./store.ts";

/** The most people one need starts with; the answer says how many more there are. */
export const KNOWN_MAX = 200;

type Job = { title: string; company: string | null; from: string | null; to: string | null };
/** positions: of a person of the CRM, whose line in the lists holds no employer. by, on: who found somebody last, and when. crmId: of
    somebody found whom the CRM holds too. */
export type Known =
  | {
      from: "found";
      person: FoundRecord & { id: string; source: string };
      by: string | null;
      on: string | null;
      crmId: string | null;
    }
  | { from: "crm"; id: string; name: string; positions: Job[] };
export type KnownPeople = { total: number; people: Known[]; ruledOut: { who: Known; why: Why }[] };

/** The keywords as the word index reads them: one question for each group, any of whose words will do. The index of the people found keeps
    accents and the one of the CRM does not, so a word is asked both ways. A group of no word that can be asked is null. */
const QUESTIONS = `select (
    select string_agg(q::text, ' | ') from (
      select phraseto_tsquery('simple', w) as q from jsonb_array_elements_text(g.words) w
      union select phraseto_tsquery('simple', unaccent(w)) from jsonb_array_elements_text(g.words) w
    ) x where numnode(q) > 0
  ) as q from jsonb_array_elements($1::jsonb) with ordinality g(words, place) order by g.place`;
/* $1: the main work; $2: the other groups; $3: the places */
const RANK = (index: string, place: string) => `
  (select count(*) from unnest(array[$1::text] || $2::text[]) q where ${index} @@ q::tsquery)::int as hits,
  exists (select 1 from unnest($3::text[]) w where strpos(lower(unaccent(${place})), lower(unaccent(w))) > 0) as near,
  count(*) over ()::int as of`;
/* sighting: the times they were found that count, of found_person_source; $4: the need */
const FOUND = (sighting: string, where: string) => `
  select f.handle, f.vendor_ids, f.short, f."full", f.linkedin_url, s.by_name, s.vendor, s.found_at, f.last_seen_at as seen,
    array(select lower(v #>> '{}') from jsonb_path_query(coalesce(f.contact -> 'email', '{}'), 'strict $.**') v
      where jsonb_typeof(v) = 'string' and v #>> '{}' like '%@%') as mails,
    ${RANK("f.search_text", "coalesce(f.place, '')")}
  from found_person f
  join lateral (
    select x.vendor, x.found_at, (select name from member where identity = x.by_user and identity_kind <> 'local-removed' limit 1) as by_name
    from found_person_source x where x.person_key = f.key and ${sighting} order by x.found_at desc limit 1
  ) s on true
  where ${where} order by hits desc, near desc, seen desc, f.key limit ${KNOWN_MAX}`;
/* whom only the need's own search found is not somebody known before it */
const FOUND_BEFORE = FOUND("($4::text is null or x.need_id is distinct from $4)", "f.search_text @@ $1::tsquery");
const FOUND_HERE = FOUND("x.need_id = $4", "true");
const IN_CRM = `
  select p.id, concat_ws(' ', p.first_name, p.last_name) as name, p.linkedin_url, p.emails as mails, ${JOBS} as jobs,
    coalesce(p.crm_updated_at, p.synced_at) as seen,
    ${RANK("p.search", "concat_ws(' ', p.town, p.country)")}
  from crm_person p
  where p.removed_at is null and ${NOT_TWICE} and p.search @@ $1::tsquery order by hits desc, near desc, seen desc, p.id limit ${KNOWN_MAX}`;

const Rank = { hits: z.number(), near: z.boolean(), of: z.number(), seen: z.coerce.date().nullable() };
const Mails = z.array(z.string()).catch([]);
const FoundRow = z.object({
  ...Rank,
  handle: z.string().nullable(),
  vendorIds: z.record(z.string(), z.array(z.string())).catch({}),
  short: z.record(z.string(), z.json()).nullable(),
  full: z.record(z.string(), z.json()).nullable(),
  linkedinUrl: z.string().nullable(),
  byName: z.string().nullable(),
  vendor: z.string(),
  foundAt: z.coerce.date().nullable(),
  mails: Mails
});
const text = z
  .string()
  .nullish()
  .transform(v => v?.trim() || null);
const Jobs = z.array(z.object({ title: text, company: text, from: text, to: text }));
const CrmRow = z.object({
  ...Rank,
  id: z.string(),
  name: z.string(),
  linkedinUrl: z.string().nullable(),
  mails: Mails,
  /* read as the person's own page reads them, the newest first */
  jobs: z.unknown().transform(references => Jobs.parse(positionsOf({ references })))
});

/** Somebody of either store, with all that the rules of contact and the order need. */
type Somebody = {
  who: Known;
  handle: string | null;
  mails: string[];
  /** as the page names them: its rules and a "no" may be kept under it */
  appId: string;
  /** every record of the CRM that is them: a mark on any one holds them */
  crmIds: string[];
  employers: { company: string | null; current: boolean }[];
  /** what tells them from a record with none of their addresses */
  looks: string[];
  rank: Pick<z.infer<typeof FoundRow>, "hits" | "near" | "seen">;
};
const today = (employers: Somebody["employers"]) => employers.flatMap(e => (e.current ? [e.company] : []));
const lower = (mails: string[]) => mails.map(m => m.trim().toLowerCase()).filter(Boolean);
const Employment = z.array(z.object({ company: text, current: z.boolean().optional(), to: text })).catch([]);

function ofFound(row: z.infer<typeof FoundRow>): Somebody | null {
  const id = row.vendorIds[row.vendor]?.[0];
  if (!id) return null;
  const record = { ...row.short, ...row.full },
    jobs = Employment.parse(record.experience).map(e => ({ company: e.company, current: e.current ?? !e.to })),
    /* a short record may name the company of today, and no job */
    employers = jobs.length ? jobs : [{ company: text.catch(null).parse(record.company), current: true }];
  return {
    who: {
      from: "found",
      person: { ...record, id, source: row.vendor, linkedin: row.linkedinUrl },
      by: row.byName,
      on: row.foundAt?.toISOString() ?? null,
      crmId: null
    },
    handle: row.handle,
    mails: lower(row.mails),
    appId: `pdl-${id}`,
    crmIds: [],
    employers,
    looks: looksOf(text.catch(null).parse(record.name), today(employers)),
    rank: row
  };
}
const ofCrm = (row: z.infer<typeof CrmRow>): Somebody => {
  const employers = row.jobs.map(j => ({ company: j.company, current: !j.to }));
  return {
    who: {
      from: "crm",
      id: row.id,
      name: row.name,
      positions: row.jobs.map(j => ({ ...j, title: j.title ?? "" }))
    },
    handle: handleOfValue(row.linkedinUrl),
    mails: lower(row.mails),
    appId: row.id,
    crmIds: [row.id],
    employers,
    looks: looksOf(row.name, today(employers)),
    rank: row
  };
};
const addressOf = (p: Somebody) => p.handle && `https://www.linkedin.com/in/${p.handle}`;
const first = ({ rank: a }: Somebody, { rank: b }: Somebody) =>
  b.hits - a.hits || Number(b.near) - Number(a.near) || Number(b.seen) - Number(a.seen);
/** Each person once, the best first: somebody of the CRM who was found too is the one found, whose profile says more, and the CRM's marks
    hold them. They share an address, or the same name at the same employer when one of the two has no LinkedIn address to compare; whom a
    recruiter said are two people stay two. here: whom the need's own searches found, who are not offered again as the person of the CRM.
    A record of a CRM may hold a job title and no more, so its words cannot be counted against a whole profile's: the two take turns. */
async function once(db: Queryable, found: Somebody[], crm: Somebody[], here: Somebody[]) {
  const by = new Map<string, Somebody[]>();
  for (const p of [...found, ...here])
    for (const key of [p.handle ?? [], p.mails, p.looks].flat()) by.set(key, [...(by.get(key) ?? []), p]);
  const sharing = (keys: string[]) => keys.flatMap(k => by.get(k) ?? []),
    pairs = crm.flatMap(p => {
      const twins = [
        ...sharing([p.handle ?? [], p.mails].flat()),
        ...sharing(p.looks).filter(t => !t.handle || !p.handle)
      ];
      return [...new Set(twins)].map(twin => ({ p, twin }));
    }),
    answers = await answersOf(
      db,
      pairs.map(({ twin: t }) => ({ ref: t.appId, name: null, linkedin: addressOf(t), mails: t.mails, employer: null }))
    ),
    /* the surest sign is the first, and the last written stays */
    twinOf = new Map(
      pairs.flatMap(({ p, twin }, i) => (answers[i].get(p.appId) === "two" ? [] : [[p, twin] as const])).reverse()
    ),
    others = crm.filter(p => !twinOf.has(p));
  for (const [p, twin] of twinOf) {
    twin.crmIds.push(p.appId);
    twin.mails.push(...p.mails);
    if (twin.who.from === "found") twin.who.crmId = twin.crmIds[0];
  }
  found.sort(first);
  others.sort(first);
  return Array.from({ length: Math.max(found.length, others.length) }, (_, i) => [found[i], others[i]])
    .flat()
    .filter(p => p !== undefined);
}

const read = async <T>(db: Queryable, row: z.ZodType<T>, sql: string, values: unknown[]) => {
  const { rows }: Rows<object> = await db.query(sql, values);
  return z.array(row).parse(rows);
};

export async function knownPeople(
  db: Database,
  { criteria: c, needId, crm: asksCrm, now }: { criteria: Criteria; needId: string | null; crm: boolean; now: Date }
): Promise<KnownPeople> {
  const key = c.fields?.key,
    groups = key?.groups?.length ? key.groups : [key?.inc.length ? key.inc : c.titles],
    [main, ...others] = (
      await read(db, z.object({ q: z.string().nullable() }), QUESTIONS, [JSON.stringify(groups)])
    ).map(r => r.q);
  if (!main) return { total: 0, people: [], ruledOut: [] };
  await ensureFoundSchema(db);
  const ask = [main, others.filter(q => q !== null), c.fields?.loc?.inc ?? c.locations],
    askFound = [...ask, needId];
  const [found, crm, here] = await Promise.all([
      read(db, FoundRow, FOUND_BEFORE, askFound),
      asksCrm ? read(db, CrmRow, IN_CRM, ask) : [],
      needId ? read(db, FoundRow, FOUND_HERE, askFound) : []
    ]),
    rules = await rulesOfSearch(db, needId, now);
  const why = async (p: Somebody) => {
    for (const appId of [...new Set([p.appId, ...p.crmIds])]) {
      const no = await rules.why({
        url: addressOf(p),
        experience: p.employers,
        crmId: p.crmIds.find(id => id === appId),
        mails: p.mails,
        appId
      });
      if (no) return no;
    }
    return null;
  };
  const own = here.flatMap(r => ofFound(r) ?? []),
    all = await once(
      db,
      found.flatMap(r => ofFound(r) ?? []),
      crm.map(ofCrm),
      own
    ),
    told = new Set(all.map(p => p.appId)),
    /* a search of this need paid for them and did not offer them, whatever their words: told, so a person can decide otherwise */
    asked = [...all, ...own.filter(p => !told.has(p.appId))],
    people: Known[] = [],
    ruledOut: KnownPeople["ruledOut"] = [];
  for (let i = 0; i < asked.length; i += 5) {
    const some = asked.slice(i, i + 5),
      nos = await Promise.all(some.map(why));
    some.forEach((p, k) => {
      const no = nos[k];
      if (no) ruledOut.push({ who: p.who, why: no });
      else if (told.has(p.appId)) people.push(p.who);
    });
  }
  const beyond = (rows: { of: number }[]) => (rows[0]?.of ?? 0) - rows.length;
  return { total: people.length + beyond(found) + beyond(crm), people: people.slice(0, KNOWN_MAX), ruledOut };
}

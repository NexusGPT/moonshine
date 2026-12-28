/* The copy through the CRM contract (server/connectors/contracts/crm.ts): the people, the clients and the open needs of the CRM
   connector the settings name, read a page at a time, written into the copy's own tables.

   createContractCopy({ db, connector, name, keyedAt, log, sleep }) -> { start, stop, tick, status, runLoop, idle }
     connector  a function answering the connector object (the registry's, with the key typed on Connections), or the object itself
     name       the connector's name in the settings: every line this copy writes carries it in its raw column (raw.connector)
     keyedAt    a function answering when the CRM's key was last typed, or undefined: no key typed here

   WHAT A RUN DOES
     order     people (listPeople), clients (listClients), needs (listNeeds with state "open"); each a page at a time, the cursor is the
               connector's own `next`, given back as `after`. Then the end.
     lines     people -> crm_person (kind "candidate", id "candidate:<id>"), clients -> crm_company, needs -> crm_opportunity (state 5,
               the copy's code of an open request), in the shapes the People page and the client page read. Only the fields of the
               contract's shapes are stored: no gender, no birth date, no age, whatever a connector answers.
     one line  `insert ... on conflict do update`: a second copy of the same CRM changes only the times.
     removed   a line of this connector the CRM no longer lists gets removed_at, never deleted, and only when its whole list was read
               in this run with no failed page; a line that comes back gets removed_at emptied. closeList holds back the rest: an
               empty list of people or clients removes nobody; those that go many at a time get missing_since and stay, until the CRM lists
               them again or an administrator removes them (hold.ts); a record that does not hold still counts as listed. The lines of another CRM are marked
               once this one's whole list of that object was read and held somebody (and, with the clients, the sample contacts of
               the sample's clients): the pages show one CRM at a time, and a later copy of the other brings its lines back. The sample
               the start seeds is the sample connector's own lines (raw.connector "sample", scripts/seed-sample.ts). A copy deletes
               no line: only clearing the sample does (drop-sample.ts).
     failed    a page that throws, or answers outside the contract's shape, counts 1 failed for its object and ends that list (its next
               cursor is unknown); a line outside the person, client or need shape counts 1 failed. The run goes on with the next
               object. A run that read nothing and had a failed page ends "failed" with a plain reason; it never loops on a page.
     wait      a page the CRM is too busy for (rate-limited, unavailable, busy) is asked again, after the wait it named or WAITS. When it
               still says rate-limited, the run ends "stopped" at that page, and the next tick or start goes on from there; any other
               code counts as a failed page.
     nightly   tick({ nightly: true }) goes on with a run a rate limit stopped, and copies again a CRM whose last run started more than
               20 hours ago. It never starts a CRM's first copy: a person does.
     group     the people of one group of the CRM, when the agency chose one (progress.group; null: everybody). Another choice made
               meanwhile ends the run like another key does. Whoever is outside a newly chosen group leaves without a wait. A
               group that is gone from the CRM ends the run "failed" (GROUP_GONE): nobody is removed, no other list is asked.
     no key    a page that answers not-connected ends the run "stopped" before anything is counted: no other list is asked, no line is
               marked removed, and the cursor stays where it is for the next start. A connector that answers null (another CRM
               was picked) ends it the same way.
     progress  crm_sync_run.progress = { engine: "connector", connector, group, objects: { people, clients, needs: { read, written, failed,
               pagesFailed, removed } }, error?, reason? }; cursor = { object, after, pages }.
     steps     one step = one page: its lines, the cursor and the progress are written in ONE transaction, so a stop or a crash never
               loses or repeats a page. start resumes a stopped run at its cursor; start and tick take up a run of this CRM whose
               heartbeat is old, which a restart left behind: a loop writes it each BEAT_MS, however long a page takes. A run
               started before the CRM's key last changed ends instead: the key may be of another account, where its place says
               nothing.
     logs      the object, counts and a code (log.ts). Never a name, an e-mail, a phone or a text of the CRM. */

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { id as idShape } from "../../connectors/contracts/_shapes.ts";
import { person as personShape, client as clientShape, need as needShape } from "../../connectors/contracts/crm.ts";
import { ConnectorError } from "../../connectors/errors.ts";
import { faultOf } from "../db/database.ts";
import { loadRun } from "./run-state.ts";
import { BEAT_MS, NIGHTLY_GAP_HOURS } from "./run.ts";
import { ensureCrmCopy, countOf, countsOf } from "./schema.ts";
import { makeLog, consoleLog } from "./log.ts";
import { isObject, plain } from "./common.ts";
import { searchSql } from "./upsert.ts";

export const STALE_HEARTBEAT_SECONDS = 60;
export const OPEN_STATE = 5;
export const OBJECTS: CopyObject[] = ["people", "clients", "needs"];
export const SAMPLE_CONNECTOR = "sample"; /* the sample CRM connector's name in the settings (connectors/crm/sample) */
/** People, or clients, wait when more than one in five would go in one copy, and at least ten: a mistake in the CRM looks like that. */
const HOLD = { from: 10, oneIn: 5 };
export const waits = (gone: number, before: number) => gone >= HOLD.from && gone * HOLD.oneIn > before;

/** Each object: the connector's function, its input, the table, its key and the raw column that names the connector. */
export const LISTS: Record<
  CopyObject,
  { fn: keyof CrmLists; args: { state?: "open" | "all" }; table: string; key: string; raw: string }
> = {
  people: { fn: "listPeople", args: {}, table: "crm_person", key: "id", raw: "raw_list" },
  clients: { fn: "listClients", args: {}, table: "crm_company", key: "crm_id", raw: "raw" },
  needs: { fn: "listNeeds", args: { state: "open" }, table: "crm_opportunity", key: "crm_id", raw: "raw" }
};

import type { ZodType, output } from "zod";
import type { CopyRow } from "./upsert.ts";
import type { Rows } from "../db/database.ts";
import type { Database, Queryable, SyncRunRow } from "./schema.ts";
import type { LoopEnd, StepEnd } from "./run-state.ts";
export type CopyObject = "people" | "clients" | "needs";
/** What the copy asks of a CRM connector (server/connectors/contracts/crm.ts): the three lists, a page at a time. A
   connector is outside code: each page and each line is checked where it is read. */
export type ReadList = (input: {
  state?: "open" | "all";
  group?: string;
  after?: string;
}) => Promise<{ items: unknown[]; next?: unknown }>;
export type CrmLists = { listPeople: ReadList; listClients: ReadList; listNeeds: ReadList };
/** Where a run is and its counters, as it saves them. */
export type Cursor = { object: CopyObject | "end"; after: string | null; pages: number; tries?: number };
export type Counts = {
  read: number;
  written: number;
  failed: number;
  pagesFailed: number;
  removed: number;
  /** this CRM's lines before the first page: new arrivals must not hide how many go */
  before?: number;
  /** the list was read to its end, with no failed page */
  whole?: true;
  /** a record had no number that could be read: who is not listed is not known */
  unnamed?: true;
};
export type Progress = {
  engine: "connector";
  connector: string;
  /** the group of people it reads; null, or absent in a run of before: everybody */
  group?: string | null;
  objects: Record<CopyObject, Counts>;
  lastCode?: string;
  error?: string;
  reason?: string;
};

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const hostOf = (site: string | null) => {
  try {
    return site ? new URL(/^[a-z]+:\/\//i.test(site) ? site : `https://${site}`).hostname : null;
  } catch {
    return null;
  }
};

/** The CRM's own id of a record. Some connectors name the kind in it ("candidate:12"): the copy writes the kind itself. */
const bare = (kind: "candidate" | "company" | "opportunity", id: string) =>
  id.startsWith(`${kind}:`) ? id.slice(kind.length + 1) : id;
/** A person of the contract as a row of crm_person: only the contract's fields. */
export function personRow(p: output<typeof personShape>, connector: string) {
  const words = p.name.trim().split(/\s+/);
  const first = words.length > 1 ? words.slice(0, -1).join(" ") : words[0],
    last = words.length > 1 ? words[words.length - 1] : null;
  return {
    id: `candidate:${bare("candidate", p.id)}`,
    kind: "candidate",
    crm_id: bare("candidate", p.id),
    first_name: first,
    last_name: last,
    title: text(p.headline),
    town: text(p.location),
    emails: p.email ? [p.email] : [],
    skills: p.skills.length ? p.skills.join(", ") : null,
    tools: [],
    raw_list: {
      connector,
      /* as the connector gave it: getPerson() is asked with it */
      id: p.id,
      name: p.name,
      /* the past jobs, where and as the built-in copy keeps them: one reader for both (positionsOf) */
      attributes: {
        references: p.positions.map(j => ({
          title: j.title,
          company: j.company,
          startDate: j.from,
          endDate: j.to ?? ""
        }))
      },
      history: p.history
    },
    name_search: plain(p.name),
    no_email: p.noEmail ?? null
  };
}
/** A client of the contract as a row of crm_company (state 1: a client). */
export function clientRow(c: output<typeof clientShape>, connector: string) {
  const domain = hostOf(text(c.site));
  return {
    crm_id: bare("company", c.id),
    name: c.name,
    state: 1,
    website: text(c.site),
    domain,
    domain_source: domain ? "website" : null,
    raw: { connector, own: c.own },
    name_search: plain(c.name)
  };
}
/** An open need of the contract as a row of crm_opportunity. */
export function needRow(n: output<typeof needShape>, connector: string) {
  return {
    crm_id: bare("opportunity", n.id),
    title: n.title,
    state: OPEN_STATE,
    company_id: n.client ? bare("company", n.client.id) : null,
    description: text(n.description),
    crm_created_at: n.openedOn ? `${n.openedOn}T00:00:00Z` : null,
    raw: { connector, owner: n.owner, client: n.client ? n.client.name : null }
  };
}
/** The row of one line of a list, or null for a line outside the shape. */
const reader =
  <S extends ZodType>(
    shape: S,
    row: (line: output<S>, connector: string) => CopyRow
  ): ((item: unknown, connector: string) => CopyRow | null) =>
  (item, connector) => {
    const line = shape.safeParse(item);
    return line.success ? row(line.data, connector) : null;
  };
/* a field outside the shape (a gender, a birth date, an age) is dropped, never stored */
const ROW = {
  people: reader(personShape.strip(), personRow),
  clients: reader(clientShape.strip(), clientRow),
  needs: reader(needShape.strip(), needRow)
};

/**
 * Every line of one object of a connector, read page after page and checked as a run checks them: the rows a run writes.
 * A page that throws ends the read with that error; a line outside the shape is left out.
 */
export async function linesOf(c: CrmLists, object: CopyObject, name: string) {
  const L = LISTS[object];
  const rows: CopyRow[] = [];
  let after: string | null = null;
  do {
    const page: Awaited<ReturnType<ReadList>> = await c[L.fn]({ ...L.args, ...(after ? { after } : {}) });
    for (const item of page.items) {
      const row = ROW[object](item, name);
      if (row) rows.push(row);
    }
    after = typeof page.next === "string" && page.next ? page.next : null;
  } while (after);
  return rows;
}

const numbered = z.object({ id: idShape });
/** The key of a line whose record does not hold, when its number still does: the CRM lists it. */
const keyOf = (object: CopyObject, item: unknown) => {
  const { data } = numbered.safeParse(item);
  if (!data) return null;
  return object === "people"
    ? `candidate:${bare("candidate", data.id)}`
    : bare(object === "clients" ? "company" : "opportunity", data.id);
};

/** The columns each object writes (beside its key, synced_at and removed_at). */
const COLS = {
  people: {
    /* the opt-out is written over by a rule of its own (upsertSql) */
    insertOnly: ["id", "kind", "crm_id", "no_email"],
    cols: ["first_name", "last_name", "title", "town", "emails", "skills", "tools", "raw_list", "name_search"]
  },
  clients: {
    insertOnly: ["crm_id"],
    cols: ["name", "state", "website", "domain", "domain_source", "raw", "name_search"]
  },
  needs: { insertOnly: ["crm_id"], cols: ["title", "state", "company_id", "description", "crm_created_at", "raw"] }
};
const q = (c: string) => `"${c}"`;
const personSearch = (s: string) =>
  searchSql({
    first: `${s}.first_name`,
    last: `${s}.last_name`,
    title: `${s}.title`,
    skills: `${s}.skills`,
    tools: `${s}.tools`,
    town: `${s}.town`,
    summary: "null"
  });

/** insert ... on conflict (key) do update: one statement a page; the rows travel as one json parameter. */
export function upsertSql(object: CopyObject) {
  const L = LISTS[object],
    { insertOnly, cols } = COLS[object],
    all = [...insertOnly, ...cols],
    search = object === "people";
  const ins = [...all.map(q), "synced_at", ...(search ? ["search"] : [])].join(", ");
  const sel = [...all.map(c => `x.${q(c)}`), "now()", ...(search ? [personSearch("x")] : [])].join(", ");
  const upd = [
    ...cols.map(c => `${q(c)} = excluded.${q(c)}`),
    "synced_at = now()",
    "removed_at = null",
    ...(object === "needs" ? [] : ["missing_since = null"]),
    /* a CRM that does not say it (a field hidden since, say) never clears an opt-out: they would be written to again */
    ...(search
      ? ["no_email = coalesce(excluded.no_email, crm_person.no_email)", `search = ${personSearch("excluded")}`]
      : [])
  ].join(", ");
  return `insert into ${L.table} (${ins}) select ${sel} from jsonb_populate_recordset(null::${L.table}, $1::jsonb) x on conflict (${q(L.key)}) do update set ${upd}`;
}

const firstCursor = (): Cursor => ({ object: OBJECTS[0], after: null, pages: 0 });
const noCounts = (): Counts => ({ read: 0, written: 0, failed: 0, pagesFailed: 0, removed: 0 });
const firstProgress = (connector: string, group: string | null = null): Progress => ({
  engine: "connector",
  connector,
  group,
  objects: { people: noCounts(), clients: noCounts(), needs: noCounts() }
});
/** The cursor a run saved, or null when it saved none of this engine's. */
const isCursor = (v: unknown): v is Cursor => isObject(v) && (v.object === "end" || OBJECTS.some(o => o === v.object));
const isProgress = (v: unknown): v is Progress => isObject(v) && v.engine === "connector";
const codeOfError = (e: unknown) => {
  const { code } = faultOf(e);
  return typeof code === "string" && /^[a-z-]{2,30}$/.test(code) ? code : "internal";
};
/** The plain reason of a run that read nothing, or that stopped because the CRM has no key now. */
const REASON: Record<string, string> = {
  "not-connected": "the CRM is waiting for its key",
  "not-found": "the CRM answered that a list is not there",
  refused: "the CRM refused the key",
  unavailable: "the CRM did not answer",
  invalid: "the CRM's answer was not in the contract's shape",
  internal: "the CRM connector failed",
  "rate-limited": "the CRM asks to wait before the next call",
  "not-wired": "the CRM of this copy is not in use now",
  "new-key": "the CRM's key, or the list to copy, was changed: the copy starts again from the first page",
  "group-gone": "the list to copy is no longer in the CRM"
};
/** The end of a run whose group of people is no longer in the CRM. */
export const GROUP_GONE = "group-gone";

/** How long a page waits before it is asked again when the CRM names no time, one a try; a longer wait than MAX_WAIT is not sat out. */
const WAITS = [2_000, 10_000, 30_000];
const MAX_WAIT = 30_000; /* a longer wait is left to the next start */
const BUSY = new Set(["rate-limited", "unavailable", "busy"]);

export function createContractCopy({
  db,
  connector,
  name,
  keyedAt = async () => undefined,
  group = async () => null,
  log: sink = consoleLog,
  sleep = ms => new Promise(done => setTimeout(done, ms))
}: {
  db: Database;
  connector: Partial<CrmLists> | null | (() => Partial<CrmLists> | null | Promise<Partial<CrmLists> | null>);
  name: string;
  keyedAt?: () => Promise<string | undefined>;
  /** the group of people chosen now, by its id; null: everybody */
  group?: () => Promise<string | null>;
  log?: import("./log.ts").Sink;
  sleep?: (ms: number) => Promise<unknown>;
}) {
  const lg = makeLog(sink);
  const getConnector = typeof connector === "function" ? connector : async () => connector;
  const active: Map<string, { stop: boolean; done: Promise<void> }> =
    new Map(); /* run id -> { stop, done } of a loop of THIS process */

  async function save(tx: Queryable, id: string, cursor: Cursor, progress: Progress) {
    const r = await tx.query(
      "update crm_sync_run set cursor = $2::jsonb, progress = $3::jsonb, heartbeat_at = now() where id = $1 and state = 'running'",
      [id, JSON.stringify(cursor), JSON.stringify(progress)]
    );
    return r.rowCount > 0;
  }
  async function finish(id: string, state: SyncRunRow["state"], progress: Progress) {
    const r = await db.query(
      "update crm_sync_run set state = $2, ended_at = now(), heartbeat_at = now(), progress = $3::jsonb where id = $1 and state = 'running'",
      [id, state, JSON.stringify(progress)]
    );
    if (r.rowCount)
      lg(
        "run",
        state === "done" ? "run-done" : state === "failed" ? "run-failed" : "run-stopped",
        Object.fromEntries(OBJECTS.map(o => [o, progress.objects[o].read]))
      );
  }

  /** Reads one page of the cursor's object. Answers { items } or { code }. */
  async function readPage(
    read: ReadList,
    object: CopyObject,
    after: string | null,
    only?: string | null
  ): Promise<{ items: unknown[]; next: string | null; code?: undefined } | { code: string; retryAfter?: number }> {
    try {
      const answer = await read({
        ...LISTS[object].args,
        ...(object === "people" && only ? { group: only } : {}),
        ...(after ? { after } : {})
      });
      const page = answer && typeof answer === "object" && Array.isArray(answer.items) ? answer : null;
      if (!page) return { code: "invalid" };
      return { items: page.items, next: typeof page.next === "string" && page.next ? page.next : null };
    } catch (e) {
      return {
        code: codeOfError(e),
        ...(e instanceof ConnectorError && e.retryAfter ? { retryAfter: e.retryAfter } : {})
      };
    }
  }

  /** This connector's lines of an object that are not removed. $1 is its name. */
  const live = (object: CopyObject) =>
    `removed_at is null and ${LISTS[object].raw} ->> 'connector' = $1${object === "people" ? " and kind = 'candidate'" : ""}`;

  /**
   * Whether this run reads another group than the last one that read its people whole: whoever is outside was left out on purpose.
   * Never for everybody: whoever was in a group is among them.
   */
  async function choseOthers(tx: Queryable, runId: string, now: Progress["group"]) {
    if (!now) return false;
    const { rows }: Rows<{ group: string | null }> = await tx.query(
      `select progress ->> 'group' as "group" from crm_sync_run
       where id <> $1 and progress ->> 'connector' = $2 and progress #>> '{objects,people,whole}' = 'true'
         and progress #>> '{objects,people,read}' <> '0' and progress #> '{objects,people,unnamed}' is null
       order by started_at desc limit 1`,
      [runId, name]
    );
    return (rows[0]?.group ?? null) !== now;
  }

  /** The whole list was read: decides about the lines of this connector it no longer names. In the last page's transaction. */
  async function closeList(tx: Queryable, object: CopyObject, runId: string, progress: Progress) {
    const { table } = LISTS[object],
      p = progress.objects[object];
    p.whole = true;
    if (!p.read && object !== "needs") return lg(object, "list-empty", { before: p.before });
    if (p.unnamed) return;
    const gone = `${live(object)} and synced_at < (select started_at from crm_sync_run where id = $2)`;
    const chosen = object === "people" && (await choseOthers(tx, runId, progress.group));
    if (object !== "needs" && !chosen) {
      const n = await countOf(tx, `select count(*) as n from ${table} where ${gone}`, [name, runId]);
      if (waits(n, p.before ?? 0)) {
        await tx.query(`update ${table} set missing_since = coalesce(missing_since, now()) where ${gone}`, [
          name,
          runId
        ]);
        return lg(object, "removals-held", { gone: n, before: p.before });
      }
    }
    /* whoever was held before stays held: only a press removes them, or the choice of a group they are not in */
    const r = await tx.query(
      `update ${table} set removed_at = now() where ${gone}${object === "needs" || chosen ? "" : " and missing_since is null"}`,
      [name, runId]
    );
    p.removed += r.rowCount;
  }

  /**
   * Marks removed the lines of every other CRM once the whole list of this one was read, so the pages show one CRM at a time;
   * a list that held nobody hides nobody. A line that names no connector stays: it may be the agency's own. With the sample's
   * clients go their sample contacts. Nothing is deleted: a later copy of that CRM brings its lines back.
   */
  async function hideOthers(tx: Queryable, object: CopyObject) {
    const L = LISTS[object];
    if (object === "clients" && name !== SAMPLE_CONNECTOR)
      await tx.query(
        `update crm_contact set removed_at = now() where removed_at is null and raw ->> 'sample' = 'true' and company_id in (select crm_id from crm_company where raw ->> 'connector' = $1)`,
        [SAMPLE_CONNECTOR]
      );
    await tx.query(
      `update ${L.table} set removed_at = now() where removed_at is null and ${L.raw} ->> 'connector' <> $1`,
      [name]
    );
  }

  /** Whether a run started before the key last changed, or reads other people than those chosen now. */
  const outdated = async (run: Pick<SyncRunRow, "startedAt">, progress: Progress) =>
    Date.parse(run.startedAt) < Date.parse((await keyedAt()) ?? "") || (progress.group ?? null) !== (await group());

  /** One step: one page of the cursor's object, or the end. Answers { ended, state }. */
  async function step(id: string): Promise<StepEnd & { wait?: number }> {
    const run = await loadRun(db, id);
    if (!run) throw new Error("no such run");
    if (run.state !== "running") return { ended: true, state: run.state };
    const cursor = isCursor(run.cursor) ? run.cursor : firstCursor();
    const progress = isProgress(run.progress) ? run.progress : firstProgress(name);
    if (cursor.object === "end") {
      const read = OBJECTS.reduce((n, o) => n + progress.objects[o].read, 0),
        failedPages = OBJECTS.reduce((n, o) => n + progress.objects[o].pagesFailed, 0);
      if (read === 0 && failedPages > 0) {
        const code = progress.lastCode || "internal";
        await finish(id, "failed", { ...progress, error: code, reason: REASON[code] || REASON.internal });
        return { ended: true, state: "failed" };
      }
      await finish(id, "done", progress);
      return { ended: true, state: "done" };
    }
    if (await outdated(run, progress)) {
      await finish(id, "stopped", { ...progress, lastCode: "new-key", reason: REASON["new-key"] });
      return { ended: true, state: "stopped" };
    }
    const object = cursor.object,
      p = progress.objects[object];
    const nextObject = (): Cursor => ({ object: OBJECTS[OBJECTS.indexOf(object) + 1] ?? "end", after: null, pages: 0 });
    let c: Partial<CrmLists> | null;
    try {
      c = await getConnector();
    } catch (e) {
      c = null;
    }
    if (!c) {
      await finish(id, "stopped", { ...progress, lastCode: "not-wired", reason: REASON["not-wired"] });
      return { ended: true, state: "stopped" };
    }
    const read = c[LISTS[object].fn];
    const got =
      typeof read === "function"
        ? await readPage(input => read.call(c, input), object, cursor.after, progress.group)
        : { code: "internal" };
    if (got.code === "not-connected") {
      await finish(id, "stopped", { ...progress, lastCode: got.code, reason: REASON[got.code] });
      return { ended: true, state: "stopped" };
    }
    if (got.code === "not-found" && object === "people" && progress.group) {
      await finish(id, "failed", { ...progress, error: GROUP_GONE, reason: REASON[GROUP_GONE] });
      return { ended: true, state: "failed" };
    }
    if (got.code !== undefined) {
      const tries = cursor.tries ?? 0,
        wait = got.retryAfter ? got.retryAfter * 1000 : WAITS[tries];
      if (BUSY.has(got.code) && tries < WAITS.length && wait <= MAX_WAIT) {
        await db.transaction(tx => save(tx, id, { ...cursor, tries: tries + 1 }, progress));
        return { ended: false, state: "running", wait };
      }
      if (got.code === "rate-limited") {
        await db.transaction(tx => save(tx, id, { ...cursor, tries: 0 }, progress));
        await finish(id, "stopped", { ...progress, lastCode: got.code, reason: REASON[got.code] });
        return { ended: true, state: "stopped" };
      }
      p.failed += 1;
      p.pagesFailed += 1;
      progress.lastCode = got.code;
      lg(object, "page-failed", { page: cursor.pages + 1 });
      lg(object, "list-incomplete", { read: p.read });
      await db.transaction(tx => save(tx, id, nextObject(), progress));
      return { ended: false, state: "running" };
    }
    /* by key: a page may name a record twice, and one statement cannot write a line twice. What it said last stays */
    const byKey: Map<unknown, CopyRow> = new Map(),
      listed: string[] = [];
    for (const item of got.items) {
      const row = ROW[object](item, name);
      if (!row) {
        const key = keyOf(object, item);
        if (key) listed.push(key);
        else p.unnamed = true;
        p.failed += 1;
        lg(object, "row-refused", {});
        continue;
      }
      byKey.set(row[LISTS[object].key], row);
    }
    const rows = [...byKey.values()];
    p.read += got.items.length;
    const listDone = !got.next;
    let stillRunning = true;
    await db
      .transaction(async tx => {
        p.before ??= await countOf(tx, `select count(*) as n from ${LISTS[object].table} where ${live(object)}`, [
          name
        ]);
        if (rows.length) {
          await tx.query(upsertSql(object), [JSON.stringify(rows)]);
          p.written += rows.length;
        }
        if (listed.length)
          await tx.query(
            `update ${LISTS[object].table} set synced_at = now(), removed_at = null${object === "needs" ? "" : ", missing_since = null"}
             where ${LISTS[object].raw} ->> 'connector' = $1 and ${LISTS[object].key} = any($2::text[])`,
            [name, listed]
          );
        if (listDone) {
          if (p.pagesFailed === 0) {
            await closeList(tx, object, id, progress);
            if (p.written > 0) await hideOthers(tx, object);
          } else lg(object, "list-incomplete", { read: p.read });
        }
        stillRunning = await save(
          tx,
          id,
          listDone ? nextObject() : { object, after: got.next, pages: cursor.pages + 1 },
          progress
        );
        if (!stillRunning) throw new Superseded();
      })
      .catch(e => {
        if (!(e instanceof Superseded)) throw e;
      });
    if (!stillRunning) return { ended: true, state: "stopped" };
    if (listDone) lg(object, "list-read", { read: p.read, written: p.written, failed: p.failed, removed: p.removed });
    return { ended: false, state: "running" };
  }

  /** Calls the next step until the run ends or is stopped; `maxSteps` leaves a run half-way (a test's way). */
  async function runLoop(id: string, { maxSteps = Infinity }: { maxSteps?: number } = {}): Promise<LoopEnd> {
    const running = active.get(id);
    if (running) return running.done.then(() => ({ ended: false, state: "running", steps: 0 }));
    let loopDone = () => {};
    const done: Promise<void> = new Promise(res => {
      loopDone = res;
    });
    const rec = { stop: false, done };
    active.set(id, rec);
    /* a page may take the CRM minutes: the run says it is alive while it waits for one */
    const beat = setInterval(() => {
      db.query("update crm_sync_run set heartbeat_at = now() where id = $1 and state = 'running'", [id]).catch(
        () => {}
      );
    }, BEAT_MS);
    let steps = 0;
    try {
      for (;;) {
        if (rec.stop) {
          const run = await loadRun(db, id);
          await db.query(
            "update crm_sync_run set state = 'stopped', ended_at = now(), heartbeat_at = now() where id = $1 and state = 'running'",
            [id]
          );
          if (run && run.state === "running") lg("run", "run-stopped");
          return { ended: true, state: "stopped", steps };
        }
        if (steps >= maxSteps) return { ended: false, state: "running", steps };
        let r;
        try {
          r = await step(id);
        } catch (e) {
          lg("run", "step-failed", {});
          const run = await loadRun(db, id).catch(() => null);
          const progress = isProgress(run?.progress) ? run.progress : firstProgress(name);
          await finish(id, "failed", {
            ...progress,
            error: "internal",
            reason: "the copy could not write its lines"
          }).catch(() => {});
          return { ended: true, state: "failed", steps };
        }
        steps++;
        if (r.ended) return { ended: true, state: r.state, steps };
        /* a second at a time, so that a stop does not wait for the whole of it */
        for (let left = r.wait ?? 0; left > 0 && !rec.stop; left -= 1000) await sleep(Math.min(left, 1000));
      }
    } finally {
      clearInterval(beat);
      active.delete(id);
      loopDone();
    }
  }

  let lastLaunch: Promise<LoopEnd | undefined> = Promise.resolve(undefined);
  const launch = (id: string) => runLoop(id).catch(() => undefined);

  /** Whether a run's place is one in this CRM's lists, read with the key in use. */
  const isOwn = async (run: Pick<SyncRunRow, "progress" | "startedAt">) =>
    isProgress(run.progress) && run.progress.connector === name && !(await outdated(run, run.progress));
  type Live = Pick<SyncRunRow, "id" | "progress" | "startedAt"> & { stale: boolean };
  async function liveRun() {
    const { rows }: Rows<Live> = await db.query(
      `select id, progress, started_at, heartbeat_at < now() - make_interval(secs => ${STALE_HEARTBEAT_SECONDS}) as stale from crm_sync_run where state = 'running' limit 1`
    );
    return rows[0];
  }
  /**
   * Takes up the run a restart left behind. False when it still runs, here or in another process. A run of another CRM, or of
   * the key before, is ended instead: its place says nothing about this one's lists.
   */
  async function takeUp(run: Live) {
    if (!run.stale || active.has(run.id)) return false;
    const own = await isOwn(run);
    const r = await db.query(
      `update crm_sync_run set heartbeat_at = now()${own ? "" : ", state = 'stopped', ended_at = now()"}
      where id = $1 and state = 'running' and heartbeat_at < now() - make_interval(secs => ${STALE_HEARTBEAT_SECONDS})`,
      [run.id]
    );
    if (!r.rowCount) return false;
    lg("run", "stalled");
    lg("run", own ? "run-resumed" : "run-stopped");
    return true;
  }

  async function start({
    kind = "manual",
    by = null,
    autorun = true
  }: {
    kind?: string;
    by?: string | null;
    autorun?: boolean;
  } = {}): Promise<{ started: true; id: string } | { started: false; reason: string }> {
    if (!["first", "manual", "nightly"].includes(kind)) return { started: false, reason: "invalid" };
    await ensureCrmCopy(db);
    let id: string | null = null;
    try {
      const live = await liveRun();
      if (live && !(await isOwn(live))) {
        /* its loop, here or in another process, writes nothing more once its run is stopped */
        await db.query(
          "update crm_sync_run set state = 'stopped', ended_at = now() where id = $1 and state = 'running'",
          [live.id]
        );
        lg("run", "run-stopped");
      } else if (live) {
        if (!(await takeUp(live))) return { started: false, reason: "already-running" };
        id = live.id;
      }
      const {
        rows: [last]
      }: Rows<Pick<SyncRunRow, "id" | "state" | "progress" | "startedAt">> = await db.query(
        "select id, state, progress, started_at from crm_sync_run order by started_at desc limit 1"
      );
      if (!id && last && last.state === "stopped" && (await isOwn(last))) {
        /* why it stopped goes with the stop: a run that then ends well must not carry it */
        const r = await db.query(
          "update crm_sync_run set state = 'running', ended_at = null, heartbeat_at = now(), progress = progress - 'reason' - 'lastCode' where id = $1 and state = 'stopped'",
          [last.id]
        );
        if (r.rowCount) {
          id = last.id;
          lg("run", "run-resumed");
        }
      }
      if (!id) {
        id = randomUUID();
        await db.query(
          "insert into crm_sync_run (id, kind, started_by, state, cursor, progress) values ($1, $2, $3, 'running', $4::jsonb, $5::jsonb)",
          [id, kind, by, JSON.stringify(firstCursor()), JSON.stringify(firstProgress(name, await group()))]
        );
        lg("run", "run-started");
      }
    } catch (e) {
      if (faultOf(e).pgCode === "23505") return { started: false, reason: "already-running" };
      throw e;
    }
    if (autorun) lastLaunch = launch(id);
    return { started: true, id };
  }

  async function stop() {
    await ensureCrmCopy(db);
    const {
      rows: [run]
    }: Rows<{ id: string }> = await db.query("select id from crm_sync_run where state = 'running' limit 1");
    if (!run) return { stopped: false, reason: "not-running" };
    const rec = active.get(run.id);
    if (rec) {
      rec.stop = true;
      await rec.done;
    } else {
      await db.query(
        "update crm_sync_run set state = 'stopped', ended_at = now(), heartbeat_at = now() where id = $1 and state = 'running'",
        [run.id]
      );
      lg("run", "run-stopped");
    }
    return { stopped: true };
  }

  /** Whether the timer has a copy to make: the CRM's last run was stopped by a rate limit, or started too long ago. */
  async function due() {
    const {
      rows: [last]
    }: Rows<{ limited: boolean; old: boolean }> = await db.query(
      `select state = 'stopped' and coalesce(progress ->> 'lastCode', '') = 'rate-limited' as limited, started_at < now() - make_interval(hours => ${NIGHTLY_GAP_HOURS}) as old
      from crm_sync_run where progress ->> 'connector' = $1 order by started_at desc limit 1`,
      [name]
    );
    return Boolean(last && (last.limited || last.old));
  }

  async function tick({ nightly = false, autorun = true }: { nightly?: boolean; autorun?: boolean } = {}) {
    await ensureCrmCopy(db);
    const run = await liveRun();
    if (!run) {
      if (!nightly || !(await due())) return { resumed: null, started: null };
      const s = await start({ kind: "nightly", by: "tick", autorun });
      return { resumed: null, started: s.started ? s.id : null };
    }
    if (!(await takeUp(run)) || !(await isOwn(run))) return { resumed: null, started: null };
    if (autorun) lastLaunch = launch(run.id);
    return { resumed: run.id, started: null };
  }

  /** The running run, the last run that ended, and the lines of the copy not marked removed, per object. */
  async function status() {
    const cols = "id, kind, state, started_at, ended_at, heartbeat_at, progress";
    const running: Promise<Rows<SyncRunRow>> = db.query(
      `select ${cols} from crm_sync_run where state = 'running' limit 1`
    );
    const before: Promise<Rows<SyncRunRow>> = db.query(
      `select ${cols} from crm_sync_run where state <> 'running' order by ended_at desc nulls last limit 1`
    );
    const [
      {
        rows: [run]
      },
      {
        rows: [last]
      },
      counts
    ] = await Promise.all([
      running,
      before,
      countsOf(
        db,
        OBJECTS,
        `select 'people' as object, count(*) as n from crm_person where removed_at is null
        union all select 'clients', count(*) from crm_company where removed_at is null
        union all select 'needs', count(*) from crm_opportunity where removed_at is null and state = ${OPEN_STATE}`
      )
    ]);
    return { run: run ?? null, last: last ?? null, counts };
  }

  const idle = () => lastLaunch;
  return { start, stop, tick, status, runLoop, step, idle };
}

class Superseded extends Error {}

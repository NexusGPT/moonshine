/* A person of the app saved to the CRM: once for the whole agency, and in the copy at once. The CRM is a stand-in whose own search never
   finds a record made a moment ago, as real ones do. A scratch database, invented people.
   Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/crm-copy/save-person.test.ts */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { ConnectorError } from "../../connectors/errors.ts";
import { type CrmConnector, EMAILS_ASKED } from "../../connectors/contracts/crm.ts";
import { createFixtureCrm, type FixturePerson } from "../../connectors/fixtures/crm/index.mjs";
import type { Database } from "../db/database.ts";
import { scratchDatabase } from "../schedule/tests/_scratch.ts";
import { checkPeople } from "./doubles.ts";
import { savePersonLinkedin } from "./person-linkedin.ts";
import { readMarks } from "./read/marks.ts";
import { readStatus } from "./read/status.ts";
import { SAVE_LOCK, savePerson } from "./save-person.ts";

let db: Database, drop: () => Promise<void>;
before(async () => {
  ({ db, drop } = await scratchDatabase());
});
after(() => drop());
beforeEach(async () => {
  await db.query("delete from crm_person");
  await db.query("delete from crm_sync_run");
  await db.query("delete from app_state where key like '@server/crm-%'");
});

const LINKEDIN = "https://www.linkedin.com/in/inv-ada-quill";
const ask = (more: object = {}) => ({
  personId: "web-1",
  name: "Ada Quill",
  linkedin: LINKEDIN,
  emails: Array<string>(),
  fields: { first: "Ada", last: "Quill", linkedin: LINKEDIN },
  ...more
});
/** A CRM with these people, and what it was asked to write. */
function crmWith(people: FixturePerson[] = [], write?: CrmConnector["writeCandidate"]) {
  const { connector, held } = createFixtureCrm({ people });
  const asked: { name: string; linkedin?: string; emails?: string[] }[] = [];
  const writeCandidate: NonNullable<CrmConnector["writeCandidate"]> = async input => {
    asked.push(input);
    if (write) return write(input);
    const id = String(700 + asked.length);
    held.people.push(person(id, { name: input.name, linkedin: input.fields.linkedin ?? null }));
    return { crmId: id, created: true };
  };
  return { name: "invented", connector: { ...connector, writeCandidate }, held, asked };
}
const person = (id: string, more: Partial<FixturePerson> = {}): FixturePerson => ({
  ...{ id, name: "Ada Quill", headline: null, email: null, location: null, skills: [], positions: [], history: [] },
  ...more
});
const lines = async () =>
  (await db.query("select id, first_name, last_name, linkedin_url, removed_at from crm_person order by id")).rows;
/** whom the page of a colleague links this person of the app to */
const linkedTo = async (ref: string, linkedin: string | null = null) =>
  (await checkPeople(db, [{ ref, name: null, linkedin, mails: [], employer: null }])).results[0].links.map(l => l.id);
const save = (crm: ReturnType<typeof crmWith>, who = ask()) => savePerson(db, crm, who, "u-invented");

test("a saved person is in the copy at once, as a copy writes them, and a colleague's open page learns of it", async () => {
  const crm = crmWith();
  const before = await readMarks(db, []);
  assert.equal((await readStatus(db)).counts.candidate, 0, "counted, and kept");
  assert.deepEqual(await save(crm), { kind: "written", crmId: "701", key: "candidate:701" });
  assert.deepEqual(crm.asked, [{ personId: "web-1", name: "Ada Quill", linkedin: LINKEDIN, fields: ask().fields }]);
  assert.deepEqual(await lines(), [
    { id: "candidate:701", firstName: "Ada", lastName: "Quill", linkedinUrl: LINKEDIN, removedAt: null }
  ]);
  assert.equal((await readStatus(db)).counts.candidate, 1);
  assert.notEqual((await readMarks(db, [])).version, before.version);
  assert.deepEqual(await linkedTo("web-9", "https://nl.linkedin.com/in/Inv-Ada-Quill/"), ["candidate:701"]);
});

test("the version moves with a save after a copy too, and the counts a page start keeps are counted again", async () => {
  await db.query(
    "insert into crm_sync_run (id, kind, state, started_at, heartbeat_at, ended_at) values (gen_random_uuid(), 'manual', 'done', now(), now(), now())"
  );
  const { version } = await readMarks(db, []);
  assert.equal((await readStatus(db)).counts.candidate, 0);
  await save(crmWith());
  const now = (await readMarks(db, [])).version;
  assert.notEqual(now, version);
  assert.equal((await readMarks(db, [])).version, now, "and stays until the next one");
  assert.equal((await readStatus(db)).counts.candidate, 1);
});

test("somebody with no address is known by who they are in the app: a second click makes no other", async () => {
  const crm = crmWith();
  const who = ask({ personId: "typed-1", linkedin: null, fields: { first: "Ada", last: "Quill" } });
  assert.deepEqual(await save(crm, who), { kind: "written", crmId: "701", key: "candidate:701" });
  assert.deepEqual(await linkedTo("typed-1"), ["candidate:701"]);
  assert.deepEqual(await linkedTo("typed-2"), [], "a namesake is somebody else");
  assert.deepEqual(await save(crm, who), { kind: "held", crmId: "701", key: "candidate:701" });
  assert.equal(crm.asked.length, 1);
});

test("a saved person is one with their record: no pair waits for a recruiter to merge", async () => {
  await save(crmWith());
  await linkedTo("web-1", LINKEDIN);
  const { rows } = await db.query("select key from app_state where key like '@server/crm-doubles.p.%'");
  assert.deepEqual(rows, []);
});

test("many at once, more than the pool has connections: one record, and everybody is answered", async () => {
  const crm = crmWith();
  const all = await Promise.all(Array.from({ length: 25 }, (_, i) => save(crm, ask({ personId: `web-${i}` }))));
  assert.equal(crm.asked.length, 1);
  assert.deepEqual(all.map(end => end.kind).sort(), [...Array(24).fill("held"), "written"].sort());
});

test("another server of the agency waits too: the lock is the database's", async () => {
  const crm = crmWith();
  let release = () => {};
  const held = new Promise<void>(r => (release = r));
  let taken = () => {};
  const holds = new Promise<void>(r => (taken = r));
  const there = db.transaction(async tx => {
    await tx.query("select pg_advisory_xact_lock($1)", [SAVE_LOCK]);
    taken();
    await held;
  });
  await holds;
  const saved = save(crm);
  await new Promise(r => setTimeout(r, 150));
  assert.equal(crm.asked.length, 0);
  release();
  await there;
  assert.equal((await saved).kind, "written");
});

test("the CRM had them already: nobody is written, and they are in the copy at once", async () => {
  const crm = crmWith([person("55", { linkedin: LINKEDIN })], async () => ({ crmId: "55", created: false }));
  assert.deepEqual(await save(crm), { kind: "held", crmId: "55", key: "candidate:55" });
  assert.deepEqual(
    (await lines()).map(l => l.id),
    ["candidate:55"]
  );
});

test("known in the copy by any of their e-mails, whether it is written or not", async () => {
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, emails, raw_list)
     values ('candidate:55', 'candidate', '55', 'Ada', '["ada.second@example.com"]', '{"connector":"invented","id":"55"}')`
  );
  const crm = crmWith([person("55", { email: "ada.second@example.com" })]);
  const who = ask({
    linkedin: null,
    emails: ["ada.quill@example.com", "Ada.Second@example.com"],
    fields: { first: "Ada", last: "Quill" }
  });
  assert.deepEqual(await save(crm, who), { kind: "held", crmId: "55", key: "candidate:55" });
  assert.deepEqual(crm.asked, []);
});

test("the CRM is asked by a few of their e-mails: the written one first, each once, and no text that is no address", async () => {
  const crm = crmWith();
  const more = Array.from({ length: 9 }, (_, i) => `ada.${i}@example.com`);
  const fields = { first: "Ada", email: "ada.quill@example.com" };
  await save(crm, ask({ linkedin: null, emails: ["not stated", "ADA.quill@example.com", ...more], fields }));
  assert.deepEqual(crm.asked[0].emails, ["ada.quill@example.com", ...more.slice(0, EMAILS_ASKED - 1)]);
  await save(crm, ask({ personId: "web-2", linkedin: null, fields: { first: "Bo" } }));
  assert.ok(!Object.hasOwn(crm.asked[1], "emails"), "nobody's list is left out, not empty");
});

test("the copy is not believed when the CRM no longer has the record: they are written again", async () => {
  const crm = crmWith();
  await save(crm);
  crm.held.people.length = 0;
  assert.deepEqual(await save(crm), { kind: "written", crmId: "702", key: "candidate:702" });
  assert.deepEqual(await linkedTo("web-1", LINKEDIN), ["candidate:702"], "the record that is gone links nobody");
});

test("the CRM took them and the app could not keep it: they are saved, and that is what is said", async () => {
  const crm = crmWith([], async () => ({ crmId: "9", created: true }));
  /* the CRM does not give the record back */
  assert.deepEqual(await save(crm), { kind: "written", crmId: "9", key: null });
  assert.deepEqual(await lines(), []);
});

test("a LinkedIn address the app read in somebody's CV tells who they are, and never goes to the CRM", async () => {
  const crm = crmWith([person("55", { email: "ada.quill@example.com" })]);
  const byMail = ask({ linkedin: null, fields: { first: "Ada", last: "Quill", email: "ada.quill@example.com" } });
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, emails, raw_list)
     values ('candidate:55', 'candidate', '55', 'Ada', '["ada.quill@example.com"]', '{"connector":"invented","id":"55"}')`
  );
  const kept = { person: "candidate:55", url: LINKEDIN, from: "0123456789abcdef", name: "cv.pdf", at: "2026-12-01" };
  assert.deepEqual(await savePersonLinkedin(db, kept), { ok: true, stored: true });
  assert.deepEqual(
    await save(crm),
    { kind: "held", crmId: "55", key: "candidate:55" },
    "known by the address of the CV"
  );
  assert.deepEqual(crm.asked, []);
  crm.held.people.length = 0;
  assert.equal((await save(crm, byMail)).kind, "written", "the CRM has the record no more");
  assert.equal(crm.asked.length, 1);
  assert.doesNotMatch(JSON.stringify(crm.asked), /linkedin/);
});

test("a second CRM of the installation: the line has the mark of that CRM", async () => {
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, raw_list) values ('candidate:701', 'candidate', '701', 'Bo', '{"connector":"former"}')`
  );
  assert.deepEqual(await save(crmWith()), { kind: "written", crmId: "701", key: "candidate:s2-701" });
  assert.deepEqual(
    (await lines()).map(l => [l.id, l.firstName]),
    [
      ["candidate:701", "Bo"],
      ["candidate:s2-701", "Ada"]
    ]
  );
});

test("what came of it when nobody is known to be saved: refused, the key, no answer, or not known", async () => {
  const failed = (e: unknown) =>
    save(
      crmWith([], async () => {
        throw e;
      })
    );
  const error = (code: ConstructorParameters<typeof ConnectorError>[0], more: Partial<ConnectorError> = {}) =>
    Object.assign(new ConnectorError(code, "invented words"), more);
  assert.deepEqual(await failed(error("invalid")), { kind: "refused", reason: "invented words" });
  assert.deepEqual(await failed(error("refused", { missing: ["people.write"] })), {
    kind: "key-refused",
    missing: ["people.write"]
  });
  assert.deepEqual(await failed(error("refused")), { kind: "key-refused", missing: [] });
  assert.deepEqual(await failed(error("rate-limited")), { kind: "not-written", why: "the CRM asked to wait" });
  assert.deepEqual(await failed(error("unavailable")), { kind: "maybe" }, "it was asked to write, and said nothing");
  assert.deepEqual(await failed(new Error("invented bug")), { kind: "maybe" });
  assert.deepEqual(
    await failed(error("unavailable", { notSent: true })),
    { kind: "not-written", why: "the CRM did not answer" },
    "it was only looked in"
  );
  assert.deepEqual(await lines(), []);
});

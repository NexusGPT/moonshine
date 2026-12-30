/* A person of the app saved to the CRM: once for the whole agency, and in the copy at once. The CRM is a stand-in whose own search never
   finds a record made a moment ago, as real ones do. A scratch database, invented people.
   Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/crm-copy/save-person.test.ts */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { ConnectorError } from "../../connectors/errors.ts";
import { type CrmConnector, EMAILS_ASKED } from "../../connectors/contracts/crm.ts";
import { createFixtureCrm, type FixturePerson } from "../../connectors/fixtures/crm/index.mjs";
import type { Database, Rows } from "../db/database.ts";
import { scratchDatabase } from "../schedule/tests/_scratch.ts";
import { checkPeople, decidePair } from "./doubles.ts";
import { savePersonLinkedin } from "./person-linkedin.ts";
import { readMarks } from "./read/marks.ts";
import { readPeople } from "./read/people.ts";
import { parsePeople } from "./read/requests.ts";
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
  assert.deepEqual(await save(crm, who), { kind: "held", crmId: "701", key: "candidate:701", name: "Ada Quill" });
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
  assert.deepEqual(await save(crm), { kind: "held", crmId: "55", key: "candidate:55", name: "Ada Quill" });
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
  assert.deepEqual(await save(crm, who), { kind: "held", crmId: "55", key: "candidate:55", name: "Ada Quill" });
  assert.deepEqual(crm.asked, []);
  assert.deepEqual(await waiting(), [], "and no recruiter is asked whether it is them");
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

test("the CRM made a record and does not give it back: the line is what was sent, so a second press makes no other", async () => {
  const crm = crmWith([], async () => ({ crmId: "9", created: true }));
  assert.deepEqual(await save(crm), { kind: "written", crmId: "9", key: "candidate:9" });
  assert.deepEqual(await lines(), [
    { id: "candidate:9", firstName: "Ada", lastName: "Quill", linkedinUrl: LINKEDIN, removedAt: null }
  ]);
});

test("the CRM had them and the app could not keep it: they are there, and that is what is said", async () => {
  const crm = crmWith([], async () => ({ crmId: "9", created: false }));
  assert.deepEqual(await save(crm), { kind: "held", crmId: "9", key: null, name: null });
  assert.deepEqual(await lines(), []);
});

const SHARED = "jobs@brivane.example";
/** Cleo, whose record holds a mailbox that others use too, in the CRM and in the copy */
async function cleo() {
  const crm = crmWith([person("55", { name: "Cleo Marsh", email: SHARED })], async ({ emails, fields }) => {
    const there = crm.held.people.find(p => p.email && emails?.includes(p.email));
    if (there) return { crmId: there.id, created: false };
    crm.held.people.push(person("56", { name: "Bo Wren", email: fields.email ?? null }));
    return { crmId: "56", created: true };
  });
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, last_name, emails, raw_list)
     values ('candidate:55', 'candidate', '55', 'Cleo', 'Marsh', $1::jsonb, '{"connector":"invented","id":"55"}')`,
    [JSON.stringify([SHARED])]
  );
  return crm;
}
const bo = (fields: object = {}) =>
  ask({
    ...{ personId: "bo", name: "Bo Wren", linkedin: "https://www.linkedin.com/in/inv-bo", emails: [SHARED] },
    fields: { first: "Bo", last: "Wren", ...fields }
  });
/** the pairs that wait for a recruiter's answer */
const waiting = async () => {
  const { rows }: Rows<{ copy: string; key: string }> = await db.query(
    "select value->>'copy' as copy, key from app_state where key like '@server/crm-doubles.p.%'"
  );
  return rows;
};

test("a mailbox that two people share: the answer names whom the CRM has, and a recruiter says who is who", async () => {
  const crm = await cleo();
  assert.deepEqual(await save(crm, bo()), { kind: "held", crmId: "55", key: null, name: "Cleo Marsh" });
  assert.deepEqual(await linkedTo("bo", "https://www.linkedin.com/in/inv-bo"), [], "nobody said that Bo is Cleo");
  const [{ copy, key }] = await waiting();
  await decidePair(db, `${copy}~${key.split(".")[2]}`, "two");
  const no = await save(crm, bo({ email: SHARED }));
  assert.ok(no.kind === "refused");
  assert.match(no.reason, /Cleo Marsh.*two people.*Leave the e-mail out/);
  assert.deepEqual(crm.asked.length, 0);
  assert.deepEqual(await save(crm, bo()), { kind: "written", crmId: "56", key: "candidate:56" });
  assert.deepEqual(await linkedTo("bo"), ["candidate:56"]);
});

test("a saved person's mailbox makes nobody else of it the same person", async () => {
  await save(crmWith(), bo({ email: SHARED }));
  const [{ links, doubtful }] = (
    await checkPeople(db, [{ ref: "cy", name: null, linkedin: null, mails: [SHARED], employer: null }])
  ).results;
  assert.deepEqual([links.length, doubtful.length], [0, 0]);
});

test("whom a copy of one group left out is still known as the record they were saved as", async () => {
  const crm = crmWith();
  const who = ask({ personId: "typed-1", linkedin: null, fields: { first: "Ada", last: "Quill" } });
  await save(crm, who);
  await db.query("update crm_person set removed_at = now()");
  assert.deepEqual(await save(crm, who), { kind: "held", crmId: "701", key: "candidate:701", name: "Ada Quill" });
  assert.equal(crm.asked.length, 1);
});

test("a CRM that never answers holds the next save up for a while only, and nobody says that nothing was written", async () => {
  const stuck = crmWith([], () => new Promise(() => {}));
  const [first, next] = await Promise.all([
    savePerson(db, stuck, ask(), null, 60),
    savePerson(db, crmWith(), ask({ personId: "web-2", linkedin: null }), null, 5000)
  ]);
  assert.deepEqual([first.kind, next.kind], ["maybe", "written"]);
});

test("somebody of an imported file is not made a pair with their own line", async () => {
  const line = "candidate:file-0a1b2c3d-1";
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, emails, raw_list)
     values ($1, 'candidate', 'file-0a1b2c3d-1', 'Vera', '["vera@example.com"]', '{"connector":"@file"}')`,
    [line]
  );
  const crm = crmWith();
  await save(crm, ask({ personId: line, name: "Vera Invented", linkedin: null, emails: ["vera@example.com"] }));
  assert.deepEqual(crm.asked[0].emails, ["vera@example.com"]);
  assert.deepEqual(await waiting(), []);
  const [{ links }] = (
    await checkPeople(db, [{ ref: line, name: null, linkedin: null, mails: ["vera@example.com"], employer: null }])
  ).results;
  assert.deepEqual(
    links.map(l => l.id),
    ["candidate:701"]
  );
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
    { kind: "held", crmId: "55", key: "candidate:55", name: "Ada Quill" },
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

/** Somebody of an imported file, as the import writes them. */
async function fromFile(email: string) {
  const id = "candidate:file-0a1b2c3d-2";
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, last_name, name_search, emails, raw_list)
     values ($1, 'candidate', 'file-0a1b2c3d-2', 'Ada', 'Quill', 'ada quill', $2::jsonb, '{"connector":"@file","import":"0a1b2c3d"}')`,
    [id, JSON.stringify([email])]
  );
  return id;
}
/** whom People lists, and how many it says there are, of them of a file */
const people = async () => {
  const { people: listed, total } = await readPeople(db, parsePeople({})),
    { counts } = await readStatus(db);
  assert.deepEqual([listed.length, counts?.candidate], [total, total], "the list and its counts agree");
  return [listed.map(l => l.id), counts?.file];
};

test("somebody of a file is one line once the CRM has them, and the file's comes back when the CRM drops them", async () => {
  const id = await fromFile("ada@example.com");
  assert.deepEqual(await people(), [[id], 1]);
  /* their e-mail is left out, so nothing but the save says who they are */
  await save(crmWith(), ask({ personId: id, linkedin: null, fields: { first: "Ada", last: "Quill" } }));
  assert.deepEqual(await people(), [["candidate:701"], 0]);
  assert.equal((await db.query("select 1 from crm_person where id = $1 and removed_at is null", [id])).rowCount, 1);
  await db.query("update crm_person set removed_at = now() where id = 'candidate:701'");
  assert.deepEqual(await people(), [[id], 1]);
  await db.query("update crm_person set removed_at = null where id = 'candidate:701'");
  for (const mark of ["no_email", "do_not_contact"]) {
    await db.query(`update crm_person set ${mark} = true where id = $1`, [id]);
    assert.equal((await people())[1], 1, `${mark}: the CRM's line would not show it`);
    await db.query(`update crm_person set ${mark} = false where id = $1`, [id]);
  }
});

test("somebody of a file whom a recruiter says is one with a person of the CRM is one line", async () => {
  await cleo();
  const id = await fromFile(SHARED),
    asked = { ref: id, name: "Ada Quill", linkedin: null, mails: [SHARED], employer: null };
  await checkPeople(db, [asked]);
  assert.equal((await people())[1], 1);
  const [{ copy, key }] = await waiting();
  await decidePair(db, `${copy}~${key.split(".")[2]}`, "same");
  assert.deepEqual(await people(), [["candidate:55"], 0]);
});

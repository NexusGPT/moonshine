/* The People page's search over the copy finds a person by the company they work for now, however their line was written:
   a list of the copy, a full record, a CRM connector, an imported file, and a line copied before the company was searched.
   Invented people and companies. Run: node --test server/app/crm-copy/read/tests/company-words.test.ts */
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { makeScratch, type Scratch } from "../../tests/scratch-db.ts";
import { ensureCrmCopy } from "../../schema.ts";
import { DETAIL, SPECS, updateDetail, upsertList } from "../../upsert.ts";
import { personRow, upsertSql } from "../../contract-copy.ts";
import { addPeople } from "../../../usecases/import/add.ts";
import { checkFile } from "../../../usecases/import/check.ts";
import { createDatabase } from "../../../db/index.ts";
import { TEST_HOST } from "../../../db/test-server.ts";
import { ensureState } from "../../schema.ts";
import { call, BASE } from "./_call.ts";

let s: Scratch;
before(async () => {
  s = await makeScratch();
  await ensureState(s.db);
  await ensureCrmCopy(s.db);
  process.env.CRM_MODE = "real";
});
after(async () => {
  delete process.env.CRM_MODE;
  await s.drop();
});
beforeEach(() => s.empty());

const job = (company: string, endDate = "") => ({ title: "Planner", company, startDate: "2022-01-01", endDate });
const refs = (...jobs: object[]) => ({ attributes: { references: jobs } });
const line = (n: number, ...jobs: object[]) => ({
  id: `candidate:${n}`,
  kind: "candidate",
  crm_id: String(n),
  first_name: "Ysolde",
  last_name: `Vantreck${n}`,
  raw_list: refs(...jobs),
  name_search: `ysolde vantreck${n}`,
  tools: [],
  languages: [],
  diplomas: [],
  expertise_areas: [],
  activity_areas: [],
  mobility_areas: [],
  emails: [],
  phones: [],
  do_not_contact: false
});
const found = async (q: string, db = s.db) =>
  Object(await call(db, "POST", `${BASE}/people`, { body: { q } }))
    .people.map((p: { id: string }) => p.id)
    .sort();
const listed = (...rows: ReturnType<typeof line>[]) => s.db.transaction(tx => upsertList(tx, SPECS.person, rows));

test("a person of a list of the copy is found by the company they work for now, not by one they left", async () => {
  await listed(line(1, job("Quillfen Électrique"), job("Oldmere", "2021-12-31")), line(2, job("Brambleworks")));
  assert.deepEqual(await found("quillfen"), ["candidate:1"]);
  assert.deepEqual(await found("electrique"), ["candidate:1"], "with no accent");
  assert.deepEqual(await found("oldmere"), []);
  assert.deepEqual(await found("ysolde brambleworks"), ["candidate:2"]);
});

test("the full record's jobs are the ones that count once it is read", async () => {
  await listed(line(3, job("Listedco")));
  await s.db.transaction(tx =>
    updateDetail(tx, DETAIL.person, [
      { id: "candidate:3", raw_technical: refs(job("Fullrecord Industries"), job("Listedco", "2023-05-01")) }
    ])
  );
  assert.deepEqual(await found("fullrecord"), ["candidate:3"]);
  assert.deepEqual(await found("listedco"), []);
  /* the next list writes the line again: the full record still counts */
  await listed(line(3, job("Listedco")));
  assert.deepEqual(await found("fullrecord"), ["candidate:3"]);
});

test("a person a CRM connector copies, and a person of an imported file", async () => {
  const row = personRow(
    {
      id: "7",
      name: "Orla Penhallow",
      headline: "Buyer",
      email: null,
      location: null,
      skills: [],
      positions: [{ title: "Buyer", company: "Contractco", from: "2020-01-01", to: null }],
      history: []
    },
    { connector: "invented" }
  );
  await s.db.query(upsertSql("people"), [
    JSON.stringify([
      { ...row, languages: [], diplomas: [], expertise_areas: [], activity_areas: [], mobility_areas: [], phones: [] }
    ])
  ]);
  assert.deepEqual(await found("contractco"), ["candidate:7"]);
  const text = "Name,Title,Company\nAnn Oru,Buyer,Filefirm\n";
  const { columns, add } = (await checkFile(s.db, { text })).answer;
  await addPeople(s.db, { text, columns: columns.map(c => c.to), expect: add, file: "p.csv", by: "u-invented" });
  assert.equal((await found("filefirm")).length, 1);
});

test("a line copied before the company was searched is found after the server's next start", async () => {
  await listed(line(4, job("Earlierfirm")));
  await s.db.query("update crm_person set search = to_tsvector('simple', 'ysolde vantreck4') where id = 'candidate:4'");
  assert.deepEqual(await found("earlierfirm"), []);
  const next = createDatabase({
    connectionString: `postgres://${TEST_HOST}/${s.name}`,
    applicationName: "company-words"
  });
  try {
    await ensureCrmCopy(next);
    assert.deepEqual(await found("earlierfirm", next), ["candidate:4"]);
    assert.deepEqual(await found("vantreck4", next), ["candidate:4"], "the words it had stay");
  } finally {
    await next.close();
  }
});

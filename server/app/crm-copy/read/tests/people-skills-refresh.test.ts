/* Skill rows follow the people who changed. Invented people only. A scratch database of the server DATABASE_URL names.
   Run: DATABASE_URL=... node --test server/app/crm-copy/read/tests/people-skills-refresh.test.ts */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import pg from "pg";
import { createDatabase } from "../../../db/index.ts";
import { testDatabaseUrl } from "../../../db/test-server.ts";
import { ensureCrmCopy } from "../../schema.ts";
import { rebuildPeopleReads, refreshPersonSkills } from "../people-reads.ts";

const SCRATCH = `ms_scratch_skills_${process.pid}`;
const skip = process.env.DATABASE_URL ? false : "DATABASE_URL is not set";
const admin = skip ? null : new pg.Client({ connectionString: testDatabaseUrl("postgres") });
const db = createDatabase({ connectionString: skip ? undefined : testDatabaseUrl(SCRATCH) });

before(async () => {
  if (!admin) return;
  await admin.connect();
  await admin.query(`create database ${SCRATCH}`);
  await ensureCrmCopy(db);
  await db.query(
    `insert into crm_person (id, kind, crm_id, first_name, last_name, skills, name_search)
     values ('candidate:1', 'candidate', '1', 'Invented', 'One', 'alpha, beta', 'invented one'),
            ('candidate:2', 'candidate', '2', 'Invented', 'Two', 'gamma', 'invented two')`
  );
  await rebuildPeopleReads(db);
});
after(async () => {
  if (!admin) return;
  await db.close();
  await admin.query(`drop database if exists ${SCRATCH}`);
  await admin.end();
});

const live = async () => {
  const { rows } = await db.query<{ n: number }>("select count(*)::int as n from crm_skill_live");
  return rows[0].n;
};

test("two skill refreshes at once both succeed", { skip }, async () => {
  await db.query("update crm_person set skills = 'alpha, delta' where id = 'candidate:1'");
  await db.query("update crm_person set skills = 'gamma, epsilon' where id = 'candidate:2'");
  await Promise.all([refreshPersonSkills(db, ["candidate:1"]), refreshPersonSkills(db, ["candidate:2"])]);
  const { rows } = await db.query<{ id: string; key: string }>(
    "select person_id as id, key from crm_person_skill order by person_id, key"
  );
  assert.deepEqual(
    rows.map(r => [r.id, r.key]),
    [
      ["candidate:1", "alpha"],
      ["candidate:1", "delta"],
      ["candidate:2", "epsilon"],
      ["candidate:2", "gamma"]
    ]
  );
});

test("the skill list is never empty while a full refill runs", { skip }, async () => {
  const before = await live();
  assert.ok(before > 0);
  let empty = false;
  const watch = (async () => {
    const end = Date.now() + 2000;
    while (Date.now() < end) {
      if ((await live()) === 0) empty = true;
      await new Promise(r => setTimeout(r, 5));
    }
  })();
  await rebuildPeopleReads(db);
  await watch;
  assert.equal(empty, false);
  assert.ok((await live()) > 0);
});

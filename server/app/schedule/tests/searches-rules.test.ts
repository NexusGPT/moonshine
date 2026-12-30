/* A scheduled search and the team's rules of contact: it offers nobody they keep out, tells the service the companies nobody is recruited
   from, and what it paid for is kept for the next need. A scratch database, a stand-in connector, invented data.
   Run: node --test server/app/schedule/tests/searches-rules.test.ts */
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { CriteriaInput, CriteriaPage } from "../../../connectors/contracts/people-search.ts";
import { RUN_PREFIX } from "../../routes/v3/people-run.ts";
import { runSearches } from "../searches.ts";
import { getDoc, putDoc, scratchDatabase } from "./_scratch.ts";

let s: Awaited<ReturnType<typeof scratchDatabase>>;
before(async () => {
  s = await scratchDatabase();
});
after(() => s?.drop());
const never = async () => assert.fail("nothing else is asked of the service");
const DAY = 864e5,
  NOW = Date.parse("2026-12-09T11:03Z");
const person = (id: string, company: string) => ({
  id,
  name: `Invented ${id}`,
  headline: null,
  location: null,
  url: `https://www.linkedin.com/in/invented-${id}`,
  positions: [{ title: "Planner", company, from: "2022", to: null, current: true }],
  education: [],
  skills: [],
  languages: []
});
const team = (clients: string[]) => putDoc(s.db, "x.team", { v: 1, d: { rules: { cliEdited: true, clients } } });
let made = 0;
beforeEach(async () => {
  made++; /* a search of its own for each test: its chain is known by its name */
  await team(["Talmerei"]);
  await putDoc(s.db, "x.needs", [{ uid: "n1", need: "Planner", client: "Brivane", state: "running" }]);
  await putDoc(s.db, "x.searches", [
    {
      ...{ name: `Planners ${made}`, need: 0, src: "People search", ask: { titles: ["Planner"] } },
      ...{ f: { rep: "day", n: 1, at: "12:00" }, at: new Date(NOW - DAY).toISOString() }
    }
  ]);
});
const runOn = (day: number, searchCriteria: (input: CriteriaInput) => Promise<CriteriaPage>) =>
  runSearches({
    db: s.db,
    peopleSearch: { label: "Invented", connect: { test: never }, search: never, getProfile: never, searchCriteria },
    now: new Date(NOW + day * DAY),
    periodMinutes: 5
  });

test("somebody the rules keep out is not offered, is not bought again, and everybody paid for is kept for the next need", async () => {
  const asked: CriteriaInput[] = [];
  const search = async (input: CriteriaInput) => {
    asked.push(input);
    return {
      people: [person("free", "Quenlis"), person("held", "Talmerei"), person("own", "Brivane")],
      total: 3,
      next: "c-1"
    };
  };
  assert.equal((await runOn(0, search)).ok, true);
  const [item] = (await getDoc(s.db, "x.searches"))?.value ?? [];
  assert.deepEqual(
    item.run.people.map((p: { id: string }) => p.id),
    ["free"]
  );
  assert.deepEqual(item.ids, ["free"]);
  assert.deepEqual(asked[0].criteria.fields?.comp?.exc, ["Brivane", "Talmerei"]);
  const run = (await getDoc(s.db, `${RUN_PREFIX}${item.run.id}`))?.value;
  assert.deepEqual(run.ruledOut, [{ why: "works at a company the agency does not recruit from", n: 2 }]);
  const { rows } = await s.db.query("select need_id from found_person_source where run_id = $1", [item.run.id]);
  assert.equal(rows.length, 3);
  await runOn(1, search);
  assert.deepEqual([...(asked[1].exclude ?? [])].sort(), ["free", "held", "own"]);
  assert.equal(asked[1].page, "c-1", "the same list: the search goes on where it stopped");
});

test("a company added to the list is told to the service: the search starts again, without whom it bought", async () => {
  const asked: CriteriaInput[] = [];
  const search = async (input: CriteriaInput) => {
    asked.push(input);
    return { people: [person(`p${asked.length}`, "Quenlis")], total: null, next: "c-1" };
  };
  await runOn(0, search);
  await team(["Talmerei", "Lumenhal"]);
  await runOn(1, search);
  assert.deepEqual(asked[1].criteria.fields?.comp?.exc, ["Brivane", "Talmerei", "Lumenhal"]);
  assert.equal(asked[1].page, 1);
  assert.deepEqual(asked[1].exclude, ["p1"]);
});

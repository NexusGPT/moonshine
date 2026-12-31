/* One id in "data" and in a found record (../sequences.ts peopleOf): the same person, when the data line is one the page
   joins with its record (the seeded sample's, or an older People Data Labs line kept whole) and nothing on the two says
   otherwise; else two people, and nothing is sent. Invented people.
   Run: node --test server/app/schedule/tests/same-id.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { peopleOf, runSequences, type SequenceMessaging } from "../sequences.ts";
import type { JobPerson } from "../stored-docs.ts";
import { memoryDb } from "./_memory-db.ts";

const HOURS = { start: "09:00", end: "18:00", time_zone: "Europe/Brussels" };
const WEDNESDAY = new Date("2026-12-09T11:03:00Z");
const RECORD = {
  name: "Ysolde Vantreck",
  firstName: "Ysolde",
  email: "ysolde@example.test",
  linkedin: "https://www.linkedin.com/in/inv-ysolde",
  stage: null
};
const SEEDED = { id: "sample-1", roster: "roster-1", src: "found", ...RECORD };
const OLDER = { id: "pdl-1", pdl: true, src: "found", ...RECORD };

const world = (lines: JobPerson[], found: { [doc: string]: string[] } = { "x.found.0": [String(lines[0].id)] }) =>
  memoryDb({
    "@members": { "user-1": { id: "member-1", name: "Ines Vandaal", accounts: [] } },
    "x.sequences": {
      v: 1,
      d: {
        list: [{ id: "s1", name: "P", owner: "user-1", state: "active", steps: [{ ch: "out", b: "Hello {first}." }] }],
        enrolled: { s1: [lines[0].id] },
        runs: {},
        tests: []
      }
    },
    data: { v: 1, d: { people: lines } },
    ...Object.fromEntries(
      Object.entries(found).map(([doc, ids]) => [
        doc,
        { v: 1, d: Object.fromEntries(ids.map(id => [id, { person: RECORD, at: "2026-12-01", by: "Ines" }])) }
      ])
    )
  });
async function send(db: ReturnType<typeof world>) {
  const sends: string[] = [];
  const messaging: SequenceMessaging = {
    live: async () => ({ live: false }),
    channels: async () => [{ id: "email", label: "email" }],
    send: async input => {
      sends.push(input.to);
      return { id: "m-1", state: "dry-run" };
    }
  };
  await runSequences({ db, messaging, now: WEDNESDAY, hours: HOURS });
  const id = String(db.doc("x.sequences").d.enrolled.s1[0]);
  return { sends, held: db.doc("x.sequences").d.runs.s1?.[id]?.held };
}
const HELD = { sends: [], held: "two people share this id" };

test("the seeded sample's ten people, each in data and in the found record, are ten people, none twice", async () => {
  const file = (name: string) =>
    JSON.parse(readFileSync(new URL(`../../../../sample/state/${name}`, import.meta.url), "utf8"));
  const people = await peopleOf(memoryDb({ data: file("data.json"), "x.found.0": file("x.found.0.json") }));
  assert.equal(people.size, 10);
  assert.deepEqual(
    [...people.values()].filter(p => p.twice),
    []
  );
});

test("a sample line or an older whole line with its found record is one person, and their step goes once", async () => {
  for (const line of [SEEDED, OLDER]) assert.deepEqual((await send(world([line]))).sends, [RECORD.email], line.id);
});

test("what a person did to the line holds: a sample line that says Replied gets nothing", async () => {
  const out = await send(world([{ ...SEEDED, stage: "Replied" }]));
  assert.deepEqual([out.sends, out.held], [[], "the person replied"]);
});

test("another name, profile or e-mail under the one id is another person: the step waits", async () => {
  const others = [
    { name: "Bartholomew Ashgrove" },
    { name: undefined },
    { linkedin: "https://www.linkedin.com/in/inv-someone-else" },
    { email: "someone.else@example.test" }
  ];
  for (const line of [SEEDED, OLDER])
    for (const other of others)
      assert.deepEqual(await send(world([{ ...line, ...other }])), HELD, `${line.id} ${JSON.stringify(other)}`);
});

test("a line the page does not join with a record still waits, and so does a third line or a second record", async () => {
  const plain = { id: "typed-1", ...RECORD };
  assert.deepEqual(await send(world([plain])), HELD);
  assert.deepEqual(await send(world([SEEDED, SEEDED])), HELD);
  assert.deepEqual(await send(world([SEEDED], { "x.found.0": ["sample-1"], "x.found.1": ["sample-1"] })), HELD);
});

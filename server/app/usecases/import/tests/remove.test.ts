/* Taking somebody of an imported file out again, and back (remove.ts), and what the first copy of a CRM does with those it lists too
   (crm-copy/file-doubles.ts). Invented data only.
   Makes a scratch database on the server DATABASE_URL names, and drops it at the end.
   Run: DATABASE_URL=... node --test server/app/usecases/import/tests/remove.test.ts */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { type CrmLists, createContractCopy } from "../../../crm-copy/contract-copy.ts";
import { wholeCopyOf } from "../../../crm-copy/engine.ts";
import { eraseGone } from "../../../crm-copy/erase.ts";
import { readPeople } from "../../../crm-copy/read/people.ts";
import { parsePeople } from "../../../crm-copy/read/requests.ts";
import { COPY_TABLES } from "../../../crm-copy/schema.ts";
import { putDoc, scratchDatabase } from "../../../schedule/tests/_scratch.ts";
import { addPeople } from "../add.ts";
import { checkFile } from "../check.ts";
import { removePeople } from "../remove.ts";
import { undoImport } from "../undo.ts";

let s: Awaited<ReturnType<typeof scratchDatabase>>;
const db = () => s.db;
before(async () => {
  s = await scratchDatabase();
});
after(() => s?.drop());
beforeEach(() => db().query(`truncate ${COPY_TABLES.join(", ")}, app_state, file_opt_out, thread, person, message`));

const DAY = 86_400_000;
/** Adds a file, and answers the keys of its people. */
async function add(text: string) {
  const { answer } = await checkFile(db(), { text });
  const columns = answer.columns.map(c => c.to);
  const said = await addPeople(db(), { text, columns, expect: answer.add, file: "people.csv", by: "u-me" });
  assert.ok("done" in said, "the file was added");
  const { id } = said.done;
  return Array.from({ length: answer.add }, (_, i) => `candidate:file-${id}-${i + 2}`);
}
const listed = async (removed: "without" | "only", now = new Date()) => {
  const { people } = await readPeople(db(), parsePeople({ removed, sort: "name", dir: "asc" }), now);
  return people.map(p => ("name" in p ? p.name : null));
};
/** One whole copy of a CRM that lists these. */
async function copied(people: { name: string; email: string | null }[], name = "alpha") {
  const list = (items: unknown[]) => async () => ({ items, next: null });
  const connector: CrmLists = {
    listPeople: list(
      people.map((p, i) => ({
        id: String(i + 1),
        headline: null,
        location: null,
        skills: [],
        positions: [],
        history: [],
        ...p
      }))
    ),
    listClients: list([]),
    listNeeds: list([])
  };
  const copy = createContractCopy({ db: db(), name, connector, onWhole: wholeCopyOf(name), log: () => {} });
  await copy.start({ kind: "manual" });
  await copy.idle();
}

test("one person of a file leaves the lists, comes back when asked, and is erased 30 days after they left", async () => {
  const [ann, bo] = await add("Name,Email\nAnn Oru,ann@example.com\nBo Lim,bo@example.com\n");
  assert.deepEqual(await removePeople(db(), { ids: [ann] }), { changed: 1 });
  assert.deepEqual([await listed("without"), await listed("only")], [["Bo Lim"], ["Ann Oru"]]);
  const { people } = await readPeople(db(), parsePeople({ removed: "only" }));
  assert.equal("daysLeft" in people[0] && people[0].daysLeft, 30);
  assert.deepEqual(await removePeople(db(), { ids: [ann, bo], back: true }), { changed: 1 });
  assert.deepEqual(await listed("without"), ["Ann Oru", "Bo Lim"]);

  await removePeople(db(), { ids: [ann, bo] });
  await putDoc(db(), "x.needs", { v: 1, d: [{ people: [`bo:${bo}`] }] });
  assert.deepEqual(await eraseGone(db(), new Date(Date.now() + 29 * DAY)), { people: 0, clients: 0 });
  assert.deepEqual(await eraseGone(db(), new Date(Date.now() + 31 * DAY)), { people: 1, clients: 0 });
  const { rows } = await db().query("select id from crm_person");
  assert.deepEqual(rows, [{ id: bo }], "someone in a need stays");
});

test("one who opted out keeps the mark and the address after the 30 days, and cannot be brought back empty", async () => {
  const [ann] = await add("Name,Email,No e-mail\nAnn Oru,ann@example.com,yes\n");
  await removePeople(db(), { ids: [ann] });
  await eraseGone(db(), new Date(Date.now() + 31 * DAY));
  const { rows } = await db().query("select id, first_name, emails, no_email from crm_person");
  assert.deepEqual(rows, [{ id: ann, firstName: null, emails: ["ann@example.com"], noEmail: true }]);
  await db().query("update crm_person set erased_at = now(), removed_at = now() - interval '31 days'");
  assert.deepEqual(await removePeople(db(), { ids: [ann], back: true }), { changed: 0 });
});

test("the undo of an import leaves whoever a colleague wrote a note about", async () => {
  const [ann] = await add("Name,Email\nAnn Oru,ann@example.com\nBo Lim,bo@example.com\n");
  await putDoc(db(), "ui.person", {
    v: 1,
    d: { notes: { [ann]: [{ t: "free in May", at: "2026-12-24", by: null }] } }
  });
  const id = ann.slice("candidate:file-".length, -2);
  assert.deepEqual(await undoImport(db(), { id, by: "u-me", admin: false }), { removed: 1, stay: 1, left: [] });
  assert.deepEqual(await listed("without"), ["Ann Oru"]);
});

test("nobody of a CRM is removed this way, whatever key is sent", async () => {
  await copied([{ name: "Cy Vo", email: null }]);
  assert.deepEqual(await removePeople(db(), { ids: ["candidate:1"] }), { changed: 0 });
  assert.deepEqual(await listed("without"), ["Cy Vo"]);
});

test("a file first, the CRM later: whoever both hold is there once, unless the agency already works with the line of the file", async () => {
  const [, , cy] = await add(
    "Name,Email,No e-mail\nAnn Oru,ann@example.com,\nBo Lim,info@example.com,\nCy Vo,cy@example.com,\nDi Pen,di@example.com,yes\n"
  );
  await putDoc(db(), "x.needs", { v: 1, d: [{ people: [`bo:${cy}`] }] });
  await copied([
    { name: "Oru Ann", email: "ANN@example.com " },
    { name: "Somebody Else", email: "info@example.com" },
    { name: "Cy Vo", email: "cy@example.com" },
    { name: "Di Pen", email: "di@example.com" }
  ]);
  const still = ["Bo Lim", "Cy Vo", "Cy Vo", "Di Pen", "Di Pen", "Oru Ann", "Somebody Else"];
  assert.deepEqual(await listed("without"), still, "a mark of the file stays in sight");
  assert.deepEqual(await listed("only"), ["Ann Oru"], "in the CRM too; one mailbox of two people is not one person");

  await putDoc(db(), "x.inbox", { v: 1, d: "lost" });
  await add("Name,Email\nEd Fox,ed@example.com\n");
  await copied([{ name: "Ed Fox", email: "ed@example.com" }]);
  assert.equal(
    (await listed("without")).filter(n => n === "Ed Fox").length,
    2,
    "who is in use is not known: nobody leaves"
  );
});

/* The people an agency already knows, for a need: found for another need or held in the copy of its CRM. On a real Postgres: a scratch
   database of this file, dropped at the end. No outside call: any fetch throws. Invented people only.
   Run: node --test server/app/routes/v3/known-people.test.ts */
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import type { KnownAnswer } from "../../../../src/screen-types-answers.ts";
import { checkPeople, decidePair } from "../../crm-copy/doubles.ts";
import { ensureFoundSchema } from "../../found/schema.ts";
import { saveFull, savePage } from "../../found/store.ts";
import { ApiError } from "../../router.ts";
import { putDoc, scratchDatabase } from "../../schedule/tests/_scratch.ts";
import { refuseFor } from "../../usecases/outreach/do-not-write.ts";
import { routes } from "./known-people.ts";

globalThis.fetch = async () => {
  throw new Error("a test asked an outside address");
};
let S: Awaited<ReturnType<typeof scratchDatabase>>, db: typeof S.db;
before(async () => {
  S = await scratchDatabase();
  db = S.db;
  await ensureFoundSchema(db);
  await db.query(
    "insert into member (id, identity, identity_kind, name, sample) values ('m-noor', 'u-noor', 'user', 'Noor Invented', false)"
  );
});
after(() => S?.drop());
beforeEach(async () => {
  await db.query("truncate found_person, found_person_source, crm_person cascade");
  await db.query("delete from app_state where key like '@server/crm-doubles.%' or key = 'x.refusals'");
  await putDoc(db, "x.team", { v: 1, d: { rules: { cliEdited: true, clients: ["Talmerei"] } } });
  await putDoc(db, "x.needs", [{ uid: "n1", need: "Buyer", client: "Brivane" }]);
});

type Found = { id: string; title: string; company?: string; place?: string; skills?: string[] };
const found = (p: Found, { need = "n0", by = "u-noor", at = "2026-12-12T09:00:00Z" } = {}) =>
  savePage(db, {
    ...{ runId: `run-${need}-${p.id}`, vendor: "fixture", userId: by, needId: need, at },
    people: [
      {
        id: p.id,
        name: `Invented ${p.id}`,
        title: p.title,
        company: p.company ?? "Quenlis",
        location: p.place ?? null,
        linkedin: `https://www.linkedin.com/in/invented-${p.id}`,
        skills: p.skills ?? [],
        experience: [{ title: p.title, company: p.company ?? "Quenlis", from: "2022", to: null, current: true }]
      }
    ]
  });
type InCrm = {
  id: string;
  title: string;
  /** else "Invented <id>" */
  name?: [first: string, last: string];
  /** the jobs of the list and of the full record, as a CRM keeps them; else one at `company` */
  jobs?: object[];
  full?: object[];
  company?: string;
  town?: string;
  linkedin?: string;
  mail?: string;
  refused?: boolean;
};
const inCrm = (p: InCrm) =>
  db.query(
    `insert into crm_person (id, kind, crm_id, first_name, last_name, title, town, emails, linkedin_url, do_not_contact, raw_list, search, raw_technical, name_search)
     values ('candidate:' || $1, 'candidate', $1, $8, $9, $2, $3, $4::jsonb, $5, $6, $7::jsonb,
       to_tsvector('simple', unaccent(concat_ws(' ', $2::text, $3::text))), $10::jsonb, lower(concat_ws(' ', $8::text, $9::text)))`,
    [
      p.id,
      p.title,
      p.town ?? null,
      JSON.stringify(p.mail ? [p.mail] : []),
      p.linkedin ?? null,
      p.refused === true,
      JSON.stringify({
        attributes: {
          references: p.jobs ?? [{ title: p.title, company: p.company ?? "Quenlis", startDate: null, endDate: "" }]
        }
      }),
      ...(p.name ?? ["Invented", p.id]),
      p.full ? JSON.stringify({ attributes: { references: p.full } }) : null
    ]
  );

async function known(groups: string[][], more: object = {}, body: object = {}): Promise<KnownAnswer> {
  const r = routes.find(x => x.method === "POST" && x.path === "/api/v3/known-people");
  assert.ok(r);
  const req = new IncomingMessage(new Socket());
  req.headers = { "x-vibe-auth-via": "session", "x-vibe-user-id": "u-1" };
  const answer = await r.handler({
    req,
    res: new ServerResponse(req),
    url: new URL("http://127.0.0.1/api/v3/known-people"),
    requestId: "known",
    twin: false,
    params: {},
    query: new URLSearchParams(),
    db,
    readJson: async () => ({
      needId: "n1",
      criteria: { fields: { key: { inc: groups.flat(), groups }, ...more } },
      ...body
    }),
    json: () => {},
    fail: (c, m, f = null) => {
      throw new ApiError(c, m, f);
    }
  });
  return JSON.parse(JSON.stringify(answer));
}
const who = (a: KnownAnswer) => a.people.map(p => (p.from === "crm" ? p.id : p.person.id));

test("people found for another need and people of the CRM come together, by the main work of the need", async () => {
  await found({ id: "buyer", title: "Buyer" });
  await found({ id: "chef", title: "Pastry chef" });
  await inCrm({ id: "7", title: "Acheteur confirmé", company: "Orvanne" });
  await inCrm({ id: "8", title: "Accountant" });
  const a = await known([["buyer", "acheteur"]]);
  assert.deepEqual(who(a).sort(), ["buyer", "candidate:7"]);
  assert.equal(a.total, 2);
  const one = a.people.find(p => p.from === "found");
  assert.deepEqual([one?.by, one?.on], ["Noor Invented", "2026-12-12T09:00:00.000Z"]);
  const two = a.people.find(p => p.from === "crm");
  assert.deepEqual(two?.positions, [{ title: "Acheteur confirmé", company: "Orvanne", from: null, to: null }]);
});

test("a word is found with or without its accents, in both", async () => {
  await found({ id: "with", title: "Ingénieur qualité" });
  await found({ id: "without", title: "Ingenieur qualite" });
  await inCrm({ id: "9", title: "Ingénieur qualité" });
  assert.deepEqual(who(await known([["ingénieur qualité"]])).sort(), ["candidate:9", "with", "without"]);
  assert.deepEqual(who(await known([["ingenieur qualite"]])).sort(), ["candidate:9", "without"]);
});

test("the other keywords and the place put people first, and leave nobody out", async () => {
  await found({ id: "plain", title: "Buyer" });
  await found({ id: "both", title: "Buyer", skills: ["Negotiation"], place: "Liège, Belgium" });
  await found({ id: "near", title: "Buyer", place: "Liege, Belgium" });
  const a = await known([["buyer"], ["negotiation", "onderhandelen"]], { loc: { inc: ["Liège"] } });
  assert.deepEqual(who(a), ["both", "near", "plain"]);
});

test("a record of the CRM holds few words, so it takes its turn with the profiles that hold many", async () => {
  for (const id of ["a", "b", "c"]) await found({ id, title: "Buyer", skills: ["Negotiation"] });
  await inCrm({ id: "1", title: "Buyer" });
  await inCrm({ id: "2", title: "Buyer" });
  const from = (await known([["buyer"], ["negotiation"]])).people.map(p => p.from);
  assert.deepEqual(from, ["found", "crm", "found", "crm", "found"]);
});

test("one person of both is there once, by their LinkedIn address or else their e-mail", async () => {
  await found({ id: "a", title: "Buyer" });
  await inCrm({ id: "1", title: "Buyer", linkedin: "https://be.linkedin.com/in/Invented-A/" });
  await found({ id: "b", title: "Buyer" });
  const at = "2026-12-12T10:00:00Z";
  await saveFull(db, {
    vendor: "fixture",
    personId: "b",
    at,
    parts: { email: { at, email: "Invented.B@example.com" } }
  });
  await inCrm({ id: "2", title: "Buyer", mail: "invented.b@example.com" });
  await inCrm({ id: "3", title: "Buyer" });
  const a = await known([["buyer"]]);
  assert.deepEqual(who(a).sort(), ["a", "b", "candidate:3"]);
  assert.deepEqual(
    a.people.flatMap(p => (p.from === "found" ? [[p.person.id, p.crmId]] : [])).sort(),
    [
      ["a", "candidate:1"],
      ["b", "candidate:2"]
    ],
    "the page may hold them as the person of the CRM"
  );
  assert.equal(a.total, 3);
});

test("with no address in common, the same name at the same employer is one person", async () => {
  await found({ id: "7", title: "Buyer", company: "Orvanne SA" });
  await inCrm({ id: "7", title: "Buyer", company: "orvanne" });
  await found({ id: "8", title: "Buyer", company: "Orvanne" });
  await inCrm({ id: "8", title: "Buyer", company: "Quenlis" });
  const a = await known([["buyer"]]);
  assert.deepEqual(who(a).sort(), ["7", "8", "candidate:8"], "another employer is another person");
  assert.equal(a.people.flatMap(p => (p.from === "found" && p.person.id === "7" ? [p.crmId] : []))[0], "candidate:7");
});

test("a namesake at the same employer with another LinkedIn address is somebody else, and so is one a recruiter told apart", async () => {
  await found({ id: "7", title: "Buyer", company: "Orvanne" });
  const name: InCrm["name"] = ["Invented", "7"];
  await inCrm({ id: "70", title: "Buyer", company: "Orvanne", name, linkedin: "https://www.linkedin.com/in/other-7" });
  await inCrm({ id: "71", title: "Buyer", company: "Orvanne", name });
  assert.deepEqual(who(await known([["buyer"]])).sort(), ["7", "candidate:70"], "71 has no address: the same person");
  const one = { ref: "pdl-7", name: "Invented 7", linkedin: null, mails: [], employer: "Orvanne" };
  const [{ doubtful }] = (await checkPeople(db, [one])).results;
  for (const { pair } of doubtful) await decidePair(db, pair, "two");
  assert.deepEqual(who(await known([["buyer"]])).sort(), ["7", "candidate:70", "candidate:71"]);
});

test("the CRM has somebody twice: a mark on either record holds them", async () => {
  await found({ id: "7", title: "Buyer", company: "Orvanne" });
  const same = { title: "Buyer", company: "Orvanne", name: ["Invented", "7"] satisfies InCrm["name"] };
  await inCrm({ id: "1", ...same });
  await inCrm({ id: "2", ...same, refused: true });
  const a = await known([["buyer"]]);
  assert.deepEqual([who(a), a.ruledOut.map(x => x.why)], [[], ["marked do not contact"]]);
});

test("the jobs of the CRM are read as its page reads them: the full record first, a year as an end, the newest first", async () => {
  await inCrm({
    ...{ id: "1", title: "Buyer" },
    jobs: [
      { title: "Buyer", company: "Brivane", startYear: "2019", endYear: "2021" },
      { title: "Lead buyer", company: "Quenlis", startYear: "2022", endYear: "" }
    ]
  });
  await inCrm({
    ...{ id: "2", title: "Buyer" },
    jobs: [{ title: "Buyer", company: "Quenlis", startYear: "2020", endYear: "" }],
    full: [{ title: "Buyer", company: "Brivane", startYear: "2024", endYear: "" }]
  });
  const a = await known([["buyer"]]);
  assert.deepEqual(who(a), ["candidate:1"], "left the client in 2021");
  assert.equal(a.people[0].from === "crm" && a.people[0].positions[0].company, "Quenlis");
  assert.deepEqual(
    a.ruledOut.map(x => x.why),
    ["works at a company the agency does not recruit from"]
  );
});

test("who asked not to be written to again is held with no address too, as the person of the CRM or as the one found", async () => {
  const no = { name: null, at: "2026-12-12T09:00:00Z", words: "No, thank you", by: "Noor Invented" };
  await inCrm({ id: "1", title: "Buyer" });
  await inCrm({ id: "2", title: "Buyer", mail: "two@example.com" });
  await found({ id: "2", title: "Buyer" });
  const at = "2026-12-12T10:00:00Z";
  await saveFull(db, { vendor: "fixture", personId: "2", at, parts: { email: { at, email: "two@example.com" } } });
  for (const id of ["1", "2"]) await refuseFor(db, `app:candidate:${id}`, no);
  const a = await known([["buyer"]]);
  assert.deepEqual([who(a), a.ruledOut.map(x => x.why)], [[], Array(2).fill("asked not to be written to again")]);
});

test("whom this need's own search found is not offered again as the person of the CRM", async () => {
  await found({ id: "7", title: "Buyer", company: "Orvanne" }, { need: "n1" });
  await inCrm({ id: "7", title: "Buyer", company: "Orvanne" });
  assert.deepEqual(await known([["buyer"]]), { total: 0, people: [], ruledOut: [] });
});

test("whom the team may not contact is told apart, with the reason, and one the CRM marks is held in both", async () => {
  await found({ id: "free", title: "Buyer" });
  await found({ id: "listed", title: "Buyer", company: "Talmerei SA" });
  await found({ id: "marked", title: "Buyer" });
  await inCrm({ id: "5", title: "Buyer", linkedin: "https://www.linkedin.com/in/invented-marked", refused: true });
  await inCrm({ id: "6", title: "Buyer", company: "Brivane" });
  const a = await known([["buyer"]]);
  assert.deepEqual(who(a), ["free"]);
  assert.deepEqual(a.ruledOut.map(x => [x.who.from === "crm" ? x.who.id : x.who.person.id, x.why]).sort(), [
    ["candidate:6", "works at a company the agency does not recruit from"],
    ["listed", "works at a company the agency does not recruit from"],
    ["marked", "marked do not contact"]
  ]);
});

test("a short record that names a company and no job is held by the company", async () => {
  await savePage(db, {
    ...{ runId: "run-short", vendor: "fixture", userId: null, needId: "n0", at: "2026-12-12T09:00:00Z" },
    people: [{ id: "short", name: "Invented Short", title: "Buyer", company: "Talmerei" }]
  });
  const a = await known([["buyer"]]);
  assert.deepEqual([who(a), a.ruledOut.length], [[], 1]);
});

test("whom a search of this need found and the rules keep out is told, whatever their words", async () => {
  await found({ id: "held", title: "Procurement lead", company: "Brivane" }, { need: "n1" });
  await found({ id: "elsewhere", title: "Procurement lead", company: "Brivane" }, { need: "n2" });
  const a = await known([["buyer"]]);
  assert.deepEqual(who(a), []);
  assert.deepEqual(
    a.ruledOut.map(x => x.who.from === "found" && x.who.person.id),
    ["held"]
  );
});

test("whom only this need's own search found is not somebody known, and who found them first elsewhere is named", async () => {
  await found({ id: "own", title: "Buyer" }, { need: "n1", at: "2026-12-20T09:00:00Z" });
  await found({ id: "both", title: "Buyer" });
  await found({ id: "both", title: "Buyer" }, { need: "n1", by: "u-other", at: "2026-12-20T09:00:00Z" });
  const a = await known([["buyer"]]);
  assert.deepEqual(who(a), ["both"]);
  const [one] = a.people;
  assert.deepEqual(one.from === "found" && [one.by, one.on], ["Noor Invented", "2026-12-12T09:00:00.000Z"]);
});

test("a search that leaves the CRM out gets the people found before alone, and the CRM's marks hold them still", async () => {
  await found({ id: "buyer", title: "Buyer" });
  await found({ id: "marked", title: "Buyer" });
  await inCrm({ id: "1", title: "Buyer" });
  await inCrm({ id: "2", title: "Buyer", linkedin: "https://www.linkedin.com/in/invented-marked", refused: true });
  const a = await known([["buyer"]], {}, { crm: false });
  assert.deepEqual(who(a), ["buyer"]);
  assert.deepEqual(
    a.ruledOut.map(x => x.why),
    ["marked do not contact"]
  );
});

test("a search with no keyword knows nobody", async () => {
  await found({ id: "buyer", title: "Buyer" });
  assert.deepEqual(await known([]), { total: 0, people: [], ruledOut: [] });
});

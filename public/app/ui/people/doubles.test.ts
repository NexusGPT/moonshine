/* Somebody of an imported file who is made one with a person of the CRM, on the page as a whole. Invented data only.
   Run: node --test public/app/ui/people/doubles.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

const FILE = "candidate:file-0a1b2c3d-2",
  CRM = "candidate:55",
  name = "Ada Quill",
  copy = { id: CRM, kind: "candidate", name };
const { answers, sent } = await openPage({
  "x.needs": {
    v: "1.2",
    d: [
      {
        need: "Planner",
        client: "No client",
        state: "running",
        own: [],
        closes: "",
        added: [{ who: `bo:${FILE}`, s: 1 }]
      }
    ]
  }
});
const { APP: K } = await import("../../_kit/app.ts");
const { LINKS, recordKey } = await import("../crm-links.ts");
const { readRecord } = await import("../person/record.ts");
const { byRecord, forgetLinks, inNeed } = await import("./copy.ts");
const { DB, readPairs, settle } = await import("./doubles.ts");
const { Q, data, mode, ms, page } = await import("./members.ts");
/** what a test needs of the app */
const part = v => v;
/** the next drawing, over what the page holds now */
const drawn = async () => {
  await new Promise(r => setTimeout(r, 20));
  Q.M = null;
  forgetLinks();
};

test("they stay in their need, are the CRM's person, and the list is read again", async () => {
  const p = data(K).crm.toPerson(part({ ...copy, id: FILE }));
  K.P.push(p);
  await drawn();
  assert.deepEqual(inNeed(K), [p]);
  mode.copy = true;
  let lists = 0;
  Object.assign(page, { T: { ask: () => lists++ } });
  answers["/api/v3/copy/people"] = { available: true, total: 2, people: [{ id: FILE, name }, copy] };
  const { O01COPY } = await import("../copy.ts"),
    listed = async () => (await O01COPY.people({ limit: 50 }, "pp")).total;
  assert.equal(await listed(), 2);
  answers["/api/v3/copy/doubles"] = {
    available: true,
    total: 1,
    pairs: [{ ref: FILE, pair: "1~2", copy, why: ["name"] }]
  };
  await readPairs(K);
  assert.equal(DB.pairs.length, 1);
  Object.assign(answers, {
    "/api/v3/copy/doubles/decide": { available: true },
    "/api/v3/copy/doubles": { available: true, total: 0, pairs: [] },
    "/api/v3/copy/doubles/check": { available: true, results: [{ ref: FILE, links: [{ id: CRM }] }] },
    "/api/v3/copy/people": { available: true, total: 1, people: [copy] },
    "/api/v3/copy/person": { available: true, person: copy, history: [] }
  });
  await settle(K, true);
  assert.equal(JSON.parse(sent["/api/v3/copy/doubles/decide"]).decision, "same");
  await drawn();
  assert.ok(lists);
  assert.equal(await listed(), 1, "the copy is asked again, not what was kept of it");
  assert.deepEqual([recordKey(p), byRecord(K).get(CRM) === p], [CRM, true]);
  assert.deepEqual(inNeed(K), [p], "one person in a need, not two");

  await readRecord(K, p);
  assert.equal(K.P.length, 1, "reading their record adds nobody");
});

test("the app held the CRM's person too, and that one is in the need: the line shows them", async () => {
  const [p] = K.P,
    crms = data(K).crm.toPerson(part(copy)),
    [need] = data(K).needs;
  K.P.push(crms);
  LINKS.of = new Map([[FILE, { id: CRM }]]);
  await drawn();
  assert.equal(byRecord(K).get(CRM), p);
  need.added = part([{ who: `bo:${CRM}`, s: 1 }]);
  await drawn();
  assert.equal(ms(K, crms).length, 1);
  assert.equal(byRecord(K).get(CRM), crms);
});

test("Merge sends the pair on screen, also when an earlier pair of the server cannot be shown", async () => {
  mode.copy = true;
  Q.dup.i = 0;
  const shown = K.P[0].id;
  answers["/api/v3/copy/doubles"] = {
    available: true,
    total: 2,
    pairs: [
      { ref: "nobody-here", pair: "9~9", copy, why: ["name"] },
      { ref: shown, pair: "3~4", copy, why: ["name"] }
    ]
  };
  DB.key = "";
  await readPairs(K);
  Object.assign(answers, {
    "/api/v3/copy/doubles/decide": { available: true },
    "/api/v3/copy/doubles": { available: true, total: 0, pairs: [] }
  });
  Q.dup.done.clear();
  await settle(K, false);
  assert.equal(JSON.parse(sent["/api/v3/copy/doubles/decide"]).pair, "3~4");
});

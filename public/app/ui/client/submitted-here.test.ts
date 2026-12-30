/* The people the app submitted show on their client's page until the CRM holds the proposal. Invented data only.
   Run: node --test public/app/ui/client/submitted-here.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

await openPage({
  "x.needs": {
    v: "1.2",
    d: [
      { need: "Planner", client: "Orvanne", state: "running", own: [], closes: "", people: [], added: [] },
      { need: "Buyer", client: "Orvanne", state: "running", own: [], closes: "", people: [], added: [] }
    ]
  }
});
const { APP: K } = await import("../../_kit/app.ts"),
  { data } = await import("../people/members.ts"),
  { pdlPerson } = await import("../searches/person.ts"),
  { submittedHere } = await import("./answers.ts"),
  { linkNow } = await import("../crm-links.ts"),
  X = data(K),
  /** what the test needs of a visit */
  visit = JSON.parse(JSON.stringify({ rec: { proposals: { rows: [] } } }));

test("somebody submitted shows once, and leaves when the CRM holds the proposal of the same need", () => {
  ["Ada Quill", "Tamsin Okoro"].forEach((name, i) =>
    K.P.push(pdlPerson({ id: `inv-${i}`, name, title: "Planner", experience: [] }, i))
  );
  const [ada, tamsin] = K.P;
  X.needs[0].added = [
    { id: ada.id, s: 5 },
    { id: tamsin.id, s: 4 }
  ];
  const v = { ...visit, K, X, needs: X.needs },
    names = (rows = v.rec.proposals.rows) => submittedHere(v, rows).map(({ p, n }) => `${p.name}, ${n.need}`);
  assert.deepEqual(names(), ["Ada Quill, Planner"], "interviewed is not submitted");
  linkNow(ada, "candidate:77");
  const proposal = (title: string) => [{ person: { id: "candidate:77" }, need: { id: "opportunity:1", title } }];
  assert.deepEqual(names(proposal("Buyer")), ["Ada Quill, Planner"], "proposed for another need");
  assert.deepEqual(names(proposal("Planner")), []);
});

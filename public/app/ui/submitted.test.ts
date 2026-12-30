/* What a person marked Submitted does to their need: they are counted, and the need stays open. Invented data only.
   Run: node --test public/app/ui/submitted.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "./tests/open-page.ts";

const EVERY_MONDAY = { rep: "week", n: 1, days: [0], at: "07:00" },
  need = {
    need: "Planner",
    client: "Orvanne",
    state: "running",
    own: [],
    closes: "",
    added: [{ who: "id:inv-1", s: 4 }]
  },
  search = { name: "Planners", src: "LinkedIn", f: EVERY_MONDAY };
await openPage({
  "x.needs": { v: "1.2", d: [need, { ...need, need: "Buyer", state: "filled", filledAt: "2026-12-03T09:00:00.000Z" }] },
  "x.searches": {
    v: "1.2",
    d: [
      { ...search, need: 0, state: "Scheduled" },
      { ...search, need: 1, state: "Stopped", stop: true },
      { ...search, need: 1, state: "Stopped", stop: true, f: { ...EVERY_MONDAY, rep: "once" } }
    ]
  }
});
const { APP: K } = await import("../_kit/app.ts"),
  { data } = await import("./people/members.ts"),
  { pdlPerson } = await import("./searches/person.ts"),
  { O01NEEDPAGE: P } = await import("./screen-need.ts"),
  X = data(K),
  [open, filled] = X.needs;

test("one person submitted leaves the need open and its searches on their schedule", async () => {
  K.P.push(pdlPerson({ id: "inv-1", name: "Ada Quill", title: "Planner", experience: [] }, 0));
  X.open = open;
  await P.T.edit([0], "Submitted", false);
  assert.equal(P.STEPS[P.stepOf(K.P[0])], "Submitted");
  assert.equal(open.state, "running", "the client has said nothing yet");
  assert.deepEqual([X.searches[0].state, X.searches[0].stop], ["Scheduled", undefined]);
});

test("a need that an earlier version filled by itself is opened again with the searches it stopped", () => {
  X.open = filled;
  P.reopen(filled);
  assert.equal(filled.state, "running");
  assert.deepEqual([X.searches[1].state, X.searches[1].stop], ["Scheduled", undefined]);
  assert.deepEqual([X.searches[2].state, X.searches[2].stop], ["Stopped", true], "one that ran once is over");
});

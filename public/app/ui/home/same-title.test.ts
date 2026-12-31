/* Two needs may carry one title: Home tells them apart by their id. Invented data only.
   Run: node --test public/app/ui/home/same-title.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startWords } from "../words.ts";

emptyPage();
startWords();
const { membersOf, narrow } = await import("./facts.ts");
const { rowsOf } = await import("./query.ts");

const need = (key: string, client: string, mine: boolean, owner: string) => ({
  key,
  i: Number(key),
  title: "Data engineer",
  need: `Data engineer · ${client}`,
  client,
  team: "",
  mine,
  owners: [owner],
  paused: false,
  left: null,
  closes: "",
  colour: "",
  now: [1, 0, 0, 0, 0, 0],
  cum: [1, 0, 0, 0, 0, 0],
  n: { own: [{ n: owner, i: "", ind: [] }] }
});
const person = (nid: string) => ({
  nid,
  need: "Data engineer",
  client: "",
  stage: "Sourced",
  k: 0,
  reached: 0,
  v: 1,
  out: 0
});
/* a page's figures as the page would read them: only the parts these three questions look at */
const F = JSON.parse(
  JSON.stringify({
    needs: [need("1", "Harbour", true, "Ada"), need("2", "Lune", false, "Bo")],
    clients: ["Harbour", "Lune"],
    people: [person("1"), person("2")],
    picks: null,
    adds: [],
    weekNames: [],
    replies: [],
    waiting: [],
    tasks: [],
    requests: [],
    members: [],
    team: [
      { n: "Ada", lead: false, you: true },
      { n: "Bo", lead: false, you: false }
    ],
    sample: false
  })
);

test("my needs counts the people of mine alone", () => {
  assert.equal(narrow(F, "mine").people.length, 1);
});
test("one need pressed counts its own people", () => {
  assert.equal(rowsOf(F, { m: "now" }, { client: "", need: "2" }).length, 1);
});
test("each need counts for its own owners", () => {
  assert.deepEqual(membersOf(F, "1"), ["Ada"]);
  assert.deepEqual(membersOf(F, "2"), ["Bo"]);
});

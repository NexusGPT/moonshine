/* What a person of the People page shows of their record in the CRM. Invented ids only.
   Run: node --test public/app/ui/people/members.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { AppStore, start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

emptyPage();
history.replaceState(null, "", "/?nostore=1");
startWords();
startStore();
await import("./people.tsx");
const { Q, load, recordNo, replaced } = await import("./members.ts");

test("a record is shown under the CRM's own number, whichever CRM came first", () => {
  for (const [id, no] of [
    ["candidate:12", "12"],
    ["candidate:s2-12", "12"],
    ["candidate:s12-003Ab", "003Ab"],
    ["candidate:roster-1", "roster-1"],
    [null, ""]
  ])
    assert.equal(recordNo(id), no);
});

test("People opens on nobody a colleague opened, and on the person this tab had open", () => {
  const typed = v => v,
    K = typed({ P: [{ id: "p1" }, { id: "p2" }] });
  AppStore.get("ui.people", { person: "p2" }, 1);
  load(K);
  assert.equal(Q.open, null, "the team's document says nothing of who is open here");
  Object.assign(Q, { last: "loaded", open: 1 });
  replaced(K, () => K.P.reverse());
  assert.equal(Q.open, 0, "found again by id when the places change");
  Q.open = null;
  load(K);
  assert.equal(Q.open, 0, "a reload of this tab");
});

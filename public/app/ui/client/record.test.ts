/* What New need starts from on a client's page: the request keeps its whole key, or the server is asked for one it does not know.
   Invented data only. Run: node --test public/app/ui/client/record.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startWords } from "../words.ts";

emptyPage();
startWords();
const { pickOf, same } = await import("./record.ts");
/** what a test needs of the app */
const part = v => v;

test("a request of any CRM is handed over under its own key, and a need made of it is known again", () => {
  for (const id of ["opportunity:80", "opportunity:s2-80", "opportunity:006INVENTED01"]) {
    const request = part({ id, title: "Buyer", reference: null, place: null, team: null }),
      pick = pickOf(part({ X: { crm: [] }, name: "Orvane" }), request);
    assert.equal(pick.id, id);
    assert.equal(same(part({ boId: pick.id, need: "Another title" }), request), true);
    assert.equal(same(part({ boId: id.slice("opportunity:".length), need: "Another title" }), request), true);
  }
});

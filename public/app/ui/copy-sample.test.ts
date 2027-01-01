/* The invented copy of the CRM that demo mode answers from: a client's relationship names its place among the active clients, as
   the server's rule does (server/app/crm-copy/read/relationship.ts). Run: node --test public/app/ui/copy-sample.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { start } from "./copy-sample.ts";
import { shared } from "./shared.ts";

start();

test("each client with a request has a place among the clients with a request, and the count is theirs", () => {
  const answer = shared.O01COPYSAMPLE?.clients({ rest: true });
  const clients = answer && "clients" in answer && Array.isArray(answer.clients) ? answer.clients : [];
  const active = clients.filter(c => c.relationship.requests12 > 0);
  assert.ok(
    active.length > 1 && active.length < clients.length,
    "the sample holds clients with requests and one without"
  );
  for (const c of clients) {
    const r = c.relationship;
    assert.equal(r.of, active.length, `${c.name}: out of the active clients`);
    if (!r.requests12) {
      assert.equal(r.place, null, `${c.name}: no request, no place`);
      continue;
    }
    const more = active.filter(o => o.relationship.points > r.points).length;
    assert.equal(r.place, 1 + more, `${c.name}: 1 + the clients with more`);
  }
});

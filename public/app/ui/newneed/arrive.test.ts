/* What another screen hands to New need (arrive.ts). Run: node --test public/app/ui/newneed/arrive.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";

const plain = { addEventListener() {}, body: { dataset: {} } };
for (const [name, value] of Object.entries({
  window: plain,
  document: plain,
  location: { search: "?nostore=1" },
  fetch: async () => Response.json({})
}))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { start } = await import("../store.ts");
start();
const { shared } = await import("../shared.ts"),
  { S } = await import("./state.ts"),
  { enter } = await import("./arrive.ts"),
  { clientRows, listed, waiting } = await import("./listed.ts"),
  { crmClients, requests } = await import("./copy.ts");

test('"From a job description" opens an empty text to paste in: no client, no pool and no request is chosen', () => {
  shared.O01 = () => Object.assign(Object.create(null), { needs: [], crm: [] });
  shared.O01NNPICK = { from: "jd" };
  enter(Object.create(null));
  assert.equal(shared.O01NNPICK, null);
  const { tab, client, pool, reqObj, jd } = S;
  assert.deepEqual(
    { tab, client, pool, reqObj, jd },
    { tab: "paste", client: null, pool: false, reqObj: null, jd: "" }
  );
});

test('"Mine only" keeps the requests of the signed-in person, and none while nobody knows who that is', () => {
  const row = (id: string, manager: string) => ({
    ...{ id, t: id, c: "", d: "", place: null, team: "", noText: false },
    manager
  });
  const X = Object.assign(Object.create(null), { real: true, needs: [], teamMe: () => ({ id: "resource:1" }) });
  Object.assign(requests, { list: [row("a", "resource:1"), row("b", "resource:2")], total: 40, mine: false });
  assert.equal(waiting(X), 40);
  requests.mine = true;
  assert.deepEqual(
    listed(X).map(r => r.id),
    ["a"]
  );
  assert.equal(waiting(X), 1);
  X.teamMe = () => null;
  assert.equal(listed(X).length, 0);
});

test("a client a need was made for is offered again, also when the CRM does not hold it", () => {
  const need = (client: string) => ({ client, domain: "", tone: "", clientTeam: "" }),
    X = Object.assign(Object.create(null), {
      real: true,
      crm: [],
      needs: [need("Example Insurance"), need("Example Insurance"), need("Folio Bank"), need(""), need("No client")]
    }),
    row = { id: "1", name: "Folio Bank", sector: "", said: "Client in the CRM", isClient: true, picture: null },
    offered = (q: string) => {
      S.q = q;
      return clientRows(X).map(c => [c.name, c.said]);
    };
  crmClients.list = [row];
  assert.deepEqual(offered(""), [
    ["Example Insurance", "2 needs"],
    ["Folio Bank", "Client in the CRM"]
  ]);
  crmClients.list = [];
  assert.deepEqual(offered("example ins"), [["Example Insurance", "2 needs"]]);
  assert.deepEqual(offered("Invented Rail"), []);
  S.q = "";
});

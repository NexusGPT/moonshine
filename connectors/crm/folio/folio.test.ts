/* Tests of the Folio CRM connector (connectors/crm/folio/) on its recorded invented replies: no address, no key,
   no network. Run: node --test connectors/crm/folio/folio.test.ts */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { protectedPaths } from "../../../server/connectors/protected.ts";
import { person } from "../../../server/connectors/contracts/crm.ts";
import { createFolio } from "./index.ts";

const noCall = () => {
  throw new Error("the connector called out");
};
const portOf = (s: Server) => {
  const at = s.address();
  return at && typeof at === "object" ? at.port : 0;
};
const folio = () => createFolio({ fetch: noCall });

test("a person of a recorded reply comes back in the contract's shape", async () => {
  const p = await folio().getPerson({ id: "c-1001" });
  assert.equal(person.safeParse(p).success, true);
  assert.equal(p.name, "Maelis Drovanek");
  assert.deepEqual(p.positions[0], {
    title: "Freight planner",
    company: "Tindrabel Freight",
    from: "2021-03-01",
    to: null
  });
  assert.equal(p.history[0].kind, "call");
  assert.match(p.history[0].at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/);
});

test("an unknown id throws the typed not-found error", async () => {
  await assert.rejects(
    folio().getPerson({ id: "c-9999" }),
    e => e instanceof Error && "code" in e && e.name === "ConnectorError" && e.code === "not-found"
  );
});

test("no answer carries gender, birth date or age", async () => {
  const c = folio();
  const people = [...(await c.listPeople({})).items, ...(await c.listPeople({ after: "fc-Q2ln" })).items];
  assert.equal(people.length, 8);
  const answers = [
    people,
    ...(await Promise.all(people.map(p => c.getPerson({ id: p.id })))),
    await c.listNeeds({ state: "all" }),
    await c.listClients({})
  ];
  assert.deepEqual(
    answers.flatMap(a => protectedPaths(a)),
    []
  );
});

test("a live call refuses a redirect", async () => {
  const redirects: unknown[] = [];
  let calls = 0;
  const c = createFolio({
    base: "https://folio.example.test",
    key: "invented-folio-key-0000",
    fetch: async (_url, init) => {
      calls++;
      redirects.push(init?.redirect);
      return new Response(JSON.stringify({ data: [], paging: {} }), { status: 200 });
    }
  });
  await c.listPeople({});
  assert.equal(calls, 1);
  assert.equal(redirects[0], "error");
});

test("an address that sends on to another one is unavailable, in words that say so, and the key goes nowhere else", async () => {
  const seen: string[] = [],
    other = createServer((req, res) => {
      seen.push(req.headers.authorization ?? "no key");
      res.end("{}");
    }),
    first = createServer((_req, res) => res.writeHead(302, { location: `http://127.0.0.1:${portOf(other)}/` }).end());
  for (const s of [other, first]) await new Promise<void>(up => s.listen(0, "127.0.0.1", up));
  try {
    const c = createFolio({ base: `http://127.0.0.1:${portOf(first)}`, key: "invented-folio-key-0000" });
    await assert.rejects(c.listPeople({}), { code: "unavailable", message: /final address/ });
    assert.deepEqual(seen, []);
  } finally {
    for (const s of [other, first]) s.close();
  }
});

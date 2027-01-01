/* A team name over the server's length is cut, so later saves of the teams go through. Invented data only.
   Run: node --test public/app/ui/client/orgs.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { clientTeamsSchema } from "../../../../src/contracts/documents.ts";
import { openPage } from "../tests/open-page.ts";

await openPage({});
/** what a test needs of the page of a client */
const part = v => v,
  visit = () => part({ rec: { client: { id: "c-1" } } });
const { AppStore } = await import("../store.ts"),
  { addTeam } = await import("./orgs.ts");

test("a long team name keeps the document of teams one the server takes", () => {
  addTeam(visit(), { n: "A".repeat(120), up: "", people: [] });
  assert.equal(clientTeamsSchema.safeParse(AppStore.get("x.client-teams", [], 1)).success, true);
});

test("a team the server refuses is taken back out, so later saves of the teams go through", async () => {
  const { flush, refused } = AppStore;
  const d = AppStore.get<{ id: string }[]>("x.client-teams", [], 1),
    at = d.length;
  AppStore.flush = async () => ({ ok: true });
  AppStore.refused = () => `Not saved: ${at}.people: Too big.`;
  addTeam(visit(), { n: "Refused", up: "", people: [] });
  await new Promise(r => setImmediate(r));
  Object.assign(AppStore, { flush, refused });
  assert.equal(d.length, at);
});

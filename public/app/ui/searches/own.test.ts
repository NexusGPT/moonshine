/* "Best matches" of the CRM, asked again while its index is built. Run: node --test public/app/ui/searches/own.test.ts */
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { shared } from "../shared.ts";
import { runBest } from "./own.ts";

const part = v => v;

test("a search that waits for the index asks again for its own need, also when another need is open by then", async () => {
  Object.assign(globalThis, { location: { search: "" }, document: { body: { dataset: {} } } });
  mock.timers.enable({ apis: ["setTimeout"] });
  const sent: string[] = [],
    needs = [{ need: "Planner of the quay" }, { need: "Another role entirely" }],
    X = part({ real: true, needs, open: needs[0], searches: [{ need: 0 }], groups: [], save() {}, count: () => 1 });
  mock.method(globalThis, "fetch", async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body).title);
    const body = sent.length === 1 ? { available: true, building: true, retryAfterMs: 500 } : { people: [], total: 0 };
    return { ok: true, status: 200, json: async () => body };
  });
  shared.O01 = part(() => X);
  const K = part({ P: [], redraw() {} }),
    done = runBest(K, part({ at: 0, src: "CRM", k: "x0", people: [] }));
  for (let i = 0; i < 20; i++) await Promise.resolve();
  X.open = needs[1];
  mock.timers.tick(600);
  for (let i = 0; i < 40; i++) await Promise.resolve();
  mock.timers.reset();
  await done.catch(() => {});
  assert.deepEqual(sent, ["Planner of the quay", "Planner of the quay"]);
});

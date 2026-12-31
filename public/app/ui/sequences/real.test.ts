import assert from "node:assert/strict";
import { test } from "node:test";
import { askReal, awayFromReal } from "./real.ts";

test("a trial page and a page with nothing saved never reach the real queue", async () => {
  let asked = 0;
  const ask = async () => {
    asked += 1;
    return new Response("{}");
  };
  for (const store of [{ scope: "trial" }, { off: true }, { off: true, scope: "" }]) {
    assert.equal(awayFromReal(store), true);
    assert.equal(await askReal(store, ask), null, JSON.stringify(store));
  }
  assert.equal(asked, 0);
  assert.ok(await askReal({ off: false, scope: "" }, ask));
  assert.equal(asked, 1);
});

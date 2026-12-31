import assert from "node:assert/strict";
import { test } from "node:test";
import { newVersion } from "./new-version.ts";

const store = () => {
  const held = new Map<string, string>();
  return { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => void held.set(k, v) };
};

test("a screen whose code is gone fetches the new version once, then says so", async () => {
  const box = store(),
    ok = async () => true;
  let fetched = 0;
  const again = () => void fetched++;
  assert.equal(await newVersion(1_000_000, box, ok, again), "reloads");
  assert.equal(await newVersion(1_010_000, box, ok, again), "stays", "ten seconds later it does not turn in a circle");
  assert.equal(await newVersion(1_070_000, box, ok, again), "reloads", "a later version is fetched again");
  assert.equal(fetched, 2);
});

test("with no answer from the server the page stays as it is", async () => {
  let fetched = 0;
  assert.equal(
    await newVersion(
      1_000_000,
      store(),
      async () => false,
      () => void fetched++
    ),
    "stays"
  );
  assert.equal(fetched, 0);
});

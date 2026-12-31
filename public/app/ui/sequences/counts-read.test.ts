/* A read of the counts that fails is said, asked again, and never takes the counts read before. Invented data only.
   Run: node --test public/app/ui/sequences/counts-read.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import { countsStore } from "./counts-read.ts";

const tick = () => new Promise(ok => setImmediate(ok));
function world() {
  const later: (() => void)[] = [],
    waited: number[] = [];
  const server = { down: true, asked: 0 };
  const S = countsStore(
    async () => {
      server.asked += 1;
      if (server.down) throw new Error("500");
      return new Map();
    },
    (run, ms) => {
      later.push(run);
      waited.push(ms);
    }
  );
  return { S, server, later, waited };
}

test("a failed read is said and asked again by itself, later and later", async () => {
  const { S, server, later, waited } = world();
  S.want("0", "a", "");
  await tick();
  assert.equal(S.lost(), true);
  assert.equal(S.counts("0"), null);
  later.shift()?.();
  await tick();
  assert.equal(server.asked, 2);
  assert.deepEqual(waited, [5000, 10000]);
  server.down = false;
  later.shift()?.();
  await tick();
  assert.equal(S.lost(), false);
  assert.ok(S.counts("0"));
});

test("Try again asks at once; a later failure keeps the counts read before", async () => {
  const { S, server } = world();
  server.down = false;
  S.want("0", "a", "");
  await tick();
  server.down = true;
  S.want("0", "b", "");
  await tick();
  assert.equal(S.lost(), true);
  assert.ok(S.counts("0"));
  server.down = false;
  await S.again();
  assert.equal(S.lost(), false);
});

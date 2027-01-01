/* The root policies (docs/CONTRACT.md) as the root checks them: node scripts/check-policies.ts, one test per
   rule; and the key precedence rule (server/connectors/keys.ts). Invented values only. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { keyFor, last4 } from "../connectors/keys.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const rules = [...readFileSync(path.join(ROOT, "docs/CONTRACT.md"), "utf8").matchAll(/^## Rule: ([a-z-]+)$/gm)].map(
  m => m[1]
);

test("docs/CONTRACT.md names the twelve rules", () => {
  assert.deepEqual(rules, [
    "encoding",
    "shared-numbers",
    "word-crm",
    "sample-line",
    "dry-run",
    "error-words",
    "ids",
    "signatures",
    "brand",
    "screen-documents",
    "sequence-queue",
    "crm-company"
  ]);
});

const check = (...args: string[]) => {
  const r = spawnSync(process.execPath, ["scripts/check-policies.ts", ...args], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 120_000
  });
  return { status: r.status, said: (r.stdout + r.stderr).trim() };
};
/* one run answers for every rule: a run of its own each reads the whole repository each time */
const all = check();
for (const id of rules) {
  test(`check-policies prints PASS ${id}`, () => {
    assert.ok(all.said.split("\n").includes(`PASS ${id}`), all.said);
  });
}
test("check-policies finds no fault, the rules outside docs/CONTRACT.md too", () => {
  assert.equal(all.status, 0, all.said);
});
test("check-policies --rule runs that rule alone", () => {
  assert.deepEqual(check("--rule", rules[0]), { status: 0, said: `PASS ${rules[0]}` });
});

test("key precedence: a key typed on Connections wins over the environment's; the source is named", () => {
  assert.deepEqual(keyFor({ typed: "invented-typed-key", env: "invented-env-key" }), {
    key: "invented-typed-key",
    source: "connections"
  });
  assert.deepEqual(keyFor({ typed: " ", env: "invented-env-key" }), { key: "invented-env-key", source: "environment" });
  assert.deepEqual(keyFor({}), { key: null, source: null });
  assert.equal(last4("invented-key-7abc"), "7abc");
  assert.equal(last4("short"), null, "a short key shows nothing");
});

test("the job function signature: the fixture timer calls run(name) and answers { ok }", async () => {
  const timer = (await import("../connectors/fixtures/scheduled-jobs/index.mjs")).default;
  const ran: string[] = [];
  assert.deepEqual(
    await timer.start({
      jobs: [{ name: "invented-job", everyMinutes: 5 }],
      run: async n => {
        ran.push(n);
        return { ok: true };
      }
    }),
    { running: ["invented-job"] }
  );
  assert.deepEqual(await timer.tick("invented-job"), { ok: true });
  assert.deepEqual(ran, ["invented-job"]);
  assert.deepEqual(await timer.stop({}), { stopped: true });
});

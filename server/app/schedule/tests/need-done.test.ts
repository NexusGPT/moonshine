/* A person the need is done with gets nothing more, from a campaign or without one. In memory, a stand-in service, invented data.
   Run: node --test server/app/schedule/tests/need-done.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { service } from "./_campaign-service.ts";
import { BOUND, campaignWorld, personOf, tick, YSOLDE } from "./_campaign-world.ts";
import { runSequences } from "../sequences.ts";

const CASES: [Parameters<typeof campaignWorld>[2], string | undefined][] = [
  [{ person: { o01skip: { "0": { reason: "Not now", at: 1 } } } }, "skipped in the need"],
  [{ person: { o01skip: { "0": null } } }, undefined],
  [{ person: { o01st: { "0": 4 } } }, "already at the interview or further in the need"],
  [{ person: { o01st: { "0": 2, "1": 5 } } }, undefined],
  [{ need: { gone: ["id:roster-1"] } }, "taken out of the need"],
  // one linked to the CRM is taken out under the CRM's id
  [{ person: { bo: { id: "crm-7" } }, need: { gone: ["bo:crm-7"] } }, "taken out of the need"],
  [{ person: { bo: { id: "crm-7" } }, need: { gone: ["bo:crm-8"] } }, undefined]
];
const URL = String(YSOLDE.linkedin);

test("a person skipped, taken out of the need or met already is taken out of the campaign; one who only stands at Contacted stays", async () => {
  for (const [marks, why] of CASES) {
    const db = campaignWorld({}, { "@campaign": BOUND, "roster-1": { steps: {}, enrolment: "enr_0", to: URL } }, marks),
      S = service();
    S.hold("cmp_1", "active", [["enr_0", URL]]);
    await tick(db, S);
    const inIt = S.campaigns.get("cmp_1")?.people.filter(p => p.status === "active") ?? [];
    assert.equal(inIt.length, why ? 0 : 1, why);
    assert.equal(personOf(db).stopped, why);
  }
});

test("without a campaign the next step to them is held, and says why", async () => {
  for (const [marks, why] of CASES) {
    const db = campaignWorld({ steps: [{ ch: "msg", d: 0, b: "Hello {first}, an invented line." }] }, {}, marks),
      sends: string[] = [];
    await runSequences({
      db,
      now: new Date("2026-12-09T11:03:00Z") /* a Wednesday, 12:03 in Brussels */,
      messaging: {
        live: async () => ({ live: true }),
        channels: async () => [{ id: "linkedin", label: "LinkedIn" }],
        send: async ({ to }: { to: string }) => {
          sends.push(to);
          return { id: "m-1", state: "sent" as const };
        }
      }
    });
    assert.deepEqual(sends, why ? [] : [URL], why);
    assert.equal(personOf(db).held, why);
  }
});

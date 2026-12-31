import assert from "node:assert/strict";
import { test } from "node:test";
import { contactedIn, funnelOf, type Period, type Reads, rateIn, repliedIn } from "./funnel.ts";
import type { Run, Seq } from "./types.ts";

const NOW = Date.parse("2026-12-31T12:00:00Z"),
  ago = (days: number) => new Date(NOW - days * 864e5).toISOString(),
  sent = (days: number) => ({ ch: "msg", on: ago(days), dry: false });
const seq = (id: string, people: number): Seq => ({
  id,
  name: id,
  need: null,
  steps: [{ ch: "msg", d: 0, b: "Hello" }],
  own: [0],
  state: "active",
  people,
  sent: 0,
  replied: 0
});
/* one answered within a week, one within a month, one long ago, and one before any step of ours */
const runs: { [s: string]: { [p: string]: Run } } = {
  a: {
    1: { stopped: "replied", steps: { 0: sent(2) } },
    2: { stopped: "replied", steps: { 0: sent(20) } },
    3: { stopped: "replied" },
    4: { steps: { 0: sent(2) } }
  },
  b: { 5: { stopped: "replied", steps: { 0: sent(90) } } }
};
const reads: Reads<{ id: string }> = {
  people: s => Object.keys(runs[s.id] ?? {}).map(id => ({ id })),
  runOf: (s, p) => runs[s.id]?.[p.id],
  ran: () => true,
  replied: () => 0,
  interviewed: () => false
};
/* the server's counts see only those who answered after a step of ours */
const step = { i: 0, ch: "msg", sent: 3, practised: 0, accepted: 0, replied: 2, interested: 0, booked: null };
const counts = new Map([["a", [{ ...step, failed: 0, waiting: 0 }]]]);

test("the band's replies are the sum of the lines of the list, for every sequence and every period", () => {
  const all = [seq("a", 4), seq("b", 1)];
  for (const period of [7, 30, 0] satisfies Period[])
    for (const list of [...all.map(s => [s]), all]) {
      const band = funnelOf(reads, list, counts, period, NOW).stages.find(x => x.name === "replied")?.n,
        lines = list.reduce((sum, s) => sum + repliedIn(reads, s, period, NOW), 0);
      assert.equal(band, lines, `${list.map(s => s.id).join("+")} over ${period} days`);
      if (list.length > 1) continue;
      const of = funnelOf(reads, list, counts, period, NOW).stages.find(x => x.name === "contacted")?.n ?? 0;
      assert.equal(of, contactedIn(reads, list[0], period, NOW), `contacted, ${list[0].id} over ${period} days`);
      assert.equal(
        rateIn(reads, list[0], period, NOW),
        of ? Math.min(100, Math.round(((band ?? 0) / of) * 100)) : null,
        `share, ${list[0].id} over ${period} days`
      );
    }
  assert.deepEqual(
    ([7, 30, 0] satisfies Period[]).map(period => repliedIn(reads, all[0], period, NOW)),
    [2, 3, 3],
    "each person once, the one who answered before any step too"
  );
});

test("the reply rate is the share of the people contacted, not of all the people", () => {
  /* five people, four contacted, three answered: 75 %, not 60 % */
  const five = seq("c", 5),
    mine: { [p: string]: Run } = {
      1: { stopped: "replied", steps: { 0: sent(2) } },
      2: { stopped: "replied", steps: { 0: sent(2) } },
      3: { stopped: "replied", steps: { 0: sent(2) } },
      4: { steps: { 0: sent(2) } },
      5: {}
    };
  const of: Reads<{ id: string }> = {
    ...reads,
    people: () => Object.keys(mine).map(id => ({ id })),
    runOf: (_, p) => mine[p.id]
  };
  assert.equal(rateIn(of, five, 0, NOW), 75);
  assert.equal(rateIn({ ...of, people: () => [] }, five, 0, NOW), null, "nobody contacted: no rate");
});

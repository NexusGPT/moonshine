/* The view "Late" of the needs: the open ones past their closing day, by the rule the page of a need marks "past" with.
   Invented data only. Run: node --test public/app/ui/needs/table.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

const need = (title: string, closes: string, more: object = {}) => ({
  need: title,
  client: "Orvane",
  state: "running",
  own: [],
  closes,
  ...more
});
await openPage({
  "ui.people": {
    v: 1,
    d: {
      added: ["app-1", "app-2"].map(id => ({ id, name: `Invented ${id}`, short: id, initials: "IN", source: "manual" }))
    }
  },
  "x.needs": {
    v: "1.2",
    d: [
      need("Gone by", "2020-01-10"),
      need("Gone by, paused", "2020-02-10", { state: "paused" }),
      need("Still to come", "2099-01-10"),
      need("This month", new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)),
      need("No day", ""),
      need("Closed after its day", "2020-03-10", {
        state: "closed",
        closed: { outcome: "us" },
        added: [
          { id: "app-1", s: 0 },
          { id: "app-2", s: 0 }
        ]
      })
    ]
  }
});
const { APP } = await import("../../_kit/app.ts"),
  { O01NEEDLIST, O01NEEDPPL } = await import("../screen-need.ts"),
  { needTable, review, use } = await import("./model.ts");

test("Late lists the open needs past their closing day, after Close this month, with their number", () => {
  use(APP, O01NEEDLIST.data(APP));
  const T = needTable(),
    now = T.look(),
    views = T.views(now.C, now.all),
    at = views.findIndex(v => v.id === "late");
  assert.equal(views[at - 1]?.id, "soon");
  assert.deepEqual([views[at]?.name, views[at]?.n], ["Late", 2]);
  T.view("late");
  assert.deepEqual(
    T.look().shown.map(n => n.need),
    ["Gone by", "Gone by, paused"]
  );
});

test("Close this month keeps the late needs out: they stand in Late only", () => {
  const T = needTable(),
    now = T.look();
  assert.equal(T.views(now.C, now.all).find(v => v.id === "soon")?.n, 1);
  T.view("soon");
  assert.deepEqual(
    T.look().shown.map(n => n.need),
    ["This month"]
  );
});

test("a closed need's card says what the need itself holds, not 0", () => {
  const X = O01NEEDLIST.data(APP),
    closed = X.needs.find(n => n.need === "Closed after its day");
  assert.ok(closed);
  assert.equal(review(closed), O01NEEDPPL.of(closed).review);
  assert.equal(review(closed), 2);
});

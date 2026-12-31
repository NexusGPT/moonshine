/* "Send a day later", its "Undo" and "Stop" on several messages of the queue. Invented data only.
   Run: node --test public/app/ui/sequences/queue-moves.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import type { QueueItem } from "../../../../src/contracts/sequence-queue.ts";
import { sendLater, stopFor } from "./queue-moves.ts";

const item = (person: string, day: string, moved: QueueItem["moved"] = null): QueueItem => ({
  seq: "s1",
  sequence: "The s1",
  person,
  name: `Person ${person}`,
  step: 1,
  ch: "out",
  day,
  subject: "",
  text: "Hello",
  why: null,
  checked: null,
  moved
});
function server(refuse = "") {
  const posted: { person?: string; day?: string | null }[] = [];
  return {
    posted,
    act: async (_: string, body: { person?: string; day?: string | null }) => {
      if (body.person === refuse) return "that day is past";
      posted.push(body);
      return "";
    }
  };
}

test("Undo puts a message moved before back on that day, and an unmoved one back on its own", async () => {
  const S = server(),
    out = await sendLater(
      [item("1", "2027-01-06", { day: "2027-01-06", by: "u", on: "2026-12-30T09:00:00Z" }), item("2", "2027-01-04")],
      S.act
    );
  S.posted.length = 0;
  await out.undo?.();
  assert.deepEqual(
    S.posted.map(x => [x.person, x.day]),
    [
      ["1", "2027-01-06"],
      ["2", null]
    ]
  );
});

test("a refusal half way says how many wait, and Undo covers those", async () => {
  const S = server("2"),
    out = await sendLater([item("1", "2027-01-04"), item("2", "2027-01-04"), item("3", "2027-01-04")], S.act);
  assert.equal(out.said, "1 of 3 wait a day. that day is past");
  S.posted.length = 0;
  await out.undo?.();
  assert.deepEqual(
    S.posted.map(x => x.person),
    ["1"]
  );
});

test("a refusal half way of Stop says how many are stopped", async () => {
  const out = await stopFor([item("1", "2027-01-04"), item("2", "2027-01-04")], server("2").act);
  assert.equal(out.said, "Stopped for 1 of 2 people. that day is past");
});

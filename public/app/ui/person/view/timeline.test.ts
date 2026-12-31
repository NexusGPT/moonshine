import assert from "node:assert/strict";
import { test } from "node:test";
import { filtersOf, shownBy, stamp, timeline } from "./timeline.ts";

const now = new Date(2026, 11, 31);
const base = { first: "Ann", need: "Bid role", said: [], lines: [], events: [], notes: [], sample: false, now };
const line = (over: object) => ({
  kind: "Email",
  ic: "send",
  from: "Bid role",
  by: "Sent by you",
  text: "Hello Ann",
  day: "3 December, 09:12",
  at: 4,
  ...over
});

test("a day in words is a time, and words without a day are none", () => {
  assert.equal(stamp("Accepted 2 December, 21:15", now), new Date(2026, 11, 2, 21, 15).getTime());
  assert.equal(stamp("Just now", now), 0);
});

test("a message told by two places stands once, the newest first", () => {
  const got = timeline({
    ...base,
    said: [
      { them: false, by: "Sent by you", text: "Hello Ann", when: "3 December, 09:12" },
      { them: true, by: "Ann", text: "Yes,  gladly", when: "4 December, 10:00" }
    ],
    lines: [line({}), line({ text: "yes, gladly", by: "From Ann", at: 5 })]
  });
  assert.deepEqual(
    got.map(x => [x.title, x.text]),
    [
      ["Reply from Ann", "Yes,  gladly"],
      ["Message from you", "Hello Ann"]
    ]
  );
});

test("the CRM's line is told once, and a note's own event never", () => {
  const got = timeline({
    ...base,
    lines: [
      line({ kind: "Meeting", ic: "history", from: "from the CRM", by: "", text: "Met them", day: "1 December" })
    ],
    events: [
      { icon: "database", what: "Meeting", sub: "from the CRM", day: "1 December" },
      { icon: "sticky-note", what: "Note added", sub: "By you", day: "1 December" }
    ],
    notes: [{ by: "you", text: "Kept", when: "2 December" }]
  });
  assert.deepEqual(
    got.map(x => x.title),
    ["Note from you", "Meeting"]
  );
});

test("the filters are those that hold something", () => {
  const got = timeline({ ...base, notes: [{ by: "you", text: "Kept", when: "2 December" }] });
  assert.deepEqual(
    filtersOf(got).map(f => f[0]),
    ["all", "note"]
  );
  assert.equal(shownBy(got, "note").length, 1);
});

test("a step a message brought goes with the message, and today's words are a time", () => {
  assert.equal(stamp("Today 05:56", now), new Date(2026, 11, 31, 5, 56).getTime());
  const got = timeline({
    ...base,
    said: [{ them: true, by: "Ann", text: "Yes", when: "3 December, 10:00" }],
    events: [
      { icon: "reply", what: "Replied in Bid role", sub: "", day: "Today 05:56", by: "reply", need: "Bid role" },
      { icon: "send", what: "Contacted in Other", sub: "", day: "Today 04:00", by: "sent", need: "Other" },
      { icon: "user", what: "Selected in Bid role", sub: "", day: "Yesterday 09:00" }
    ]
  });
  assert.deepEqual(
    got.map(x => x.title),
    ["Contacted in Other", "Selected in Bid role", "Reply from Ann"]
  );
});

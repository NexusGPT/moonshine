/* Document figures for Team and Inbox. Invented names only. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { interviewsThisWeekOf, openNeedsOf, type NeedDoc, type PersonDoc } from "./from-docs.ts";

const lead = "Lena Lead";
const other = "Ruben Recruiter";

test("a closed need is not counted", () => {
  const needs: NeedDoc[] = [
    { id: "need-closed", need: "Closed need", state: "closed", own: [{ n: lead }] },
    { id: "need-open", need: "Open need", state: "open", own: [{ n: lead }] }
  ];
  assert.equal(openNeedsOf(needs, lead, false), 1);
});

test("a lead owns every open need; a recruiter owns the needs that name them", () => {
  const needs: NeedDoc[] = [
    { id: "need-a", need: "Need A", state: "open", own: [{ n: lead }] },
    { id: "need-b", need: "Need B", state: "open", own: [{ n: other }] }
  ];
  assert.equal(openNeedsOf(needs, lead, true), 2);
  assert.equal(openNeedsOf(needs, other, false), 1);
});

test("Monday boundary: only the interview that falls this week in Europe/Brussels counts", () => {
  const needs: NeedDoc[] = [
    {
      id: "7",
      need: "Need week",
      state: "open",
      own: [{ n: lead }],
      added: [{ id: "p-mon" }, { id: "p-sun" }]
    }
  ];
  const people: PersonDoc[] = [
    { id: "p-mon", o01on: { "7": { "4": "2026-12-20T23:30:00Z" } } },
    { id: "p-sun", o01on: { "7": { "4": "2026-12-20T20:00:00Z" } } }
  ];
  const now = new Date("2026-12-23T12:00:00Z");
  assert.equal(interviewsThisWeekOf(needs, people, lead, true, "Europe/Brussels", now), 1);
});

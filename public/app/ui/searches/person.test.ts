/* The jobs and studies of a person found by a search, the most recent first. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pdlPerson, recent } from "./person.ts";

test("a job that goes on comes first, whether its end is empty or says now", () => {
  const jobs = [
    { id: "ended", from: 2026, to: 2026 },
    { id: "now", from: 2026, to: "now" },
    { id: "older", from: 2020, to: 2024 },
    { id: "open", from: 2019, to: null }
  ];
  assert.deepEqual(
    recent(jobs).map(j => j.id),
    ["now", "open", "ended", "older"]
  );
});

test("years a service does not know are no years, whether it says nothing or 0", () => {
  const years = (said: number | string | null | undefined) =>
    pdlPerson({ id: "1", name: "Neliah Brustor", years: said }, 0).years_total;
  assert.deepEqual([undefined, null, "", 0, 6.6].map(years), [null, null, null, null, 7]);
});

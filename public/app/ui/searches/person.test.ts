/* The jobs and studies of a person found by a search, the most recent first. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { signature } from "../verdicts.ts";
import { pdlPerson, recent, spanOf } from "./person.ts";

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
  assert.deepEqual([undefined, null, "", 0, 6.6].map(years), [null, null, null, null, 6.6]);
});

test("a search keeps months and declared levels in the profile that determines whether to read it again", () => {
  const found = (from: string, level: string | null) =>
    pdlPerson(
      {
        name: "Example",
        years: 0.3,
        languages: ["English", "French"],
        languagesLevel: [
          { name: "French", level: null },
          { name: "english", level }
        ],
        experience: [
          { title: "Analyst", from, to: "2025-02-01", current: false },
          { title: "Assistant", from: 2020, current: false }
        ]
      },
      0
    );
  const person = found("2024-11-01", "ELEMENTARY");
  assert.equal(person.years_total, 0.3);
  assert.deepEqual(person.languages, [{ name: "English", level: "ELEMENTARY" }, { name: "French" }]);
  assert.deepEqual(
    person.positions.filter(p => p.title).map(p => [p.from, p.to]),
    [
      ["2024-11", "2025-02"],
      [2020, "unknown"]
    ]
  );
  const job = person.positions.find(p => p.title === "Analyst");
  assert.equal(spanOf(job?.from, job?.to), "2024 to 2025");
  const sig = signature(person, []);
  assert.notEqual(sig, signature(found("2024-11-01", "FULL_PROFESSIONAL"), []));
  assert.notEqual(sig, signature(found("2024-11-01", null), []));
  assert.notEqual(sig, signature(found("2024-12-01", "ELEMENTARY"), []));
});

test("a service can supply plain names, structured languages only, or an ongoing role", () => {
  assert.deepEqual(pdlPerson({ languages: ["French"] }, 0).languages, [{ name: "French" }]);
  const p = pdlPerson(
    { languagesLevel: [{ name: "Dutch", level: "B1" }], experience: [{ from: "2023-08", current: true }] },
    0
  );
  assert.deepEqual(p.languages, [{ name: "Dutch", level: "B1" }]);
  assert.equal(p.positions[0].from, "2023-08");
  assert.equal(p.positions[0].to, null);
});

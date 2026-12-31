/* What proves a criterion, found in what the app holds of a person: one test per rule. Invented data only.
   Run: node --test public/app/ui/person/view/proof.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { filtersOf, pointsOfText, proofFor, saysMore } from "./proof.ts";

const profile = {
  summary: "Project manager. Led the price negotiation with the main suppliers.",
  positions: [
    {
      title: "Contract manager",
      company: "Quay Works",
      from: 2019,
      to: "now",
      description: "Handled each claim file. Built the report templates."
    },
    {
      title: "Contract engineer",
      company: "Dock Lines",
      from: 2015,
      to: 2019,
      description: "Priced each contract variation."
    },
    { title: "Site engineer", company: "Rail Co", from: 2012, to: 2015, description: "Site works on a rail grid." },
    { title: "Trainee", company: "Contract House", from: 2011, to: 2012, description: "Contract filing." }
  ],
  education: [
    { degree: "Bachelor's degree", field: "Economics", school: "Invented college", from: 2007, to: 2010 },
    { degree: "Master's degree", field: "Contract law", school: "Invented university", from: 2010, to: 2011 }
  ],
  certifications: [{ name: "Negotiation Essentials", by: "Invented institute" }],
  languages: [
    { nameText: "French", level: "FULL_PROFESSIONAL" },
    { nameText: "English", level: "NATIVE_OR_BILINGUAL" }
  ]
};
const c = (name: string) => ({ name, def: "" });

test("a language criterion shows each language asked with its level, and names what is missing", () => {
  const p = proofFor(c("French and Dutch"), "", profile, 2026);
  assert.equal(p.short, "Dutch missing");
  assert.deepEqual(
    p.items.map(x => [x.title, x.level]),
    [
      ["French", 3],
      ["Dutch", 0]
    ]
  );
});
test("a degree criterion shows the diplomas, the highest first", () => {
  const p = proofFor(c("Master or equivalent"), "", profile, 2026);
  assert.equal(p.short, "Master");
  assert.equal(p.items[0].title, "Master's degree, Contract law");
});
test("a years criterion adds the years of the jobs that show it, and says how many more there are", () => {
  const p = proofFor(c("5 years contract or claim"), "", profile, 2026);
  assert.equal(p.short, "12 years");
  assert.deepEqual([p.items.length, p.more], [3, 0]);
  assert.ok(p.items[0].words.some(w => /claim/i.test(w)));
});
test("a sentence the reading quotes is shown from the job it stands in", () => {
  const p = proofFor(c("Reporting"), "Built the report templates", profile, 2026);
  assert.equal(p.items[0].title, "Contract manager");
  assert.equal(p.items[0].quote, "Built the report templates.");
});
test("a certificate and the About sentence prove what they name", () => {
  const p = proofFor(c("Negotiation"), "", profile, 2026);
  assert.equal(p.short, "Certificate");
  assert.deepEqual(
    p.items.map(x => x.kind),
    ["certificate", "about"]
  );
});
test("nothing is invented: what the profile does not show has no proof", () => {
  const p = proofFor(c("Welding"), "The profile says nothing on this point.", profile, 2026);
  assert.deepEqual([p.items, p.short], [[], ""]);
});
test("Career filters: only criteria that jobs show, named without their years, with the jobs counted", () => {
  const got = filtersOf(
    [
      { id: "a", ...c("Master or equivalent") },
      { id: "b", ...c("French and Dutch") },
      { id: "d", ...c("5 years contract or claim") },
      { id: "e", ...c("Welding") }
    ],
    profile.positions
  );
  assert.deepEqual(
    got.map(f => [f.id, f.name, f.jobs]),
    [["d", "Contract or claim", [0, 1, 3]]]
  );
});
test("a job's text is read as short points, one a sentence or a line", () => {
  assert.deepEqual(pointsOfText("Ran the site. Priced claims.\n• Led 4 people"), [
    "Ran the site.",
    "Priced claims.",
    "Led 4 people"
  ]);
  assert.deepEqual(pointsOfText(""), []);
});
test("the reason on top is shown only when it says something no criterion says", () => {
  const said = ["5 years contract or claim", "Contract and Claim Manager", "Wexbridge Energy"];
  assert.equal(
    saysMore(
      "15 years in roles with contract or claim work; now Contract and Claim Manager at Wexbridge Energy.",
      said
    ),
    false
  );
  assert.equal(saysMore("Ran the arbitration of a harbour dispute.", said), true);
});
test("every entry is kept, so that the further ones can open in place", () => {
  const p = proofFor(
    c("Master or equivalent"),
    "",
    { ...profile, education: [...profile.education, profile.education[0]] },
    2026
  );
  assert.deepEqual([p.items.length, p.more], [3, 1]);
});

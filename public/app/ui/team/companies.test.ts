/* The companies nobody is recruited from, on the Team page: the list, the agency's own name, and what is offered to pick. Invented data only.
   Run: node --test public/app/ui/team/companies.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

const need = (client: string) => ({ need: "Buyer", client, state: "running", own: [], closes: "", started: true });
const { answers } = await openPage({ "x.needs": { v: "1.2", d: [need("Tidemark"), need("No client")] } });
const { APP } = await import("../../_kit/app.ts"),
  { CREW } = await import("../screen-team.ts"),
  { AppStore } = await import("../store.ts"),
  { companiesFor } = await import("./companies.ts");

test("the companies nobody is recruited from: a need with no client adds none, and the agency's own name is one of them", async () => {
  assert.deepEqual(CREW.clientList(APP), ["Tidemark"]);
  CREW.startEdit(APP, "cli", { clients: ["Orvanne", "No client"], agency: " Folio Search " });
  CREW.saveRule();
  const { rules } = AppStore.get(
    "x.team",
    (): { rules: { clients?: string[]; cliEdited?: boolean; agency?: string } } => ({ rules: {} })
  );
  assert.deepEqual([rules.clients, rules.cliEdited, rules.agency], [["Orvanne", "No client"], true, "Folio Search"]);
  assert.deepEqual(CREW.notFrom(APP), ["Orvanne", "Folio Search"]);
  CREW.startEdit(APP, "cli", { agency: "orvanne" });
  CREW.saveRule();
  assert.deepEqual(CREW.notFrom(APP), ["Orvanne"], "one company, typed twice");
  CREW.startEdit(APP, "cli", { agency: "" });
  CREW.saveRule();
  assert.deepEqual(CREW.notFrom(APP), ["Orvanne"]);
});

test("a company is picked from the CRM, or typed when the CRM does not hold it; one on the list is not offered again", async () => {
  const names = async (typed: string, listed: string[] = []) => (await companiesFor(typed, listed)).map(c => c.label);
  answers["/api/v3/copy/clients"] = {
    available: true,
    total: 3,
    clients: [{ name: "Orvanne" }, { name: "Orvanne Ghent" }, { name: "orvanne" }]
  };
  assert.deepEqual(await names("orvanne"), ["Orvanne", "Orvanne Ghent"]);
  assert.deepEqual(await names("orvanne g", ["Orvanne"]), ["Orvanne Ghent", 'Add "orvanne g"']);
  answers["/api/v3/copy/clients"] = { available: false, empty: true, reason: "The CRM is not connected" };
  const [typed] = await companiesFor(" Quenlis ", []);
  assert.deepEqual([typed.label, typed.auxiliaryData.name], ['Add "Quenlis"', "Quenlis"]);
  assert.deepEqual(await names("quenlis", ["Quenlis"]), []);
  assert.deepEqual(await names("No client"), [], "no company, but what a need with no client says");
});

/* What of a CRM's history warns the reader that somebody else was in touch. Invented people only.
   Run: node --test public/app/ui/inbox/crm-contacts.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { crmContacts } from "./crm-contacts.ts";

test("only an action of somebody else counts, the latest first", () => {
  const act = (name: string, at: string, more = {}) => ({ at, by: { name }, type: { label: "Call" }, ...more });
  const got = crmContacts(
    [
      act("Jodie Varn", "2026-12-01T10:00:00Z"),
      act("Ilse Marvent", "2026-12-20T10:00:00Z"),
      act("Rune Castel", "2026-12-12T10:00:00Z"),
      act("Jodie Varn", "2026-12-15T10:00:00Z", { kind: "proposal" }),
      { at: "2026-12-16T10:00:00Z", type: { label: "Note" } }
    ],
    "Ilse Marvent"
  );
  assert.deepEqual(
    got.map(c => c.name),
    ["Rune Castel", "Jodie Varn"]
  );
});

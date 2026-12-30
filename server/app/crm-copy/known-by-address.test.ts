/* Somebody a search finds is known as the person of the CRM with their LinkedIn address: a copy through the CRM contract, then the three
   places that compare by it (the doubles, the rules of contact, the opt-out of e-mail). A scratch database, invented people.
   Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/crm-copy/known-by-address.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixtureCrm } from "../../connectors/fixtures/crm/index.mjs";
import { contactRules } from "../routes/v3/similar.ts";
import { scratchDatabase } from "../schedule/tests/_scratch.ts";
import { markedDoNotContact, OPTED_OUT, whyNoEmail } from "../usecases/outreach/no-email.ts";
import { createContractCopy } from "./contract-copy.ts";
import { checkPeople } from "./doubles.ts";

test("somebody a search finds is the person of the CRM with their address, and what that one refused holds for them", async () => {
  const { db, drop } = await scratchDatabase();
  try {
    const person = (id: string, more: object) => ({
      ...{
        id,
        name: `Invented ${id}`,
        headline: null,
        email: null,
        location: null,
        skills: [],
        positions: [],
        history: []
      },
      linkedin: `https://www.linkedin.com/in/inv-${id}`,
      ...more
    });
    const { connector } = createFixtureCrm({
      people: [person("no-mail", { noEmail: true }), person("no-contact", { doNotContact: true }), person("open", {})]
    });
    const copy = createContractCopy({ db, name: "known", connector, log: () => {} });
    await copy.start({ kind: "manual" });
    await copy.idle();

    /* as a search writes the address of the same people */
    const urlOf = (id: string) => `https://nl.linkedin.com/in/Inv-${id}/?trk=invented`,
      ids = ["no-mail", "no-contact", "open", "nobody"];
    const known = await checkPeople(
      db,
      ids.map(ref => ({ ref, name: null, linkedin: urlOf(ref), mails: [], employer: null }))
    );
    assert.deepEqual(
      known.results.map(r => r.links.map(l => l.crmNumber)),
      [["no-mail"], ["no-contact"], ["open"], []]
    );
    const { refusal } = await contactRules(db, new Date("2026-12-29T10:00:00Z"));
    assert.deepEqual(
      await Promise.all(
        ids.map(id =>
          Promise.all([
            refusal({ url: urlOf(id), email: null }),
            whyNoEmail(db, { crmId: null, handle: `inv-${id}`, mails: [] })
          ])
        )
      ),
      [
        [null, OPTED_OUT],
        ["marked do not contact", null],
        [null, null],
        [null, null]
      ],
      "an opt-out of e-mail leaves the other channels open"
    );
  } finally {
    await drop();
  }
});

test("a CRM that has somebody twice under one LinkedIn address: a mark on one record holds for both, and a record that says nothing clears none", async () => {
  const { db, drop } = await scratchDatabase();
  try {
    const record = (id: string, linkedin: string, more: object = {}) => ({
      ...{ id, name: `Invented ${id}`, headline: null, email: `${id}@example.com`, location: null },
      ...{ skills: [], positions: [], history: [], linkedin },
      ...more
    });
    let people = [
      record("marked", "https://www.linkedin.com/in/inv-same", { doNotContact: true, noEmail: true }),
      record("twin", "https://be.linkedin.com/in/Inv-Same/"),
      record("other", "https://www.linkedin.com/in/inv-other")
    ];
    const copyNow = async () => {
      const { connector } = createFixtureCrm({ people }),
        copy = createContractCopy({ db, name: "twice", connector, log: () => {} });
      await copy.start({ kind: "manual" });
      await copy.idle();
    };
    /* asked as a message to somebody of the CRM asks: by their record and its e-mail, with no address known to the page */
    const held = async () => {
      const { rows } = await db.query("select id, raw_list ->> 'id' as crm from crm_person order by 2");
      return Object.fromEntries(
        await Promise.all(
          rows.map(async r => {
            const who = { crmId: String(r.id), handle: null, mails: [`${r.crm}@example.com`] };
            return [r.crm, [await markedDoNotContact(db, who), await whyNoEmail(db, who)]] as const;
          })
        )
      );
    };
    const both = { marked: [true, OPTED_OUT], other: [false, null], twin: [true, OPTED_OUT] };
    await copyNow();
    assert.deepEqual(await held(), both);
    people = people.map(
      ({
        doNotContact: _d,
        noEmail: _n,
        ...said
      }: ReturnType<typeof record> & { doNotContact?: boolean; noEmail?: boolean }) => said
    );
    await copyNow();
    assert.deepEqual(await held(), both, "the CRM no longer says it either way");
  } finally {
    await drop();
  }
});

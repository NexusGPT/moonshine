/* Saving a person to BoondManager (write.ts), on an invented account that finds loosely, as its reference promises no exact match: by a
   part of an e-mail, or anybody of the same last name. No key, no network.
   Run: node --test connectors/crm/boond/lib/tests/write.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { z } from "zod";
import type contract from "../../../../../server/connectors/contracts/crm.ts";
import { ConnectorError } from "../../../../../server/connectors/errors.ts";
import { boondWriter, WRITE_FIELDS } from "../write.ts";
import type { Asked } from "./stand-ins.ts";

type Saved = z.input<typeof contract.functions.writeCandidate.input>;
type Kept = { id: string; attributes: { [name: string]: unknown } };
const LINKEDIN = "https://www.linkedin.com/in/inv-ada-quill";
const kept = (id: string, attributes: Kept["attributes"]): Kept => ({
  id,
  attributes: { firstName: "Ada", lastName: "Quill", ...attributes }
});
const onLinkedin = (url: string) => ({ socialNetworks: [{ network: "linkedin", url }] });

function account({
  candidates = [],
  resources = [],
  instead = () => undefined
}: {
  candidates?: Kept[];
  resources?: Kept[];
  instead?: (a: Asked) => unknown;
} = {}) {
  const asked: Asked[] = [];
  const save = boondWriter({
    ask: async (action, input) => {
      asked.push({ action, input });
      const given = instead({ action, input });
      if (given instanceof Error) throw given;
      if (given !== undefined) return { data: given };
      if (action === "createCandidate") return { data: { id: "900", type: "candidate" } };
      const words = String(input.keywords).toLowerCase();
      return {
        data: (action === "searchCandidates" ? candidates : resources).filter(({ attributes: a }) =>
          input.keywordsType === "emails"
            ? [a.email1, a.email2, a.email3].some(m =>
                String(m ?? "")
                  .toLowerCase()
                  .includes(words)
              )
            : String(a.lastName).toLowerCase() === words.split("#")[0]
        )
      };
    }
  });
  const actions = () => asked.map(a => a.action);
  return { save: (who: Partial<Saved> = {}) => save({ ...ADA, ...who }), asked, actions };
}
const ADA: Saved = {
  personId: "found-1",
  name: "Ada Quill",
  linkedin: LINKEDIN,
  emails: ["ada@example.test"],
  fields: { first: "Ada", last: "Quill", email: "ada@example.test", town: "Ghent", linkedin: LINKEDIN }
};
const errorOf = (answer: Promise<unknown>) =>
  answer.then(
    () => assert.fail("it answered"),
    e => e
  );
const BY_NAME = { keywords: "Quill#Ada", keywordsType: "fullName", page: 1, maxResults: 500 };
const BY_MAIL = { keywords: "ada@example.test", keywordsType: "emails", page: 1, maxResults: 500 };

test("somebody BoondManager does not have is looked for by name and by e-mail, among candidates and consultants, then made once", async () => {
  const { save, asked } = account();
  assert.deepEqual(await save(), { crmId: "900", created: true });
  assert.deepEqual(asked, [
    { action: "searchCandidates", input: BY_NAME },
    { action: "searchResources", input: BY_NAME },
    { action: "searchCandidates", input: BY_MAIL },
    { action: "searchResources", input: BY_MAIL },
    {
      action: "createCandidate",
      input: {
        data: {
          type: "candidate",
          attributes: {
            firstName: "Ada",
            lastName: "Quill",
            email1: "ada@example.test",
            town: "Ghent",
            socialNetworks: [{ network: "linkedin", url: LINKEDIN }]
          }
        }
      }
    }
  ]);
  assert.deepEqual([...WRITE_FIELDS], ["first", "last", "email", "town", "linkedin"]);
});

test("a LinkedIn address is written without what follows the profile: BoondManager refuses a long one, and the person with it", async () => {
  const { save, asked } = account();
  const linkedin = `${LINKEDIN}/?miniProfileUrn=${"invented".repeat(40)}#about`;
  await save({ linkedin, fields: { first: "Ada", last: "Quill", linkedin } });
  assert.deepEqual(asked.at(-1)?.input, {
    data: {
      type: "candidate",
      attributes: { firstName: "Ada", lastName: "Quill", ...onLinkedin(`${LINKEDIN}/`) }
    }
  });
});

test("a field the recruiter left out is not written, and the person is still looked for by it", async () => {
  const { save, asked } = account();
  await save({ fields: { first: "Ada", last: "Quill" } });
  assert.deepEqual(asked.at(-1)?.input, {
    data: { type: "candidate", attributes: { firstName: "Ada", lastName: "Quill" } }
  });
  assert.equal(asked.filter(a => a.input.keywordsType === "emails").length, 2);
  const there = account({ candidates: [kept("801", onLinkedin(LINKEDIN))] });
  assert.deepEqual(await there.save({ fields: { first: "Ada", last: "Quill" } }), { crmId: "801", created: false });
});

test("the same LinkedIn profile, its address written another way, is the same person: nothing is written", async () => {
  for (const url of ["https://fr.linkedin.com/in/Inv-Ada-Quill/", "linkedin.com/in/inv%2Dada%2Dquill"]) {
    const { save, actions } = account({ candidates: [kept("801", onLinkedin(url))] });
    assert.deepEqual(await save(), { crmId: "801", created: false }, url);
    assert.deepEqual(actions(), ["searchCandidates"], "and no further call is spent");
  }
});

test("the address in the field and the one the app knows are both looked for, and so are both e-mails", async () => {
  const other = "https://www.linkedin.com/in/inv-ada-other";
  for (const linkedin of [other, "https://www.linkedin.com/sales/lead/invented"]) {
    const { save } = account({ candidates: [kept("801", onLinkedin(LINKEDIN))] });
    assert.deepEqual(await save({ linkedin }), { crmId: "801", created: false }, linkedin);
  }
  const known = account({ candidates: [kept("801", onLinkedin(other))] });
  assert.deepEqual(await known.save({ linkedin: other }), { crmId: "801", created: false });
  const mail = account({ candidates: [kept("802", { email1: "typed@example.test" })] });
  const fields = { first: "Ada", last: "Quill", email: "typed@example.test" };
  assert.deepEqual(await mail.save({ linkedin: undefined, fields }), { crmId: "802", created: false });
});

test("an e-mail in the second or third place, in other capitals, is the same person, whatever their name there", async () => {
  for (const place of ["email2", "email3"]) {
    const { save, actions } = account({
      candidates: [kept("802", { lastName: "Brustor", [place]: " ADA@Example.test " })]
    });
    assert.deepEqual(await save(), { crmId: "802", created: false }, place);
    assert.ok(!actions().includes("createCandidate"));
  }
});

test("a consultant of the agency is found, and answered in a form the copy can hold", async () => {
  const { save, actions } = account({ resources: [kept("7", { email1: "ada@example.test" })] });
  assert.deepEqual(await save(), { crmId: "resource-7", created: false });
  assert.deepEqual(actions(), ["searchCandidates", "searchResources"]);
});

test("somebody of the same name with another address and e-mail is another person", async () => {
  const { save } = account({
    candidates: [
      kept("803", { email1: "other@example.test", ...onLinkedin("https://www.linkedin.com/in/inv-ada-quill-2") }),
      kept("804", {}),
      kept("805", { lastName: "Brustor", email1: "not-ada@example.test" })
    ]
  });
  assert.deepEqual(await save(), { crmId: "900", created: true });
});

test("an e-mail that is blank is nobody's: it is not the e-mail of all who have none", async () => {
  const { save, asked } = account({ candidates: [kept("806", { email1: "" }), kept("807", {})] });
  assert.deepEqual(await save({ linkedin: undefined, emails: [" "], fields: { first: "Ada", last: "Quill" } }), {
    crmId: "900",
    created: true
  });
  assert.ok(asked.every(a => a.input.keywordsType !== "emails"));
});

test("without both names nothing is asked: BoondManager needs a first and a last name", async () => {
  const halves: Partial<Saved>[] = [
    { name: "Ada", fields: {} },
    { fields: { first: "Ada", last: "" } },
    { fields: { last: "Quill" } }
  ];
  for (const who of halves) {
    const { save, asked } = account();
    const e = await errorOf(save(who));
    assert.deepEqual([e.code, e.message], ["invalid", "BoondManager needs a first and a last name"]);
    assert.equal(asked.length, 0);
  }
});

test("without the two names among the fields, the whole name gives them", async () => {
  const { save, asked } = account();
  await save({ name: "Ada van der Quill", fields: {} });
  assert.deepEqual(asked.at(-1)?.input, {
    data: { type: "candidate", attributes: { firstName: "Ada", lastName: "van der Quill" } }
  });
  assert.equal(asked[0].input.keywords, "van der Quill#Ada");
});

test("a sign that parts the two names in a search is no part of a name", async () => {
  const { save, asked } = account();
  await save({ fields: { first: "Ada #1", last: "Qu#ill" } });
  assert.equal(asked[0].input.keywords, "Quill#Ada 1");
});

test("the monthly limit reached while looking: nothing was written, and the error says so", async () => {
  const month = () => Object.assign(new ConnectorError("rate-limited"), { retryAfter: 43200, mark: "quota" });
  for (const at of ["searchCandidates", "searchResources"]) {
    const { save, actions } = account({ instead: a => (a.action === at ? month() : undefined) });
    const e = await errorOf(save());
    assert.deepEqual([e.code, e.retryAfter, e.notSent], ["rate-limited", 43200, true], at);
    assert.ok(!actions().includes("createCandidate"));
  }
});

test("no clear answer to the write: nobody knows whether they were made, so the error does not say that nothing was written", async () => {
  for (const said of [new ConnectorError("unavailable"), {}, { id: "" }, null]) {
    const { save } = account({ instead: a => (a.action === "createCandidate" ? said : undefined) });
    const e = await errorOf(save());
    assert.deepEqual([e.code, e.notSent], ["unavailable", undefined], JSON.stringify(said));
  }
});

test("a refused write keeps the reason of BoondManager's way", async () => {
  const no = new ConnectorError("invalid", "BoondManager did not take the record");
  const { save } = account({ instead: a => (a.action === "createCandidate" ? no : undefined) });
  assert.equal(await errorOf(save()), no);
});

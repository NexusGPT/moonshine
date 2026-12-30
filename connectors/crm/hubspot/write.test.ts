/* Saving a person to HubSpot (write.ts), on an invented account that answers as HubSpot does: its search knows a new contact only later,
   and also answers addresses that begin the same; an e-mail is unique. No key, no network.
   Run: node --test connectors/crm/hubspot/write.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import contract from "../../../server/connectors/contracts/crm.ts";
import { ConnectorError } from "../../../server/connectors/errors.ts";
import { createHubspot, type Own } from "./index.ts";

const KEY = "invented-pat-na1-0000-hubspot-test-key"; /* invented, key-shaped */
const CONTACTS = "/crm/objects/2026-09/contacts";
type Contact = { id: string; properties: { [name: string]: string } };
type Asked = { method: string; path: string; query: URLSearchParams; body: { [name: string]: unknown } | null };
const refusal = (status: number, category: string): [number, object] => [
  status,
  { status: "error", message: "Invented words that may name a person.", correlationId: "invented-w", category }
];

/** An account with these contacts. `instead` answers a call in its place; what is made is not found by search. */
function account(
  known: Contact[] = [],
  { own, instead = () => null }: { own?: Own; instead?: (a: Asked) => [number, object] | "silent" | null } = {}
) {
  const all = [...known],
    asked: Asked[] = [];
  const answer = (a: Asked): [number, object] => {
    if (a.path === `${CONTACTS}/search`) {
      const words: string[] = JSON.parse(JSON.stringify(a.body?.filterGroups)).flatMap(g =>
        g.filters.map(f => {
          assert.deepEqual([f.propertyName, f.operator], ["hs_linkedin_url", "CONTAINS_TOKEN"]);
          return f.value.toLowerCase();
        })
      );
      const from = Number(a.body?.after ?? 0),
        size = Number(a.body?.limit),
        found = known.filter(c => words.some(w => c.properties.hs_linkedin_url?.toLowerCase().includes(`/in/${w}`)));
      return [
        200,
        {
          total: found.length,
          results: found.slice(from, from + size),
          ...(from + size < found.length ? { paging: { next: { after: String(from + size) } } } : {})
        }
      ];
    }
    if (a.path === CONTACTS && a.method === "POST") {
      const properties = Object(a.body?.properties);
      if (properties.email && all.some(c => c.properties.email === properties.email)) return refusal(409, "CONFLICT");
      const made = { id: String(900 + all.length), properties };
      all.push(made);
      return [201, made];
    }
    const id = decodeURIComponent(a.path.slice(CONTACTS.length + 1)),
      by = a.query.get("idProperty"),
      one = all.find(c => (by ? c.properties[by] === id.toLowerCase() : c.id === id));
    return one ? [200, one] : refusal(404, "OBJECT_NOT_FOUND");
  };
  const connector = createHubspot({
    key: KEY,
    own,
    fetch: async (url, init) => {
      const u = new URL(String(url)),
        a = {
          method: String(init.method),
          path: u.pathname,
          query: u.searchParams,
          body: init.body ? JSON.parse(String(init.body)) : null
        };
      asked.push(a);
      const said = instead(a) ?? answer(a);
      if (said === "silent") throw new TypeError("no answer");
      return { status: said[0], json: async () => said[1] };
    }
  });
  const made = () => all.slice(known.length).map(c => c.properties);
  return { connector, asked, made };
}
const LINKEDIN = "https://www.linkedin.com/in/inv-ada-quill";
const contact = (id: string, properties: Contact["properties"]): Contact => ({ id, properties });
const ada = (more: object = {}) => ({
  personId: "web-1",
  name: "Ada Quill",
  linkedin: LINKEDIN,
  fields: {
    first: "Ada",
    last: "Quill",
    title: "Planner",
    company: "Brivane",
    town: "Ghent",
    country: "Belgium",
    email: "ada.quill@example.com",
    linkedin: LINKEDIN
  },
  ...more
});
const isCreate = (a: Asked) => a.method === "POST" && a.path === CONTACTS;

test("somebody HubSpot does not have becomes one contact, with the fields the page sent and no other", async () => {
  const { connector, asked, made } = account();
  assert.deepEqual(await connector.writeCandidate(ada()), { crmId: "900", created: true });
  assert.deepEqual(made(), [
    {
      firstname: "Ada",
      lastname: "Quill",
      jobtitle: "Planner",
      company: "Brivane",
      city: "Ghent",
      country: "Belgium",
      email: "ada.quill@example.com",
      hs_linkedin_url: LINKEDIN
    }
  ]);
  assert.ok(isCreate(asked[asked.length - 1]), "looked for before anything is written");
  assert.equal((await connector.getPerson({ id: "900" })).name, "Ada Quill");
});

test("the fields the connector names are those it writes; a property an agency emptied in its settings is not one", async () => {
  const ALL = ["first", "last", "title", "company", "town", "country", "email", "linkedin"];
  assert.deepEqual([...account().connector.writeFields].sort(), [...ALL].sort());
  const { connector, made } = account([], { own: { person_linkedin: "", person_job_title: "role_title" } });
  assert.deepEqual([...connector.writeFields].sort(), ALL.filter(f => f !== "linkedin").sort());
  await connector.writeCandidate(ada());
  assert.equal(made()[0].role_title, "Planner");
  assert.ok(!Object.values(made()[0]).includes(LINKEDIN));
});

test("a field left out is not written; the name is taken apart only when no part of it was sent", async () => {
  const { connector, made } = account();
  await connector.writeCandidate(ada({ linkedin: undefined, fields: { first: "Ada" } }));
  await connector.writeCandidate({
    personId: "web-2",
    name: "Bo van Invented",
    fields: { skills: "Rail", title: "Fitter" }
  });
  assert.deepEqual(made(), [{ firstname: "Ada" }, { firstname: "Bo", lastname: "van Invented", jobtitle: "Fitter" }]);
});

test("known by the whole LinkedIn address, however it is written: nothing is written, also when the address is left out", async () => {
  const { connector, made } = account([
    contact("11", { hs_linkedin_url: "https://www.linkedin.com/in/inv-ada-quill-2" }),
    contact("12", { hs_linkedin_url: "http://BE.linkedin.com/in/Inv-Ada-Quill/?trk=invented" })
  ]);
  assert.deepEqual(await connector.writeCandidate(ada()), { crmId: "12", created: false });
  assert.deepEqual(await connector.writeCandidate(ada({ fields: { first: "Ada", last: "Quill" } })), {
    crmId: "12",
    created: false
  });
  assert.deepEqual(made(), []);
});

test("an address that only begins the same is somebody else, past the first page of them too", async () => {
  const alike = Array.from({ length: 130 }, (_, i) =>
    contact(String(100 + i), { hs_linkedin_url: `${LINKEDIN}-${i}` })
  );
  assert.equal((await account(alike).connector.writeCandidate(ada())).created, true);
  const { connector } = account([...alike, contact("12", { hs_linkedin_url: LINKEDIN })]);
  assert.deepEqual(await connector.writeCandidate(ada()), { crmId: "12", created: false });
});

test("an address with an accent is the same, percent-encoded or not, the accent a letter of its own or not", async () => {
  const { connector } = account([
    contact("12", { hs_linkedin_url: "https://www.linkedin.com/in/ren%C3%A9e-invented" })
  ]);
  for (const form of ["NFC", "NFD"]) {
    const linkedin = "https://www.linkedin.com/in/renée-invented".normalize(form);
    assert.deepEqual(await connector.writeCandidate(ada({ linkedin })), { crmId: "12", created: false }, form);
  }
});

test("known by the e-mail that is sent, also of a contact the search does not know yet", async () => {
  const { connector } = account();
  const first = await connector.writeCandidate(ada({ linkedin: undefined }));
  assert.deepEqual(await connector.writeCandidate(ada({ linkedin: undefined })), {
    crmId: first.crmId,
    created: false
  });
});

test("known by any e-mail given with them, one after the other, and one that is only given is not written", async () => {
  const emails = ["ada.quill@example.com", "ada.second@example.com", "ada.third@example.com"],
    left = { linkedin: undefined, emails, fields: { first: "Ada", last: "Quill" } };
  const known = account([contact("55", { email: "ada.second@example.com" })]);
  assert.deepEqual(await known.connector.writeCandidate(ada(left)), { crmId: "55", created: false });
  assert.deepEqual(
    known.asked.map(a => decodeURIComponent(a.path.split("/").pop() ?? "")),
    emails.slice(0, 2),
    "and no further once they are found"
  );
  const { connector, made } = account();
  await connector.writeCandidate(ada(left));
  assert.deepEqual(made(), [{ firstname: "Ada", lastname: "Quill" }]);
});

test("a contact made with that e-mail between the look and the write: HubSpot refuses a second one, and theirs is the answer", async () => {
  let looks = 0;
  const { connector } = account([contact("55", { email: "ada.quill@example.com" })], {
    instead: a => (a.query.get("idProperty") && looks++ === 0 ? refusal(404, "OBJECT_NOT_FOUND") : null)
  });
  assert.deepEqual(await connector.writeCandidate(ada()), { crmId: "55", created: false });
});

/** what the write threw */
const thrown = async (instead: (a: Asked) => [number, object] | "silent" | null) => {
  const { connector, made } = account([], { instead });
  const e = await connector.writeCandidate(ada()).then(
    () => null,
    e => e
  );
  assert.ok(e instanceof ConnectorError);
  assert.doesNotMatch(e.message, /name a person/, "HubSpot's own words may name somebody");
  return { code: e.code, missing: e.missing, notSent: e.notSent === true, made: made().length };
};

test("a key that may not write is told by the name of the permission; one that may not read contacts by that one", async () => {
  assert.deepEqual(await thrown(a => (isCreate(a) ? refusal(403, "MISSING_SCOPES") : null)), {
    code: "refused",
    missing: ["crm.objects.contacts.write"],
    notSent: false,
    made: 0
  });
  assert.deepEqual((await thrown(a => (isCreate(a) ? null : refusal(403, "MISSING_SCOPES")))).missing, [
    "crm.objects.contacts.read"
  ]);
});

test("no answer to the look: nothing was asked to be written. No answer to the write, or a broken one: not known", async () => {
  for (const said of ["silent", refusal(502, "INVENTED")] as const) {
    const look = await thrown(a => (isCreate(a) ? null : said));
    assert.deepEqual([look.code, look.notSent], ["unavailable", true]);
    const write = await thrown(a => (isCreate(a) ? said : null));
    assert.deepEqual([write.code, write.notSent], ["unavailable", false]);
  }
  const unnumbered = await thrown(a => (isCreate(a) ? [201, {}] : null));
  assert.deepEqual([unnumbered.code, unnumbered.notSent], ["unavailable", false]);
});

test("HubSpot does not take a value: that is said, and a wait it asks for is one", async () => {
  assert.equal((await thrown(a => (isCreate(a) ? refusal(400, "VALIDATION_ERROR") : null))).code, "invalid");
  assert.equal((await thrown(a => (isCreate(a) ? refusal(429, "RATE_LIMITS") : null))).code, "rate-limited");
});

test("with no key the recorded replies answer the contract's example", async () => {
  const connector = createHubspot({
    fetch: () => {
      throw new Error("the connector called out");
    }
  });
  const { example, output } = contract.functions.writeCandidate;
  const out = output.parse(await connector.writeCandidate(example));
  assert.equal((await connector.getPerson({ id: out.crmId })).name, example.name);
});

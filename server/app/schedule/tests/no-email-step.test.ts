/* The e-mail steps of a sequence for someone who opted out of e-mail in the CRM (usecases/outreach/no-email.ts): held with the reason,
   and never sent. A scratch database, a stand-in messaging connector, invented data.
   Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/schedule/tests/no-email-step.test.ts */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { runSequences } from "../sequences.ts";
import type { JobPerson, SequencesDoc } from "../stored-docs.ts";
import { getDoc, putDoc, scratchDatabase } from "./_scratch.ts";

const HOURS = { start: "09:00", end: "17:00", time_zone: "Europe/Brussels" };
const WEDNESDAY = new Date("2026-12-09T11:03:00Z");
const HELD = "opted out of e-mail in the CRM";

let s: Awaited<ReturnType<typeof scratchDatabase>>;
before(async () => {
  s = await scratchDatabase();
  await s.db.query(
    "insert into member (id, identity, identity_kind, name, unit, sample) values ('member-1', 'user-1', 'local', 'Ines Vandaal', null, false)"
  );
  await s.db.query(
    `insert into connection (id, member_id, provider, product, provider_account_id, state, sample)
     values ('c-mail', 'member-1', 'microsoft', 'Outlook', 'acc-mail', 'connected', false),
            ('c-li', 'member-1', 'linkedin', 'LinkedIn', 'acc-li', 'connected', false)`
  );
});
after(() => s?.drop());
beforeEach(() => s.db.query("truncate app_state, crm_person"));

const person = (name: string, more: JobPerson = {}): JobPerson => ({
  id: name,
  firstName: name,
  email: `${name}@example.com`,
  linkedin: `https://www.linkedin.com/in/${name}-invented`,
  ...more
});
const inCrm = (n: string, emails: string[], { noEmail = true, removed = false, url = "" } = {}) =>
  s.db.query(
    `insert into crm_person (id, kind, crm_id, first_name, emails, no_email, removed_at, linkedin_url, raw_list)
     values ('candidate:' || $1, 'candidate', $1, 'Ada', $2::jsonb, $3, case when $4 then now() end, nullif($5, ''), '{"connector":"invented"}')`,
    [n, JSON.stringify(emails), noEmail, removed, url]
  );
const enrol = async (people: JobPerson[], ch = "out") => {
  await putDoc(s.db, "data", { v: 1, d: { people } });
  const steps = [
    { ch, d: 0, b: "Hello {first}, a planner role.", ...(ch === "out" ? { subj: "A planner role" } : {}) }
  ];
  const list = [{ id: "s1", name: "Planners", need: null, owner: "user-1", state: "active", sent: 0, steps }];
  await putDoc(s.db, "x.sequences", {
    v: 1,
    d: { list, enrolled: { s1: people.map(p => p.id) }, runs: { s1: {} } }
  });
};
/** the messaging service, really sending; onSend: what happens while a message goes */
const service = (onSend = async () => {}) => {
  const sent: string[] = [];
  return {
    sent,
    live: async () => ({ live: true }),
    channels: async () => ["email", "network"].map(id => ({ id, label: id })),
    send: async (x: { channel: string; to: string }) => {
      sent.push(`${x.channel} ${x.to}`);
      await onSend();
      return { id: "m", state: "sent" as const };
    },
    repliedSince: async () => ({ replied: false }),
    connectedWith: async () => ({ connected: false, invited: false })
  };
};
const run = (messaging: ReturnType<typeof service>) =>
  runSequences({ db: s.db, messaging, now: WEDNESDAY, hours: HOURS });
const heldOf = async (name: string) => {
  const d: SequencesDoc = (await getDoc(s.db, "x.sequences"))?.value.d;
  return d.runs.s1[name]?.held;
};

test("an e-mail to someone who opted out is held and says why; the other person's goes", async () => {
  await inCrm("1", ["other@example.com", " ADA@Example.com"]);
  await inCrm("2", ["bea@example.com"], { noEmail: false });
  await enrol([person("ada"), person("bea"), person("cy")]);
  const m = service();
  await run(m);
  assert.deepEqual(m.sent.sort(), ["email bea@example.com", "email cy@example.com"]);
  assert.equal(await heldOf("ada"), HELD);
});

test("they are known by their CRM record, by any of their addresses, and by their LinkedIn address", async () => {
  await inCrm("1", ["at.work@example.com"]);
  await inCrm("2", ["bea.home@example.com"]);
  await inCrm("3", [], { url: "https://www.linkedin.com/in/cy-invented/" });
  await enrol([
    person("ada", { bo: { id: "candidate:1" } }),
    person("bea", { emails: ["bea.home@example.com"] }),
    person("cy")
  ]);
  const m = service();
  await run(m);
  assert.deepEqual(m.sent, []);
  for (const name of ["ada", "bea", "cy"]) assert.equal(await heldOf(name), HELD, name);
});

test("they are known by the LinkedIn address their file gave, when the CRM holds none", async () => {
  await inCrm("1", ["at.work@example.com"]);
  await putDoc(s.db, "@server/person-linkedin.candidate:1", { url: "https://www.linkedin.com/in/ada-invented" });
  await enrol([person("ada")]);
  const m = service();
  await run(m);
  assert.deepEqual(m.sent, []);
  assert.equal(await heldOf("ada"), HELD);
});

test("leaving the CRM is no consent: who opted out and is not listed any more is held too", async () => {
  await inCrm("1", ["ada@example.com"], { removed: true });
  await enrol([person("ada")]);
  const m = service();
  await run(m);
  assert.deepEqual(m.sent, []);
});

test("a message on LinkedIn still goes: they refused e-mail only", async () => {
  await inCrm("1", ["ada@example.com"]);
  await enrol([person("ada")], "msg");
  const m = service();
  await run(m);
  assert.deepEqual(m.sent, ["network https://www.linkedin.com/in/ada-invented"]);
});

test("asked again right before each e-mail: one who opts out while the run sends is not written to", async () => {
  await enrol([person("ada"), person("bea")]);
  const m = service(async () => {
    if (m.sent.length === 1) await inCrm("1", ["ada@example.com", "bea@example.com"]);
  });
  await run(m);
  assert.equal(m.sent.length, 1);
});

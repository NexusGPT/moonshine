/* Somebody asks not to be written to again: nobody writes to them for good, until a person of the team lifts it, and who said it, when
   and why stays on the record. On a scratch database; the messaging service is invented. Invented data only.
   Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/usecases/outreach/tests/do-not-write-db.test.ts */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { ConnectorError } from "../../../../connectors/errors.ts";
import { contactRules } from "../../../routes/v3/similar.ts";
import { runOptOuts } from "../../../schedule/opt-outs.ts";
import { scratch } from "../../inbox/tests/_harness.ts";
import { stopPerson } from "../../inbox/stop-person.ts";
import { keepRefusal, readRefusal } from "../do-not-write.ts";
import { readOutbox } from "../opt-out-outbox.ts";

const at = (h: string) => `https://www.linkedin.com/in/${h}`;
const SAID = { name: "Ada Invented", at: "2024-03-01T09:00:00Z", words: "Invented: do not write to me again." };
let s: Awaited<ReturnType<typeof scratch>>;
before(async () => {
  s = await scratch();
});
after(() => s.drop());

/** the reason nobody may write to a person now, or null */
const refused = async (h: string) =>
  (await contactRules(s.db, new Date("2026-12-28T10:00:00Z"))).refusal({ url: at(h) });
const service = (state: "allowed" | "kept" = "allowed") => ({ allowAgain: async () => ({ state }) });
const lift = (h: string, messaging: Parameters<typeof stopPerson>[0]["messaging"] = service()) =>
  stopPerson(
    { db: s.db, messaging },
    {
      person: at(h),
      name: null,
      stop: false,
      why: "Invented: they called back.",
      by: "Noor",
      at: "2026-12-28T10:00:00Z"
    }
  );

test("nearly three years later they are still not written to; lifted, they are, and the record says who said what", async () => {
  assert.equal(await refused("ada-invented"), null);
  await keepRefusal(s.db, "ada-invented", SAID);
  assert.equal(await refused("ada-invented"), "asked not to be written to again");
  const { changes } = await lift("ada-invented", service("kept"));
  const lifted = { at: "2026-12-28T10:00:00Z", by: "Noor", why: "Invented: they called back." };
  assert.deepEqual(
    changes.map(c => [c.field, c.after]),
    [
      ["record", { ...SAID, lifted }],
      ["service", "kept"]
    ],
    "the messaging service keeps its own stop, and that is said"
  );
  assert.deepEqual(await readRefusal(s.db, "ada-invented"), { ...SAID, lifted });
  assert.equal(await refused("ada-invented"), null);
});

test("words said before the lift change nothing; words said after it stop the messages again", async () => {
  assert.equal(await keepRefusal(s.db, "ada-invented", SAID), false);
  assert.equal(await refused("ada-invented"), null);
  assert.equal(await keepRefusal(s.db, "ada-invented", { ...SAID, at: "2026-12-28T11:00:00Z" }), true);
  assert.equal(await refused("ada-invented"), "asked not to be written to again");
});

test("a teammate records it from a call: the messaging service is told, until it is lifted", async () => {
  const stop = () =>
    stopPerson(
      { db: s.db, messaging: service() },
      {
        person: at("Bo-Invented"),
        name: "Bo",
        stop: true,
        why: "Invented: said on the phone.",
        by: "Noor",
        at: "2026-12-28T10:00:00Z"
      }
    );
  await stop();
  assert.equal((await readRefusal(s.db, "bo-invented"))?.by, "Noor");
  assert.equal(await refused("bo-invented"), "asked not to be written to again");
  assert.equal((await readOutbox(s.db))["bo-invented"].state, "waiting");
  await assert.rejects(stop(), { code: "conflict" }, "said once");
  await lift("bo-invented");
  assert.equal((await readOutbox(s.db))["bo-invented"], undefined);
});

test("a messaging service that does not answer leaves everything as it was; an address that is nobody here is refused", async () => {
  await keepRefusal(s.db, "cy-invented", SAID);
  const down = {
    allowAgain: async () => {
      throw new ConnectorError("unavailable", "invented: down");
    }
  };
  await assert.rejects(lift("cy-invented", down), { code: "unavailable" });
  assert.equal(await refused("cy-invented"), "asked not to be written to again");
  await assert.rejects(lift("nobody-invented"), { code: "not-found" });
  await assert.rejects(
    stopPerson(
      { db: s.db, messaging: service() },
      { person: "ada@example.test", name: null, stop: true, why: "Invented.", by: "Noor", at: SAID.at }
    ),
    { code: "invalid" }
  );
});

test("someone with no LinkedIn address is kept by their id in the app: nobody writes to them until it is lifted", async () => {
  await s.db.query(
    "insert into person (id, first_name, last_name, headline, location, profile_url, languages, experiences, education, notice, fetched_at, sample) select 'candidate:' || n, 'Fay', 'Invented', null, null, null, '[]', '[]', '[]', null, $1, false from unnest(array[91, 92]) n",
    [SAID.at]
  );
  await s.db.query(
    "insert into thread (id, connection_id, person_id, channel, source_kind, owner_member_id, status, sample) select 't-' || n, c.id, 'candidate:' || n, 'email', null, c.member_id, case n when 91 then 'open' else 'refused' end, false from (select * from connection limit 1) c, unnest(array[91, 92]) n"
  );
  const why = async (n: number) =>
    (await contactRules(s.db, new Date("2026-12-28T10:00:00Z"))).refusal({ url: null, appId: `candidate:${n}` });
  const say = (n: number, stop: boolean) =>
    stopPerson(
      {
        db: s.db,
        messaging: {
          allowAgain: async () => assert.fail("the service knows people by their LinkedIn address: it is not asked")
        }
      },
      { person: `app:candidate:${n}`, name: "Fay", stop, why: "Invented.", by: "Noor", at: "2026-12-28T10:00:00Z" }
    );
  const status = async (n: number) =>
    (await s.db.query("select status from thread where id = $1", [`t-${n}`])).rows[0]?.status;

  assert.equal(await why(91), null);
  await say(91, true);
  assert.equal(await why(91), "asked not to be written to again");
  assert.equal(await status(91), "refused");
  await assert.rejects(say(91, true), { code: "conflict" }, "said once");
  await say(91, false);
  assert.deepEqual([await why(91), await status(91)], [null, "open"]);

  assert.equal(await why(92), "asked not to be written to again", "their conversation was closed as said no");
  await runOptOuts({ db: s.db, messaging: {}, crm: { mode: "sample" } });
  assert.equal((await readRefusal(s.db, "app:candidate:92"))?.name, "Fay Invented", "the job keeps the record");
  await say(92, false);
  assert.equal(await why(92), null);
  assert.equal(await why(93), null, "somebody else");
});

test("a conversation closed as said no before its words were kept: the next run of the job keeps them", async () => {
  await s.db.query(
    "insert into person (id, first_name, last_name, headline, location, profile_url, languages, experiences, education, notice, fetched_at, sample) values ('p-old', 'Dee', 'Invented', null, null, $1, '[]', '[]', '[]', null, $2, false)",
    [at("Dee-Invented"), SAID.at]
  );
  await s.db.query(
    "insert into thread (id, connection_id, person_id, channel, source_kind, owner_member_id, status, sample) select 't-old', c.id, 'p-old', 'LinkedIn', null, c.member_id, 'refused', false from connection c limit 1"
  );
  await s.db.query(
    "insert into message (id, connection_id, thread_id, text, at, sample, direction, send_mode, provider_message_id) select 'm-old', connection_id, id, 'Invented: stop.', $1, false, 'in', null, 'svc-old' from thread where id = 't-old'",
    [SAID.at]
  );
  await runOptOuts({ db: s.db, messaging: {}, crm: { mode: "sample" } });
  assert.deepEqual(await readRefusal(s.db, "dee-invented"), {
    name: "Dee Invented",
    at: "2024-03-01T09:00:00.000Z",
    words: "Invented: stop."
  });
  assert.equal(await refused("dee-invented"), "asked not to be written to again");
});

/** One conversation of a person, closed as said no when `status` says so, with their last words or none. */
async function conversation(id: string, status: string, text: string | null) {
  await s.db.query(
    "insert into person (id, first_name, last_name, headline, location, profile_url, languages, experiences, education, notice, fetched_at, sample) values ($1, 'Eve', 'Invented', null, null, $2, '[]', '[]', '[]', null, $3, false)",
    [`p-${id}`, at(id), SAID.at]
  );
  await s.db.query(
    "insert into thread (id, connection_id, person_id, channel, source_kind, owner_member_id, status, sample) select $1, c.id, $2, 'LinkedIn', null, c.member_id, $3, false from connection c limit 1",
    [`t-${id}`, `p-${id}`, status]
  );
  if (text)
    await s.db.query(
      "insert into message (id, connection_id, thread_id, text, at, sample, direction, send_mode, provider_message_id) select $1, connection_id, id, $2, $3, false, 'in', null, $1 from thread where id = $4",
      [`m-${id}`, text, SAID.at, `t-${id}`]
    );
}
const statusOf = async (id: string) =>
  (await s.db.query("select status from thread where id = $1", [`t-${id}`])).rows[0].status;

test("a conversation closed as said no refuses at once, before any record is kept, and without a word of theirs", async () => {
  await conversation("eve-invented", "refused", null);
  assert.equal(await refused("eve-invented"), "asked not to be written to again");
  await runOptOuts({ db: s.db, messaging: {}, crm: { mode: "sample" }, now: new Date("2026-12-28T09:00:00Z") });
  assert.deepEqual(await readRefusal(s.db, "eve-invented"), {
    name: "Eve Invented",
    at: "2026-12-28T09:00:00.000Z",
    words: null
  });
  assert.equal(await refused("eve-invented"), "asked not to be written to again");
});

test("noted by a teammate, their conversation waits on nobody; lifted, it is open again and the job tells the service nothing", async () => {
  await conversation("flo-invented", "open", "Invented: can we talk on Thursday?");
  await stopPerson(
    { db: s.db, messaging: service() },
    { person: at("flo-invented"), name: "Flo", stop: true, why: "Invented: on the phone.", by: "Noor", at: SAID.at }
  );
  assert.equal(await statusOf("flo-invented"), "refused");
  await lift("flo-invented");
  assert.equal(await statusOf("flo-invented"), "open");
  const told: string[] = [];
  await runOptOuts({
    db: s.db,
    messaging: {
      optOut: async ({ person }: { person: string }) => {
        told.push(person);
        return { id: "opt_1" };
      }
    },
    crm: { mode: "sample" }
  });
  assert.ok(!told.some(x => x.includes("flo-invented")), "a lifted request is not sent to the service again");
});

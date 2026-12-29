/* Two faults around somebody who leaves the team, on a scratch database with the app's own tables. Invented people only.
   Run: node --test server/app/usecases/team/leaving.test.ts */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { scratchDatabase } from "../../schedule/tests/_scratch.ts";
import { runMessagingEvents } from "../../schedule/messaging-events.ts";
import { changeRole } from "./change-role.ts";

let db: import("../../db/database.ts").Database, drop: () => Promise<unknown>;
const TEAM = "team-1",
  member = (id: string, kind = "local") =>
    db.query("insert into member (id, name, identity, identity_kind, sample) values ($1, $1, $1, $2, false)", [
      id,
      kind
    ]);
before(async () => {
  ({ db, drop } = await scratchDatabase());
  await db.query("insert into team (id, name, entity_id, sample) values ($1, 'Invented', 'ent-1', false)", [TEAM]);
});
after(() => drop());

test("two team leads who step down at the same time: one of them stays the lead", async () => {
  for (const id of ["ada", "bo"]) {
    await member(id);
    await db.query(
      "insert into membership (id, member_id, team_id, role, effective_from, sample) values ($1, $1, $2, 'partner', '2026-01-01', false)",
      [id, TEAM]
    );
  }
  /* each is past the count of the other leads before either commits */
  let counted = 0,
    both = () => {};
  const together = new Promise<void>(r => {
    both = r;
  });
  const down = (id: string) =>
    db
      .transaction(tx =>
        changeRole(
          Object.assign(Object.create(null), {
            tx: {
              query: async (sql: string, p?: unknown[]) => {
                const r = await tx.query(sql, p);
                if (sql.includes("count(*)")) {
                  if (++counted === 2) both();
                  await Promise.race([together, new Promise(done => setTimeout(done, 300))]);
                }
                return r;
              }
            },
            me: { team: { id: TEAM } },
            input: { memberId: id, role: "member" }
          })
        )
      )
      .then(
        () => "stepped down",
        e => e.code
      );
  assert.deepEqual((await Promise.all([down("ada"), down("bo")])).sort(), ["conflict", "stepped down"]);
});

test("somebody removed, invited again and signed in to the same LinkedIn: a new reply goes to their new account", async () => {
  await member("cy-old", "local-removed");
  await member("cy");
  for (const [id, who] of [
    ["conn-a", "cy-old"],
    ["conn-b", "cy"]
  ])
    await db.query(
      `insert into connection (id, member_id, provider, product, provider_account_id, state, sample)
       values ($1, $2, 'linkedin', 'LinkedIn', 'acc-cy', 'connected', false)`,
      [id, who]
    );
  await db.query(
    `insert into person (id, first_name, last_name, profile_url, languages, experiences, education, fetched_at, sample)
     values ('p-1', 'Ines', 'Vandaal', 'https://www.linkedin.com/in/ines-invented', '[]', '[]', '[]', now(), false)`
  );
  const reply = {
    ...{
      type: "reply",
      id: "ev-1",
      accountId: "acc-cy",
      threadId: "thr-1",
      messageId: "msg-1",
      text: "Yes (invented)"
    },
    ...{ at: "2026-12-19T09:00:00Z", meaning: null, optOut: false, sent: [] },
    from: { profileUrl: "https://www.linkedin.com/in/ines-invented", name: "Ines Vandaal" }
  };
  const said: string[] = [];
  await runMessagingEvents(
    Object.assign(Object.create(null), {
      db,
      publish: (to: string) => said.push(to),
      messaging: { events: async () => ({ events: said.length ? [] : [reply], after: "ev-1", more: false }) }
    })
  );
  const { rows } = await db.query("select connection_id from message");
  assert.deepEqual([rows, said], [[{ connectionId: "conn-b" }], ["cy"]]);
});

/* A sequence paused, archived or deleted on the page (PUT /api/v3/state/x.sequences), or its need paused or closed (x.needs), is paused at the messaging service right after
   the save, not at the sequences job's next run; a pause that does not go is said on the sequence. A stand-in service, the documents
   in memory. Invented data only. Run: node --test server/app/routes/v3/state-pause.test.ts */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { currentConnectors, forgetConnectors } from "../../../connectors/registry.ts";
import { ConnectorError } from "../../../connectors/errors.ts";
import { loadSettings } from "../../../settings/load.ts";
import { BOUND, campaignWorld, campOf, type World } from "../../schedule/tests/_campaign-world.ts";
import { service } from "../../schedule/tests/_campaign-service.ts";
import { removeMember } from "../../usecases/team/remove-member.ts";
import { IDENTITY_KIND } from "../../db/index.ts";
import { MIN_GEN, routes } from "./state.ts";

const S = service();
const refuse = async () => {
  throw new ConnectorError("unavailable", "the messaging service could not be reached");
};
let pause = S.setCampaignStatus;
before(async () => {
  const all = await currentConnectors(loadSettings());
  Object.assign(all.messaging, {
    name: "invented",
    connector: { ...S, setCampaignStatus: (x: object) => pause(x) }
  });
});
after(forgetConnectors);

const soon = async (done: () => boolean) => {
  for (let i = 0; i < 100 && !done(); i++) await new Promise(ok => setTimeout(ok, 5));
};
async function save(db: World, state: string | null, scope = "") {
  const doc = structuredClone(db.doc("x.sequences"));
  if (state) doc.d.list[0].state = state;
  else doc.d.list = [];
  await put(db, "x.sequences", doc, scope);
}
async function put(db: World, key: string, doc: unknown, scope = "") {
  const route = routes.find(r => r.method === "PUT");
  assert.ok(route);
  const fail = (code: string, message: string) => {
    throw Object.assign(new Error(message), { code });
  };
  await route.handler(
    Object.assign(Object.create(null), {
      requestId: "test",
      twin: false,
      db,
      query: new URLSearchParams(scope ? { scope } : {}),
      params: { key },
      req: {
        method: "PUT",
        headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": "user-1", "x-vibe-user-email": "ines@example.test" }
      },
      readJson: async () => ({ value: doc, gen: MIN_GEN }),
      json: fail,
      fail
    })
  );
}
const world = () => {
  pause = S.setCampaignStatus;
  S.hold("cmp_1", "active");
  return campaignWorld({}, { "@campaign": { ...BOUND, by: "invented" } });
};
const status = () => S.campaigns.get("cmp_1")?.status;

test("paused, archived or deleted on the page: the campaign is paused at the service at once", async () => {
  for (const state of ["paused", "archived", null]) {
    await save(world(), state);
    await soon(() => status() === "paused");
    assert.equal(status(), "paused", String(state));
  }
});

test("a sequence still running, and a test scope's copy, ask the service nothing", async () => {
  const db = world(),
    asked = S.asked.length;
  await save(db, "active");
  await save(db, "paused", "inv-scope");
  await new Promise(ok => setTimeout(ok, 30));
  assert.equal(S.asked.length, asked);
});

test("a pause that does not go is said on the sequence", async () => {
  const db = world();
  pause = refuse;
  await save(db, "paused");
  await soon(() => campOf(db).held !== undefined);
  assert.match(String(campOf(db).held), /may still be sending: the messaging service could not be reached/);
});

test("a need paused on the page: the campaign of its running sequence is paused at the service at once", async () => {
  for (const state of ["paused", "running"]) {
    const db = world(),
      doc = structuredClone(db.doc("x.needs"));
    doc.d[0].state = state;
    const asked = S.asked.length;
    await put(db, "x.needs", doc);
    if (state === "paused") await soon(() => status() === "paused");
    else await new Promise(ok => setTimeout(ok, 30));
    assert.deepEqual([status(), S.asked.length > asked], state === "paused" ? ["paused", true] : ["active", false]);
  }
});

test("a member removed from the team: the campaign that sends in their name is paused at once, a colleague's is not", async () => {
  for (const [account, then] of [
    ["user-1", "paused"],
    ["user-2", "active"]
  ]) {
    const db = world(),
      /* the member's rows, as the use case reads them: a recruiter of the caller's team, no administrator */
      row = { id: "member-1", teamId: "team-1", role: "member", keyValue: account, identityKind: IDENTITY_KIND };
    const out = await removeMember(
      Object.assign(Object.create(null), {
        tx: { query: async () => ({ rows: [{ ...row, meAdmin: false, admins: 1 }], rowCount: 1 }) },
        me: { team: { id: "team-1" } },
        input: { memberId: "member-1" }
      })
    );
    assert.equal(status(), "active", "nothing before the commit");
    await out.afterCommit?.(db);
    if (then === "paused") await soon(() => status() === then);
    else await new Promise(ok => setTimeout(ok, 30));
    assert.equal(status(), then, account);
  }
});

test("who asked not to be written to is written by the server only", async () => {
  await assert.rejects(put(world(), "x.refusals", { v: 1, d: {} }), { code: "forbidden" });
});

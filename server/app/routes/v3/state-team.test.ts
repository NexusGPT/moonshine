/* PUT /api/v3/state/x.team: the rules of contact (daily limits, the wait, the clients ruled out, who may write next) are a team lead's to
   change, on the server too; a member still saves the rest of the document. A stand-in database in memory. Invented data only.
   Run: node --test server/app/routes/v3/state-team.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { routes } from "./state.ts";

const PUT = routes.find(r => r.method === "PUT");
assert.ok(PUT);
const FIRST = { lim: { inv: 20, msg: 40, inm: 25, mail: 60 }, who: 1, free: 2, clients: null, back: [], why: {} };
const team = (rules: object) => ({ v: 1, d: { teams: ["Invented"], members: [], rules: { ...FIRST, ...rules } } });

/** The save of `value` by a person of `role` over the stored document; answers the status and what is stored after it. */
async function save(role: "member" | "partner", stored: object | null, value: object, base?: string | null) {
  let row = stored ? { value: stored, at: "v0" } : null;
  const db = {
    async query(sql: string, p: string[] = []) {
      const s = sql.replace(/\s+/g, " ").trim();
      if (s.startsWith("select value, updated_at")) return { rows: row ? [row] : [] };
      if (/^update app_state|^insert into app_state/.test(s)) {
        if (/^update/.test(s) ? p[3] !== row?.at : /do nothing/.test(s) && row) return { rows: [] };
        row = { value: JSON.parse(p[1]), at: "v1" };
        return { rows: [{ at: "v1" }] };
      }
      if (/ from member /.test(s))
        return {
          rows: [
            {
              id: "m-1",
              nexusIdentity: "user-1",
              name: "Ines Example",
              unit: null,
              sample: false,
              membershipRole: role,
              teamId: "team-1",
              teamName: "Invented",
              teamEntityId: "entity-1",
              teamPartnerId: null,
              teamSample: false
            }
          ]
        };
      return { rows: [] };
    }
  };
  let status = 200;
  const fail = (code: string, message: string) => {
    throw Object.assign(new Error(message), { code });
  };
  try {
    await PUT?.handler(
      Object.assign(Object.create(null), {
        requestId: "test",
        twin: false,
        db,
        query: new URLSearchParams(),
        params: { key: "x.team" },
        req: {
          method: "PUT",
          headers: {
            "x-vibe-auth-via": "session",
            "x-vibe-user-id": "user-1",
            "x-vibe-user-email": "ines@example.test"
          }
        },
        readJson: async () => ({ value, ...(base === undefined ? {} : { base }) }),
        json: (code: number) => {
          status = code;
        },
        fail
      })
    );
  } catch (e) {
    if (!(e instanceof Error) || !("code" in e)) throw e;
    return { said: `${e.code}: ${e.message}`, stored: row?.value };
  }
  return { said: String(status), stored: row?.value };
}

test("a member cannot change a limit, the wait, the clients or who may write next; a team lead can", async () => {
  for (const change of [
    { lim: { inv: 100, msg: 40, inm: 25, mail: 60 } },
    { wait: 3 },
    { clients: [], cliEdited: true },
    { who: 2 },
    { who: 2, free: 1 }
  ]) {
    const old = team({}),
      r = await save("member", old, team(change), "v0");
    assert.equal(r.said, "forbidden: Only a team lead changes the rules of contact", JSON.stringify(change));
    assert.deepEqual(r.stored, old, "nothing is saved");
    assert.deepEqual((await save("partner", old, team(change), "v0")).stored, team(change));
  }
});

test("a member's first save, with the rules every page starts from, goes; so does a person they bring back", async () => {
  assert.equal((await save("member", null, team({}), null)).said, "200");
  assert.equal((await save("member", null, team({ wait: 3 }), null)).said.split(":")[0], "forbidden");
  const back = team({ wait: 10, back: ["p-1"], why: { "p-1": { reason: "She asked us" } } });
  assert.deepEqual((await save("member", team({ wait: 10 }), back, "v0")).stored, back);
});

test("a member's save over rules a lead changed meanwhile is a conflict, never a refusal", async () => {
  assert.equal((await save("member", team({ wait: 10 }), team({}), "v-old")).said, "409");
});

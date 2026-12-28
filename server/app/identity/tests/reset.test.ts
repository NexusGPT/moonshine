/* A forgotten password with no e-mail service: a team lead makes a one-time code for a member, and the member chooses a new
   password with it. Run in-process with the start's own request handler and the local sign-in connector, on a scratch database
   ms_scratch_reset_<pid>_<hex> made from DATABASE_URL and dropped at the end. The link by e-mail: usecases/team/invite-mail.test.ts.
   Invented names, e-mails at example.test. */

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { createAppRouter } from "../../router.ts";
import { createDatabase } from "../../db/index.ts";
import { portOf } from "../../../port-of.ts";
import { useSignIn } from "../signin.ts";
import { createRequestHandler } from "../gate.ts";
import { invitationCheck } from "../invitations.ts";
import { ADMINISTRATORS_ONLY, NO_PASSWORD, OWN_PASSWORD } from "../../usecases/team/reset-password.ts";
import createLocal from "../../../../connectors/sign-in/local/index.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.."),
  NAME = `ms_scratch_reset_${process.pid}_${randomBytes(3).toString("hex")}`,
  OLD = "Invented-pass-1!",
  NEW = "Invented-pass-2!";
const urlOf = (name: string) => Object.assign(new URL(String(process.env.DATABASE_URL)), { pathname: `/${name}` }).href;
const env = { ...process.env, DATABASE_URL: urlOf(NAME) };
const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
const db = createDatabase({ connectionString: env.DATABASE_URL });
/* the clock of the codes: a test moves it back, so a code it makes has already ended */
let back = 0;
let handle: ReturnType<typeof createRequestHandler>,
  local: ReturnType<typeof createLocal>,
  base: string,
  teamId: string;
const server = http.createServer((req, res) => handle(req, res, new URL(req.url ?? "/", "http://x")));

type Person = { email: string; id: string; cookie: string };
const people: { [name: string]: Person } = {};

async function post(p: string, body: object, cookie = "") {
  const r = await fetch(base + p, {
    method: "POST",
    headers: { origin: base, cookie, "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const said = await r.json(),
    session = r.headers.getSetCookie().find(c => /session_token=/.test(c));
  return { status: r.status, said, why: said.error?.message ?? said.message, cookie: session?.split(";")[0] ?? "" };
}
const signIn = (who: Person, password: string) => post("/api/auth/sign-in/email", { email: who.email, password });
const choose = (token: string, newPassword: string) =>
  post("/api/auth/reset-password", { token: token.replaceAll("-", ""), newPassword });
const codeFor = (who: Person, by: Person) => post("/api/actions/reset-password", { memberId: who.id }, by.cookie);
const signedIn = async (who: Person) =>
  (await (await fetch(`${base}/api/auth/get-session`, { headers: { cookie: who.cookie } })).json())?.user?.email ??
  null;

async function join(name: string, role: string, by: Person) {
  const email = `${name.toLowerCase()}@example.test`,
    { said } = await post("/api/actions/add-member", { name, email, teamId, industries: [], role }, by.cookie),
    { cookie } = await post("/api/auth/sign-up/email", { name, email, password: OLD, code: said.once.code });
  people[name] = { email, cookie, id: said.changes[0].id };
  /* the first request binds the invitation to the account */
  assert.equal((await fetch(`${base}/api/screens/team`, { headers: { cookie } })).status, 200);
}

before(async () => {
  await admin.connect();
  await admin.query(`create database "${NAME}"`);
  execFileSync(process.execPath, [path.join(ROOT, "server/app/migrations/run.ts"), "up"], { env });
  await new Promise<void>(ok => server.listen(0, "127.0.0.1", ok));
  const PORT = String(portOf(server));
  base = `http://127.0.0.1:${PORT}`;
  local = createLocal({
    env: { DATABASE_URL: env.DATABASE_URL, PORT },
    mayJoin: invitationCheck(db),
    limits: false,
    now: () => Date.now() - back
  });
  useSignIn(local, "local");
  handle = createRequestHandler({ app: await createAppRouter({ db, twin: false }), signIn: local, env: { PORT } });
  const email = "ada@example.test",
    { cookie } = await post("/api/auth/sign-up/email", { name: "Ada", email, password: OLD });
  teamId = (await post("/api/welcome/first-team", { teamName: "Invented Team" }, cookie)).said.teamId;
  const { rows } = await db.query("select id from member");
  people.Ada = { email, cookie, id: String(rows[0].id) };
  await join("Bram", "partner", people.Ada);
  await join("Cleo", "member", people.Ada);
});
after(async () => {
  useSignIn(null);
  server.closeAllConnections();
  server.close();
  await local?.close();
  await db.close();
  await admin.query(`drop database if exists "${NAME}" with (force)`);
  await admin.end();
});

test("a member chooses a new password with the code of their team lead, once, and is signed out everywhere", async () => {
  const { Ada, Cleo } = people,
    first = (await codeFor(Cleo, Ada)).said.once.code,
    { code, hours } = (await codeFor(Cleo, Ada)).said.once;
  assert.equal(hours, 24);
  const kept = JSON.stringify((await db.query("select * from verification")).rows);
  assert.ok(!kept.includes(code) && !kept.includes(code.replaceAll("-", "")), "the code is kept only as its hash");
  assert.equal((await signIn(Cleo, OLD)).status, 200, "the old password works until then");
  assert.equal((await choose(first, NEW)).said.code, "INVALID_TOKEN", "a new code replaces the earlier one");
  assert.equal((await choose(code, "short")).why, "The password must have at least 10 characters.");
  assert.equal(await signedIn(Cleo), Cleo.email);
  assert.equal((await choose(code, NEW)).status, 200);
  assert.equal(await signedIn(Cleo), null);
  assert.equal((await signIn(Cleo, OLD)).status, 401);
  assert.equal((await choose(code, OLD)).said.code, "INVALID_TOKEN", "the code works once");
  Cleo.cookie = (await signIn(Cleo, NEW)).cookie;
  assert.equal(await signedIn(Cleo), Cleo.email);
});

test("a code ends after its hours, and when the person changes their password themselves", async () => {
  const { Ada, Cleo } = people;
  back = 25 * 3_600_000;
  const late = (await codeFor(Cleo, Ada)).said.once.code;
  back = 0;
  assert.equal((await choose(late, OLD)).said.code, "INVALID_TOKEN");
  const { code } = (await codeFor(Cleo, Ada)).said.once,
    change = (currentPassword: string) =>
      post("/api/auth/change-password", { currentPassword, newPassword: OLD }, Cleo.cookie);
  assert.equal((await change("not-the-password")).status, 400);
  assert.equal((await db.query("select 1 from verification")).rows.length, 1, "a refused change ends no code");
  assert.equal((await change(NEW)).status, 200);
  assert.equal((await choose(code, NEW)).said.code, "INVALID_TOKEN");
});

test("no code for oneself, for an administrator, for a person who has not signed up, or by a recruiter", async () => {
  const { Ada, Bram, Cleo } = people;
  const said = async (who: Person, by: Person) => {
    const { status, why } = await codeFor(who, by);
    return [status, why];
  };
  assert.deepEqual(await said(Ada, Ada), [409, OWN_PASSWORD]);
  assert.deepEqual(await said(Ada, Bram), [403, ADMINISTRATORS_ONLY]);
  assert.equal((await said(Bram, Cleo))[0], 403);
  assert.equal((await codeFor(Bram, Ada)).status, 200, "an administrator can for another lead");
  const { said: invited } = await post(
    "/api/actions/add-member",
    { name: "Dirk", email: "dirk@example.test", teamId, industries: [] },
    Ada.cookie
  );
  assert.deepEqual(await said({ ...Cleo, id: invited.changes[0].id }, Ada), [409, NO_PASSWORD]);
  await db.query("update member set identity_kind = 'local-removed' where id = $1", [Cleo.id]);
  assert.deepEqual(await said(Cleo, Ada), [409, NO_PASSWORD], "a removed member gets none");
});

test("the one who runs the server makes a code by the account's e-mail", () => {
  const run = (email: string) =>
    execFileSync(process.execPath, [path.join(ROOT, "server/reset-password.ts"), email], { env, encoding: "utf8" });
  assert.match(run("Ada@example.test"), /The code of Ada@example\.test: \w{4}-\w{4}-\w{4}/);
  assert.throws(() => run("nobody@example.test"));
});

test("one address gets five links in ten minutes, and ten tries of a code a minute", async () => {
  const mails: string[] = [],
    limited = createLocal({
      env: { DATABASE_URL: env.DATABASE_URL, PORT: String(portOf(server)) },
      sendReset: async to => mails.push(to)
    });
  handle = createRequestHandler({ app: await createAppRouter({ db, twin: false }), signIn: limited });
  const asked: number[] = [],
    tried: number[] = [];
  for (let i = 0; i < 6; i++)
    asked.push((await post("/api/auth/request-password-reset", { email: people.Ada.email })).status);
  for (let i = 0; i < 11; i++) tried.push((await choose("AAAA-BBBB-CCCC", NEW)).status);
  await limited.close();
  assert.deepEqual([asked.lastIndexOf(200), asked[5], mails.length], [4, 429, 5]);
  assert.deepEqual([tried.lastIndexOf(400), tried[10]], [9, 429]);
});

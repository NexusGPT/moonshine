/* A connection that dies while a transaction holds it (a restart of the database): that transaction is answered with an error, and the
   server goes on. Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/db/tests/lost-connection.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDatabase } from "../index.ts";

test("a connection lost inside a transaction fails that transaction only", async () => {
  const connectionString = process.env.DATABASE_URL,
    db = createDatabase({ connectionString }),
    other = createDatabase({ connectionString });
  await assert.rejects(
    db.transaction(async tx => {
      const { rows } = await tx.query<{ pid: number }>("select pg_backend_pid() as pid");
      await other.query("select pg_terminate_backend($1::int)", [rows[0].pid]);
      await new Promise(ok =>
        setTimeout(ok, 200)
      ); /* nothing asks the connection when it dies: only its own event says so */
      await tx.query("select 1");
    }),
    { name: "DatabaseError" }
  );
  assert.equal((await db.query("select 1 as one")).rows[0].one, 1, "the next question gets a new connection");
  await Promise.all([db.close(), other.close()]);
});

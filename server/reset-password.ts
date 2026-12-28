#!/usr/bin/env node
/* For whoever runs this server, when nobody else can help (the only team lead forgot their password and no e-mail service is
   connected): `node server/reset-password.ts <e-mail>` prints a one-time code for the Welcome page's "Forgot your password?". */

import { env } from "./env.ts";
import { createDatabase } from "./app/db/index.ts";
import type { Rows } from "./app/db/database.ts";
import { useSignIn } from "./app/identity/signin.ts";
import { resetCode } from "./app/identity/team-access.ts";
import { loadConnector } from "./connectors/registry.ts";
import { loadSettings } from "./settings/load.ts";

const email = process.argv[2] ?? "",
  settings = loadSettings(),
  db = createDatabase({ connectionString: env.DATABASE_URL }),
  { rows }: Rows<{ id: string }> = await db.query('select id from "user" where lower(email) = lower($1)', [
    email.trim()
  ]);
if (rows.length) {
  const { connector, name } = await loadConnector("sign-in", settings.connectors["sign-in"], { settings, db });
  useSignIn(connector, name);
}
const once = rows.length ? await resetCode(rows[0].id) : null;
if (once) console.log(`The code of ${email}: ${once.code}\nIt works once, for ${once.hours} hours.`);
else console.error("No account of this app has this e-mail. Usage: node server/reset-password.ts <e-mail>");
process.exit(once ? 0 : 1);

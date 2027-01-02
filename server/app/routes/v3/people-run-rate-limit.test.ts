/* A people-search run waits when the connector says rate-limited. Invented people only.
   Run: DATABASE_URL=... node --test server/app/routes/v3/people-run-rate-limit.test.ts */

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { scratch } from "../../found/_harness.ts";
import { MARK } from "../../usecases/setup/start.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { ApiError } = await import(pathToFileURL(path.join(HERE, "../../router.ts")).href);
const { forgetSettings } = await import(pathToFileURL(path.join(HERE, "../../../settings/load.ts")).href);
const { ConnectorError } = await import(pathToFileURL(path.join(HERE, "../../../connectors/errors.ts")).href);
const DOOR = await import(pathToFileURL(path.join(HERE, "../../found/people-connector.ts")).href);
const RUN = await import(pathToFileURL(path.join(HERE, "people-run.ts")).href);
const PS = await import(pathToFileURL(path.join(HERE, "people-search.ts")).href);
const ROUTES = [...PS.routes, ...RUN.routes];
const MIGRATE = path.resolve(HERE, "../../migrations/run.ts");

let S: Awaited<ReturnType<typeof scratch>>;
before(async () => {
  S = await scratch("rate-limit", { found: false });
  const m = spawnSync(process.execPath, [MIGRATE, "up"], {
    env: { ...process.env, DATABASE_URL: S.url },
    encoding: "utf8"
  });
  assert.equal(m.status, 0, `migrations failed: ${m.stderr}`);
  await S.db.query("insert into app_state (key, value, updated_by) values ($1, '{}'::jsonb, 'rate-limit')", [MARK]);
  process.env.MOONSHINE_SETTINGS = path.join(HERE, "../../found/settings-sample.test.yaml");
  forgetSettings();
});
after(async () => {
  if (S) await S.drop();
  delete process.env.MOONSHINE_SETTINGS;
  forgetSettings();
});

async function call(method: string, p: string, body?: unknown, params: { [key: string]: string } = {}) {
  const r = ROUTES.find(x => x.method === method && x.path === p);
  if (!r) throw new Error(`no route ${method} ${p}`);
  return r.handler({
    req: { headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": "u-guard" } },
    res: {},
    requestId: "guard",
    twin: false,
    params,
    query: new URLSearchParams(),
    db: S.db,
    readJson: async () => body,
    json: () => {},
    fail: (c: string, m: string, f: string | null = null) => {
      throw new ApiError(c, m, f);
    }
  });
}

test("a rate-limited page keeps the run running until retryAt", { timeout: 40_000 }, async () => {
  DOOR.plantForTests();
  DOOR.plantForTests("sample", "search", async ({ page }: { page: number }) => {
    if (page === 1) throw Object.assign(new ConnectorError("rate-limited", "invented: wait"), { retryAfter: 60 });
    return { people: [], total: null, next: null };
  });
  const a = await call("POST", "/api/v3/people-search/run", {
    criteria: { fields: { loc: { inc: ["Belgium"] } } },
    max: 10
  });
  assert.equal(a.status, "running");
  assert.ok(a.retryAt, "retryAt is set");
  assert.ok(Date.parse(a.retryAt) - Date.now() > 50000, "retryAt follows retryAfter");
});

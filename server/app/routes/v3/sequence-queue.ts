/* The queue of messages and the counts per step (schedule/queue.ts, src/contracts/sequence-queue.ts).

   GET  /api/v3/sequences/queue?days=7                 -> Queue (1 to 31 days, today the first)
   POST /api/v3/sequences/queue/move  { seq, person, step, day }      day: YYYY-MM-DD, or null to take the move back
   POST /api/v3/sequences/queue/check { seq, person, step, checked }
   POST /api/v3/sequences/queue/stop  { seq, person }
        -> { ok: true }, or 422 `refused` with why nothing was changed
   GET  /api/v3/sequences/figures?from=&to=            -> Figures (days of the sending zone, both included; none: all)

   No route here sends anything. Who may call: a signed-in person or the app's own token (as state.ts). */

import { heldBodySchema } from "../../../../src/contracts/held.ts";
import { heldOf } from "../../schedule/held.ts";
import { z } from "zod";
import type { Ctx } from "../../router.ts";
import type { CallerCtx } from "../../identity/caller.ts";
import type { Queryable } from "../../db/database.ts";
import { resolveCaller } from "../../identity/caller.ts";
import { bodyOf } from "../_body.ts";
import { currentConnectors } from "../../../connectors/registry.ts";
import { loadSettings } from "../../../settings/load.ts";
import { ensureState } from "../../crm-copy/schema.ts";
import { isoDateSchema } from "../../../../src/contracts/base.ts";
import {
  checkBodySchema,
  moveBodySchema,
  stopBodySchema,
  type ActionEnd
} from "../../../../src/contracts/sequence-queue.ts";
import { checkStep, interestedHandles, moveStep, readQueue, stepFigures, stopPerson } from "../../schedule/queue.ts";
import { readDoc } from "../../schedule/docs.ts";
import { inner, KEY, liveOf, type SequenceMessaging } from "../../schedule/sequences.ts";

/** What these routes read of a request. */
export type QueueCtx = Pick<Ctx, "requestId" | "twin" | "query" | "readJson" | "fail"> &
  Pick<CallerCtx, "req"> & { db: Queryable };
type InUse = { connector: SequenceMessaging; refused: boolean };
const fromSettings = async (): Promise<InUse> => {
  const { connector, refused } = (await currentConnectors(loadSettings())).messaging;
  return { connector, refused: Boolean(await refused?.()) };
};
let messagingOf = fromSettings;
/** Tests: the messaging connector the routes use; null puts back the installation's. */
export function wireQueueMessaging(fn: (() => Promise<InUse>) | null) {
  messagingOf = fn ?? fromSettings;
}

async function caller(ctx: QueueCtx) {
  const c = await resolveCaller(ctx);
  if (c.via !== "session" && c.via !== "app-token") ctx.fail("unauthenticated", "sign in to see the sequences");
  if (c.inGroup === false) ctx.fail("forbidden", "this person is outside the group of the app");
  return c.userId ?? c.email ?? null;
}
const hoursNow = () => loadSettings().sending_hours;

function queryOf<S extends z.ZodType>(ctx: QueueCtx, schema: S): z.output<S> {
  const out = schema.safeParse(Object.fromEntries(ctx.query ?? []));
  if (out.success) return out.data;
  const [issue] = out.error.issues;
  return ctx.fail("invalid", issue.message, issue.path.join(".") || null);
}
const days = z.object({ days: z.coerce.number().int().min(1).max(31).default(7) });
const period = z.object({ from: isoDateSchema.optional(), to: isoDateSchema.optional() });

/* an action's run: the database, the connector, the clock and who asks */
async function action(ctx: QueueCtx) {
  const by = await caller(ctx);
  await ensureState(ctx.db);
  const { connector: messaging, refused } = await messagingOf();
  return { db: ctx.db, messaging, refused, now: new Date(), hours: hoursNow(), by };
}
const answer = (ctx: QueueCtx, end: ActionEnd) => (end.ok ? { ok: true } : ctx.fail("refused", end.why));

export const routes = [
  {
    method: "GET",
    path: "/api/v3/sequences/queue",
    handler: async (ctx: QueueCtx) => {
      await caller(ctx);
      const q = queryOf(ctx, days),
        { connector, refused } = await messagingOf();
      return readQueue({
        db: ctx.db,
        messaging: connector,
        refused,
        now: new Date(),
        hours: hoursNow(),
        days: q.days
      });
    }
  },
  {
    method: "POST",
    path: "/api/v3/sequences/queue/move",
    handler: async (ctx: QueueCtx) => {
      const act = await action(ctx),
        body = await bodyOf(ctx, moveBodySchema);
      return answer(ctx, await moveStep({ ...act, ...body }));
    }
  },
  {
    method: "POST",
    path: "/api/v3/sequences/queue/check",
    handler: async (ctx: QueueCtx) => {
      const act = await action(ctx),
        body = await bodyOf(ctx, checkBodySchema);
      return answer(ctx, await checkStep({ ...act, ...body }));
    }
  },
  {
    method: "POST",
    path: "/api/v3/sequences/queue/stop",
    handler: async (ctx: QueueCtx) => {
      const act = await action(ctx),
        body = await bodyOf(ctx, stopBodySchema);
      return answer(ctx, await stopPerson({ ...act, ...body }));
    }
  },
  {
    method: "POST",
    path: "/api/v3/sequences/held",
    handler: async (ctx: QueueCtx) => {
      const act = await action(ctx),
        body = await bodyOf(ctx, heldBodySchema);
      return heldOf({ ...act, ...body });
    }
  },
  {
    method: "GET",
    path: "/api/v3/sequences/figures",
    handler: async (ctx: QueueCtx) => {
      await caller(ctx);
      const { from = null, to = null } = queryOf(ctx, period);
      await ensureState(ctx.db);
      const zone = hoursNow().time_zone,
        D = inner((await readDoc(ctx.db, KEY))?.value),
        { connector, refused } = await messagingOf(),
        live = await liveOf(connector, refused);
      return { zone, from, to, sequences: stepFigures(D, { from, to, zone, live }, await interestedHandles(ctx.db)) };
    }
  }
];

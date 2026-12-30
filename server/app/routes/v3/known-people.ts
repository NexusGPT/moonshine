/* POST /api/v3/known-people { criteria, needId?, crm? } -> 200 KnownPeople (found/known.ts): whom the agency already knows for a need, read from its
   own database: no outside service is asked and nothing is paid. criteria: as a run of the people search takes them; crm: false for a search
   that leaves the CRM out.
   Who: whoever may run a people search. */
import { z } from "zod";
import { knownPeople } from "../../found/known.ts";
import type { Ctx } from "../../router.ts";
import { bodyOf, objectOf } from "../_body.ts";
import { caller } from "./people-run.ts";
import { criteriaOf } from "./people-search.ts";

export const knownBodySchema = z.preprocess(
  objectOf,
  z.object({
    criteria: z.record(z.string(), z.unknown(), { error: "criteria are what the need's search asks for" }),
    needId: z.string({ error: "needId is the id of the need" }).max(100).nullish(),
    crm: z.boolean({ error: "crm is true or false" }).default(true)
  })
);

export const routes = [
  {
    method: "POST",
    path: "/api/v3/known-people",
    handler: async (ctx: Ctx) => {
      await caller(ctx);
      const b = await bodyOf(ctx, knownBodySchema);
      return knownPeople(ctx.db, { criteria: criteriaOf(b).c, needId: b.needId ?? null, crm: b.crm, now: new Date() });
    }
  }
];

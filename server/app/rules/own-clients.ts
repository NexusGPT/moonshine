/* "A person at a client is ruled out" of the team's rules of contact (public/app/ui/screen-team.ts): who it holds, by the same list the
   card shows. The list a person saved, else the client of every need. Whatever it says, nobody is taken from the client of the need itself,
   nor from the agency. Somebody brought back on that card may be written to again, for every need or for the one named there. Asked by
   contactRules (routes/v3/similar.ts). */
import { z } from "zod";
import { clientOf } from "../../../src/at-client.ts";
import type { JobNeed } from "../schedule/stored-docs.ts";
import type { StoredRules } from "./contact-rules.ts";

/** The scope of somebody brought back for all needs (screen-team.ts bringBack); any other is the name of a need. */
const EVERY_NEED = "every need";
const Brought = z.object({
  back: z.array(z.string()).catch([]),
  why: z.record(z.string(), z.object({ scope: z.string().optional() })).catch({})
});

export function ruledOut(
  rules: StoredRules | null,
  { allowed, needs }: { allowed: boolean; needs: readonly JobNeed[] }
): (person: { appId?: string | null; employers: string[] }, need?: Pick<JobNeed, "need" | "client">) => boolean {
  const saved = rules?.cliEdited === true && Array.isArray(rules.clients) ? rules.clients : null,
    clients: unknown[] = allowed ? [] : (saved ?? needs.map(n => n?.client)),
    { back, why } = Brought.parse(rules ?? {});
  return ({ appId, employers }, need) => {
    if (!clientOf(employers, [...clients, need?.client, rules?.agency])) return false;
    const scope = appId && back.includes(appId) ? why[appId]?.scope : undefined;
    return !scope || (scope !== EVERY_NEED && scope !== need?.need);
  };
}

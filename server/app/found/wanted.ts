/* What a people search that scores its people is told of the need it searches for. Its lines under their marks, read from the need itself:
   no screen sends them, and a scheduled run tells the same. And the service's own role of the need, made at its first search, so that what
   a recruiter says of a person guides the later searches too. Both are help: without them the search goes on as it is. */

import { createHash } from "node:crypto";
import type { Queryable } from "../db/database.ts";
import type { Wanted } from "../../connectors/contracts/people-search.ts";
import { JOB_WRITER, readDoc } from "../schedule/docs.ts";
import { clientOf, linesOf } from "../schedule/role-criteria.ts";
import { inner } from "../schedule/sequences.ts";
import { failOf, type Door } from "./people-connector.ts";

type NeedId = string | null | undefined;
const needOf = async (db: Queryable, needId: string) =>
  (inner((await readDoc(db, "x.needs"))?.value) ?? []).find(n => n?.uid === needId);

/** Undefined for a search that does not score, for no need, and for a need with no criteria. */
export async function wantedOf(db: Queryable, door: Door, needId: NeedId): Promise<Wanted | undefined> {
  if (!door.connector.scores || !needId) return;
  const need = await needOf(db, needId);
  if (!need) return;
  const wanted = linesOf(need, inner((await readDoc(db, "x.spec"))?.value));
  return Object.values(wanted).some(lines => lines.length) ? wanted : undefined;
}

/** Undefined when the service keeps none, or did not make it. */
export async function roleOf(db: Queryable, door: Door, needId: NeedId): Promise<string | undefined> {
  if (typeof door.connector.ensureRole !== "function" || !needId) return;
  const at = `@server/people-role.${door.name}.${needId}` as const,
    kept = (await readDoc(db, at))?.value.id;
  if (kept) return kept;
  const need = await needOf(db, needId),
    client = need && (await clientOf(db, need)).slice(0, 200),
    title = need?.need?.trim().slice(0, 200);
  if (!client || !title) return;
  try {
    const key = createHash("sha256")
        .update(JSON.stringify([needId, client, title]))
        .digest("hex"),
      { id } = await door.connector.ensureRole({ client, title, key: `role-${key}` });
    await db.query(
      "insert into app_state (key, value, updated_by) values ($1, $2::jsonb, $3) on conflict (key) do nothing",
      [at, JSON.stringify({ id }), JOB_WRITER]
    );
    return id;
  } catch (err) {
    console.error(`[app:people-search] the role of a need was not made: ${failOf(err).code}`);
  }
}

/** Both, as the first page of a search tells them. */
export type Told = { wanted?: Wanted; role?: string };
export const toldOf = async (db: Queryable, door: Door, needId: NeedId): Promise<Told> => ({
  wanted: await wantedOf(db, door, needId),
  role: await roleOf(db, door, needId)
});

const same = (a?: Wanted, b?: Wanted) =>
  a === b ||
  (!!a &&
    !!b &&
    (["must", "important", "nice"] as const).every(
      mark => a[mark].length === b[mark].length && a[mark].every((line, i) => line === b[mark][i])
    ));
/** More people are asked of a run: told the need as it is now, when a mark changed since. Its next page is then the first of another search,
    which leaves out everyone the run holds. */
export async function tellAgain(
  db: Queryable,
  door: Door,
  run: { needId?: string; told?: Told; next?: number | string | null }
) {
  const told = await toldOf(db, door, run.needId);
  if (!same(told.wanted, run.told?.wanted)) Object.assign(run, { told, next: 1 });
}

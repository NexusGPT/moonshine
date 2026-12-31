/* One page of a list, read whole or not at all. BoondManager answers its own page size in silence when it does not take the one
   asked, and a copy that counted pages by the size it asked would then end after a tenth of the list: everybody it did not see would
   be marked as removed. */

import { ConnectorError } from "../../../../server/connectors/errors.ts";
import type { Json } from "./call.ts";
import { listOf, totalOf } from "./v3/map-common.ts";

/** The rows of a page, or "invalid" when it holds fewer than the total it tells asks for. */
export function wholePage(
  answer: { data: Json; meta: Json },
  { page, rows, what }: { page: number; rows: number; what: string }
) {
  const list = listOf(answer.data, what);
  const due = Math.min(rows, totalOf(answer.meta, list) - (page - 1) * rows);
  if (list.length < due)
    throw new ConnectorError("invalid", `BoondManager gave a page of ${what} shorter than it says`);
  return list;
}

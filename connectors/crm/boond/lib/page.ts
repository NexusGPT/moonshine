/* One page of a list, read whole or not at all. BoondManager answers its own page size in silence when it does not take the one
   asked, and a copy that counted pages by the size it asked would then end after a tenth of the list: everybody it did not see would
   be marked as removed. */

import { ConnectorError } from "../../../../server/connectors/errors.ts";
import { asText } from "../../../_lib/outside.ts";
import type { Json } from "./call.ts";
import { listOf } from "./v3/map-common.ts";

/** The rows of a page and the total it tells; "invalid" when it tells none, or holds fewer rows than its total asks for,
    or more: a total too small would end the list as a short page does. */
export function wholePage(
  answer: { data: Json; meta: Json },
  { page, rows, what }: { page: number; rows: number; what: string }
) {
  const list = listOf(answer.data, what);
  const told = asText(answer.meta?.totals?.rows) ?? "";
  /* without it nobody knows whether another page follows */
  if (!/^\d+$/.test(told)) throw new ConnectorError("invalid", `BoondManager gave a page of ${what} without its total`);
  const total = Number(told);
  const due = Math.min(rows, total - (page - 1) * rows);
  if (list.length < due)
    throw new ConnectorError("invalid", `BoondManager gave a page of ${what} shorter than it says`);
  if (list.length && (page - 1) * rows + list.length > total)
    throw new ConnectorError("invalid", `BoondManager gave a page of ${what} longer than it says`);
  return { list, total };
}

/* The needs list (POST /api/v3/crm/needs). state "all": one searchOpportunities call; "open": one per open state, so a
   page holds up to MAX_ROWS of each. Every row read is answered: the next page starts after them. Sorted by creation date, newest first.
   `as` is how the copy reads them instead: more rows a page, another order, the open states of the agency, whole pages only.
   longest: the most needs one of the calls has in all, by which the last page is known. */

import { callCrm } from "../call.ts";
import { MAX_ROWS } from "../constants.ts";
import { OPEN_OPPORTUNITY_STATES } from "./codes.ts";
import { listOf, totalOf } from "./map-common.ts";
import { wholePage } from "../page.ts";
import { toNeedLine } from "./map-need.ts";

export async function readNeeds(
  deps: { execute: import("../call.ts").Execute },
  { state, q, page }: { state: "open" | "all"; q: string | null; page: number },
  as?: { rows: number; sort: string; order: "asc" | "desc"; open: readonly number[] }
) {
  const {
    rows: size,
    sort,
    order,
    open
  } = as ?? {
    rows: MAX_ROWS,
    sort: "creationDate",
    order: "desc",
    open: OPEN_OPPORTUNITY_STATES
  };
  const base = { sort, order, page, maxResults: size, ...(q ? { keywords: q } : {}) };
  const asks = state === "open" ? open.map(s => ({ ...base, opportunityStates: s })) : [base];
  const answers = [];
  for (const input of asks) answers.push(await callCrm(deps, "searchOpportunities", input, size));
  let total = 0,
    longest = 0;
  const needs = [];
  for (const a of answers) {
    const { list: rows, total: all } = as
      ? wholePage(a, { page, rows: size, what: "needs" })
      : { list: listOf(a.data, "needs"), total: totalOf(a.meta, listOf(a.data, "needs")) };
    total += all;
    longest = Math.max(longest, all);
    for (const r of rows) needs.push(toNeedLine(r, a.included));
  }
  needs.sort((x, y) => (y.received ?? "").localeCompare(x.received ?? "") || y.id.localeCompare(x.id));
  return { total, longest, needs };
}

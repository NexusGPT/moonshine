/* Who no search brings back, in words: the team's rules of contact. */
import type { Needs } from "../../../../src/screen-types.ts";
import { answerOf } from "../read-ahead.ts";
import { O01TEAM } from "../screen-team.ts";

/** the wait the settings start with (GET /api/v3/rules/contact), until the Team screen changes it */
function firstWait() {
  const { status, responseText } = answerOf("/api/v3/rules/contact"),
    days = status === 200 ? JSON.parse(responseText || "{}").daysBetweenContacts : null;
  return Number.isInteger(days) ? days : 30;
}
export function leftOut(X: Needs): string[] {
  if (!X.real) return X.groups.find(g => g.id === "rules")?.exc ?? [];
  return [
    "A person at the client, or at another company you do not recruit from",
    `A person a colleague contacted in the last ${O01TEAM.rules().wait ?? firstWait()} days`
  ];
}

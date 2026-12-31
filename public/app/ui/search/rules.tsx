/* Who no search brings back, in words: the team's rules of contact, one quiet line under the fields. */
import "../say/index.ts";
import type { Needs } from "../../../../src/screen-types.ts";
import { answerOf } from "../read-ahead.ts";
import { O01TEAM } from "../screen-team.ts";

/** the wait the settings start with, until the Team screen changes it */
function firstWait(): number {
  const { status, responseText } = answerOf("/api/v3/rules/contact"),
    days = status === 200 ? JSON.parse(responseText || "{}").daysBetweenContacts : null;
  return Number.isInteger(days) ? days : 30;
}

export function leftOut(X: Needs): { short: string; full: string }[] {
  if (!X.real) return (X.groups.find(g => g.id === "rules")?.exc ?? []).map(full => ({ short: full, full }));
  const days = O01TEAM.rules().wait ?? firstWait();
  return [
    { short: "People at the client", full: "A person at the client, or at another company you do not recruit from" },
    { short: `Contacted in ${days} days`, full: `A person a colleague contacted in the last ${days} days` }
  ];
}

export function LeftOut({ X }: { X: Needs }) {
  const rules = leftOut(X);
  if (!rules.length) return null;
  return (
    <p className="sw-rules" data-s-rules="">
      <span data-say="search:left">Always left out</span>
      {rules.map(r => (
        <span key={r.short} className="sw-tag" data-tip={r.full}>
          {r.short}
        </span>
      ))}
    </p>
  );
}

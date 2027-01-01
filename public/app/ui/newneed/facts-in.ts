/* The facts a job text states in so many words, the title without the words that ask for it, and when a search finds nobody. */

export type Said = { contract?: string; onsite?: string; salary?: string };

const CONTRACTS: [RegExp, string][] = [
  [/\b(freelance|self[- ]employed|contractor)\b/i, "Freelance"],
  [/\b(interim|temp(orary)? assignment)\b/i, "Interim"],
  [/\b(fixed[- ]term|fixed contract|temporary contract)\b/i, "Fixed term"],
  [/\b(permanent|open[- ]ended|indefinite)\b/i, "Permanent"]
];

export function factsIn(text: string): Said {
  const out: Said = {},
    contract = CONTRACTS.find(([re]) => re.test(text)),
    days = /\b([1-4]) days? (?:(?:on[- ]site|(?:in|at) (?:the )?office) )?(?:a|per) week\b/i.exec(text),
    pay =
      /\b(?:salary|day rate|daily rate|pay)\b\s*(?:of|:|is|from)?\s*((?:[€£$]\s?)?\d[^.;\n]{0,60}|[€£$]\s?\d[^.;\n]{0,60})/i.exec(
        text
      );
  if (contract) out.contract = contract[1];
  if (days) out.onsite = days[1] === "1" ? "1 day a week" : `${days[1]} days a week`;
  else if (/\b(fully|100%) remote\b/i.test(text)) out.onsite = "Remote";
  if (pay) out.salary = pay[1].trim();
  return out;
}

const ASKING =
  /^(?:(?:we|are|is|looking|search(?:ing)?|seek(?:ing)?|need(?:s|ed)?|hiring|for|a|an|the|our|new|to|hire|wanted)\s+)+/i;
export const titleIn = (said: string) => said.replace(ASKING, "");

/** nobody to find: the people search counted none, and the CRM none either or was not asked */
export const findsNobody = (people: number | null, crm: number | null) => people === 0 && !crm;

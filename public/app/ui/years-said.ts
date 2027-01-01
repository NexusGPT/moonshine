/** how long a person has worked, as written beside them; nothing when it is not known, or 0, which was kept for "not known" */
export function yearsSaid(years: number | null | undefined) {
  if (!years || years < 0) return "";
  return years === 1 ? "1 year" : `${years} years`;
}

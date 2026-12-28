/* Who the side bar says is at work, and the name they go by. */
import type { App } from "../../../../src/screen-types.ts";
import { O01ME } from "../data.ts";
import { initials } from "../people/said.ts";
import { APPWORDS } from "../words.ts";

/** The name of the signed-in person everywhere this page holds it: the side bar, the greeting, a need they make. */
export function callMe(K: Pick<App, "H" | "T">, name: string) {
  Object.assign(O01ME, { name });
  if (K.H) K.H.member = name;
  for (const b of K.T?.members ?? []) if (b.me) Object.assign(b, { n: name, i: initials(name) });
}

/** "Harbour team", whether the team is named "Harbour" or "Harbour team". */
export const teamCalled = (name: string) => (/\bteam$/i.test(name) ? name : `${name} team`);

/** The name and the line under it. Signed in, both come from the sign-in and the team's answer; never a name of the sample. */
export function who(K: Pick<App, "H" | "T">, real: boolean) {
  const M = O01ME,
    role = APPWORDS.role("recruiter");
  if (!M && !real) return { name: K.H.member, sub: `${role} · ${teamCalled(K.T.name)}` };
  return {
    name: String(M?.name || "").trim() || "Signed-in person",
    sub: M?.team ? `${M.role || role} · ${teamCalled(M.team)}` : M?.role ? `${M.role} · No team yet` : "No team yet"
  };
}

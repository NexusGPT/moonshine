/* What the signed-in person changes of their own account: the name they go by and, with the app's own sign-in, the password. */
import type { App } from "../../../../src/screen-types.ts";
import { O01ME } from "../data.ts";
import { initials } from "../people/said.ts";
import { data } from "../search/state.ts";
import { APPBOOT } from "../store.ts";
import { O01TLIST } from "../team-list.ts";
import { callMe } from "./who.ts";

/** Whether the password is this app's own; another sign-in keeps its own. */
export const ownPassword = () => APPBOOT?.app?.connectors?.["sign-in"]?.name === "local";

/** Saves the person's name. Answers null, or the refusal in words. */
export async function saveName(K: App, name: string) {
  const old = O01ME.name,
    refused = await O01TLIST.rename("change-name", name);
  if (refused) return refused;
  Object.assign(O01ME, { named: true });
  callMe(K, name);
  /* a need keeps its owner by name (need-owner.ts): theirs go with them */
  const X = data(K),
    theirs = X.needs.flatMap(n => n.own ?? []).filter(o => o.n === old);
  for (const o of theirs) Object.assign(o, { n: name, i: initials(name) });
  if (theirs.length) X.save("needs");
  K.redraw();
  return null;
}

const REFUSED: { [code: string]: string } = {
  INVALID_PASSWORD: "The current password is wrong.",
  PASSWORD_TOO_SHORT: "The new password needs at least 10 characters.",
  PASSWORD_TOO_LONG: "The new password can have 128 characters at most."
};
/** Saves a new password and signs the person out everywhere else. Answers null, or the refusal in words. */
export async function savePassword(currentPassword: string, newPassword: string) {
  const r = await fetch("/api/auth/change-password", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: true })
  }).catch(() => null);
  if (r?.ok) return null;
  if (r?.status === 429) return "Too many tries. Wait a minute, then try again.";
  const why = await r?.json().catch(() => null);
  return REFUSED[why?.code] ?? "The password did not change. Try again.";
}

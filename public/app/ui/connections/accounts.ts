/* The team's accounts: the members (GET /api/screens/team) with the two states of each one's accounts
   (GET /api/v3/connections/team-accounts: nothing else of another person), and the team's daily limits (the rules of contact
   the Team screen keeps in x.team). */
import { APP } from "../../_kit/app.ts";
import { CONN, type Body, type MemberAccounts, type TeamLine } from "../screen-connections.ts";
import { AppStore } from "../store.ts";
import { APPSERVICE } from "../words.ts";

const { OFFLINE, getJson, redraw } = CONN;
export const TEAM: {
  members: TeamLine[] | null;
  viewer: string;
  acc: { [id: string]: MemberAccounts };
  failed: boolean;
} = { members: null, viewer: "", acc: {}, failed: false };

/* SAMPLE: the invented team, each with both accounts */
const sampleTeam = (): typeof TEAM => {
  const { members } = APP.T;
  return {
    members: members.map((b, i) => ({ memberId: String(i), name: b.n, access: "active" })),
    viewer: String(members.findIndex(b => b.me)),
    acc: Object.fromEntries(members.map((_, i) => [i, { network: true, email: true }])),
    failed: false
  };
};
let asked = false;
export async function readTeam(again = false) {
  if (asked && !again) return;
  asked = true;
  if (OFFLINE) {
    Object.assign(TEAM, sampleTeam());
    return redraw();
  }
  const no = (what: string) => (e: unknown) => {
    console.info(`[app connections] ${what}: ${e}`);
    return null;
  };
  const [team, acc]: (Body | null)[] = await Promise.all([
    getJson("/api/screens/team").catch(no("team")),
    getJson("/api/v3/connections/team-accounts").catch(no("team accounts"))
  ]);
  TEAM.members = team?.data?.members || [];
  TEAM.viewer = String(team?.data?.viewer?.memberId ?? "");
  TEAM.acc = acc?.members || {};
  TEAM.failed = !team?.data;
  redraw();
}

export const idOf = (m: TeamLine) => String(m.memberId ?? m.id);
export const accountsOf = (m: TeamLine) => TEAM.acc[idOf(m)] || { network: false, email: false };
export const isMe = (m: TeamLine) => TEAM.viewer !== "" && TEAM.viewer === idOf(m);
export const signedIn = (m: TeamLine) => m.access === "active";
export const waits = (m: TeamLine) =>
  !signedIn(m) || !accountsOf(m).network || (APPSERVICE.mails && !accountsOf(m).email);

const LIMITS = [
  ["inv", "Invitations"],
  ["msg", "Messages"],
  ["inm", "Paid messages"],
  ["mail", "E-mails"]
];
/** the limits a day that hold for each member */
export function limits(): { name: string; n: number }[] {
  if (OFFLINE) return [];
  const doc = AppStore.get("x.team", (): { rules?: { lim?: { [limit: string]: number } } } => ({}), 1),
    lim = doc?.rules?.lim || {};
  return LIMITS.filter(([k]) => Number.isFinite(+lim[k])).map(([k, name]) => ({ name, n: +lim[k] }));
}

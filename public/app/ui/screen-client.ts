/* The page of one client (view o01-client), opened by the address "client=<name or id>"; "tab=" names the open tab. client/client.tsx draws
   it, client/page.ts holds the state. */
import { esc, key } from "./client/page.ts";
import { shared } from "./shared.ts";

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-client"] = {
    title: "Client",
    icon: "building-2",
    states: [["loaded", "Loaded"]],
    view: () => import("./client/client.tsx"),
    esc,
    key
  };
}

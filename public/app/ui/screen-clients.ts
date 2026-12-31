/* The Clients screen (view o01-clients): every client of the CRM copy, as cards or as a table. clients/clients.tsx draws it; the
   lines and the columns are in clients/list.ts. */
import { esc, key } from "./clients/list.ts";
import { shared } from "./shared.ts";

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-clients"] = {
    title: "Clients",
    icon: "building-2",
    nav: "o01-clients",
    states: [
      ["loaded", "All clients"],
      ["panel", "A client beside the list"],
      ["find", "A find with a filter"],
      ["empty", "Before the first copy"]
    ],
    view: () => import("./clients/clients.tsx"),
    esc,
    key
  };
}

/* A person inside the open need (view o01-profile): the same panel and page as above the needs (person/person.tsx), with the need
   around it. J and K walk the people of the need, Escape goes back to them.
   Address: view=o01-profile&state=<loaded|evidence|messages|crm|notes|next>&p=<id of the person, or their place in the list>. */
import { APP } from "../_kit/app.ts";
import { data } from "./people/members.ts";
import { PAGE } from "./person/hook.ts";
import { esc } from "./person/state.ts";
import { shared } from "./shared.ts";

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  window.addEventListener("app:readings", () => {
    if (document.body.dataset.cur === "o01-profile") APP.redraw();
  });
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-profile"] = {
    title: "Person",
    icon: "user",
    nav: "o01-need",
    states: [
      ["loaded", "The full profile"],
      ["evidence", "A criterion picked, its passages marked"],
      ["messages", "Messages"],
      ["crm", "A person already in the CRM"],
      ["notes", "Notes"],
      ["next", "The next person"]
    ],
    view: () => import("./person/person.tsx"),
    esc: K => {
      data(K);
      return esc(K);
    },
    key: (k, e, K) => PAGE.key?.(K, k, e)
  };
}

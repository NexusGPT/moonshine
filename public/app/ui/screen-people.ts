/* The People screen (view o01-people): everyone the CRM and the searches hold. people/people.tsx draws it; the state and the rules are in the
   files beside it. In the sample, who is in which other need, the sources and the CRM records are invented values (people/members.ts). */
import { near } from "./dom.ts";
import { joinAdded, openNew } from "./people/actions.ts";
import { ms, shown } from "./people/members.ts";
import { esc, key, sampleState } from "./people/state.ts";
import { shared } from "./shared.ts";

/** What other screens ask of People: the open needs of a person. */
export const O01PEOPLE = { ms };

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  sampleState();
  joinAdded();
  /* "Add a person", in the head of the page and on the phone's menu */
  document.addEventListener("click", e => {
    const b = near(e, "[data-pp-new]");
    if (b && shown()) openNew(b.dataset.ppNew ?? "hand");
  });
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-people"] = {
    title: "People",
    icon: "users",
    nav: "o01-people",
    states: [
      ["loaded", "Every person"],
      ["filter", "One need and one client"],
      ["search", "A search with its filters"],
      ["group", "Grouped by need"],
      ["person", "A person beside the list"],
      ["ticked", "Three people ticked"],
      ["add-need", "Add the ticked to a need"],
      ["duplicates", "Merge two records"],
      ["removed", "Removed people"],
      ["empty", "No one matches"]
    ],
    view: () => import("./people/people.tsx"),
    esc,
    key
  };
}

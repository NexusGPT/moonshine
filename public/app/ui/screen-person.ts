/* The page of a person, above the needs (view o01-person). person/person.tsx draws it; the state and the rules are in the files beside it.
   Address: view=o01-person&state=<loaded|open|conversations|none|missing>&p=<id of the person, or their place in the list>.
   A signed-in person sees what the app and the copy of the CRM hold. The sample invents, and says so ("sample"), the CRM record, the
   messages, the team's earlier notes, the days of the activity and the score in a need whose criteria are not in the app. */
import { PAGE } from "./person/hook.ts";
import { esc } from "./person/state.ts";
import { shared } from "./shared.ts";

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-person"] = {
    title: "Person",
    icon: "user",
    nav: "o01-people",
    states: [
      ["loaded", "Two needs, cards folded"],
      ["open", "One need's score unfolded"],
      ["conversations", "Conversations"],
      ["none", "A person in no need"],
      ["missing", "A person not found"]
    ],
    view: () => import("./person/person.tsx"),
    esc,
    key: (k, e, K) => PAGE.key?.(K, k, e)
  };
}

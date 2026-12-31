/* New need (view o01-newneed): one page from the button "New need" to a need that searches. newneed/newneed.tsx draws it; what it holds is
   in newneed/state.ts. */
import { close, W } from "./criteria/window.ts";
import { add, undo } from "./newneed/list.ts";
import { LOADED, S, set } from "./newneed/state.ts";
import { shared } from "./shared.ts";

/* an address that names a client or a CRM request opens the page with it chosen, the request being read. The names leave the address,
   so a reload gives back the draft */
function named() {
  const at = new URL(location.href),
    client = at.searchParams.get("client"),
    request = at.searchParams.get("request");
  if (at.searchParams.get("view") !== "o01-newneed" || !(client || request)) return;
  shared.O01NNPICK = request ? { id: request } : { client: client ?? "" };
  at.searchParams.delete("client");
  at.searchParams.delete("request");
  history.replaceState(history.state, "", at);
  LOADED.here = false;
}

/** What this file does when the page loads: main.ts calls it once, in the page's order. */
export function start() {
  LOADED.here = new URL(location.href).searchParams.get("view") === "o01-newneed";
  named();
  shared.SCREENS = shared.SCREENS || {};
  shared.SCREENS["o01-newneed"] = {
    title: "New need",
    icon: "briefcase",
    nav: "o01-needs",
    states: [["start", "New need"]],
    view: () => import("./newneed/newneed.tsx"),
    key(k: string) {
      /* the keys of the assessment window */
      if (!document.querySelector('[data-nn-door="assess"]')) return;
      if (k === "n") add();
      else if (k === "z" && S.undo) undo();
      else return;
      return true;
    },
    /* the page hears Escape before a dialog does */
    esc() {
      if (W.on) close();
      else if (S.tw?.diff) set({ tw: null });
      else return false;
      return true;
    }
  };
}

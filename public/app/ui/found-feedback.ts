/* The people search is told whether someone it found fits, when it wants to know (boot.ts app.search.feedback): its next pages look
   for more like the ones who do. With the yes or no goes the reason the recruiter gave (reason.ts), so the search learns the agency's
   taste; the search keeps it for this agency's own searches. Said once, waited for by nobody: a failure changes nothing here. */
import type { App, Person } from "../../../src/screen-types.ts";
import { per } from "./searches/base.ts";
import { AppStore } from "./store.ts";
import { APPSERVICE } from "./words.ts";

/** the longest reason the search takes */
export const NOTE_MAX = 1000;
const idOf = (p: Pick<Person, "id"> | null | undefined) => String(p?.id ?? "").replace(/^pdl-/, "");
/* The reason last given for each person, with the answer it went with. A yes or no told later goes with it while it is the same
   answer: the search keeps only the newest of what it is told, so a word sent without it would take it away. */
const said = new Map<string, { fits: boolean; note: string }>();

/** The search is told about these people: by the id it knows them by. */
function tell(ids: string[], fits: boolean | null) {
  if (fits === null) for (const id of ids) said.delete(id);
  if (!APPSERVICE.searchFeedback || AppStore.off || !ids.length) return;
  for (let i = 0; i < ids.length; i += 100) {
    const some = ids.slice(i, i + 100),
      notes = Object.fromEntries(
        some.flatMap(id => {
          const r = said.get(id);
          return r && r.fits === fits ? [[id, r.note]] : [];
        })
      );
    fetch("/api/v3/people-search/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: some, fits, ...(Object.keys(notes).length ? { notes } : {}) })
    }).catch(e => console.info(`[app search] feedback: ${e}`));
  }
}

/** @param places the people as the screens number them (searches/base.ts per)
    @param fits null takes back what was said */
export const tellFits = (K: App, places: number[], fits: boolean | null) =>
  tell(places.map(i => idOf(per(K, i))).filter(Boolean), fits);

/** A person was selected or skipped with a reason: the search is told the answer and the reason, now and with each later same
    answer. The person may be one of a search's list, whom the page does not number yet: they are told by their id. */
export function tellReason(p: Pick<Person, "id">, fits: boolean, note: string) {
  const id = idOf(p),
    text = note.trim().slice(0, NOTE_MAX);
  if (!id || !text) return;
  said.set(id, { fits, note: text });
  tell([id], fits);
}

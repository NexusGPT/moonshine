/* The picture a people search gives of a person. It is shown, and never kept with the person (server/connectors/contracts/people-search.ts):
   this page holds the addresses it was told, and asks a run that is still kept on the server for those it was not. Asking costs nothing. */
type Faced = { id?: unknown; picture?: string | null; runId?: string | null };
const told = new Map<string, string>(),
  asked = new Set<string>();

const https = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/i.test(v) ? v : "");

/** a search told the picture of this person */
export function saw(id: unknown, picture: unknown) {
  const url = https(picture);
  if (id && url) told.set(String(id), url);
}
/** the address of their picture; "" when nobody told one */
export const faceOf = (p: Faced) => p.picture || told.get(String(p.id)) || "";

/** The letters already drawn get their picture in place: no screen is drawn again for it. */
function lay(ids: Iterable<string>) {
  for (const id of ids)
    for (const av of document.querySelectorAll(`.av[data-face="${CSS.escape(id)}"]`)) {
      const img = new Image();
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.dataset.over = "";
      img.src = told.get(id) ?? "";
      av.removeAttribute("data-face");
      av.append(img);
    }
}

async function ask(run: string) {
  try {
    const answer = await fetch(`/api/v3/people-search/run/${encodeURIComponent(run)}?from=0&count=1000`);
    if (!answer.ok) return;
    const { people } = await answer.json();
    if (!Array.isArray(people)) return;
    for (const x of people) saw(`pdl-${x?.id}`, x?.picture);
    lay(people.map(x => `pdl-${x?.id}`).filter(id => told.has(id)));
  } catch {
    /* no answer: their letters stay, and the next drawing asks again */
    asked.delete(run);
  }
}

let wanted = new Set<string>();
/** True when their letters are drawn and the run they came from may know their picture: it is asked once for a page, which costs nothing. */
export function wanting(p: Faced): boolean {
  const run = p.runId ? String(p.runId) : "";
  if (!run || !p.id || faceOf(p)) return false;
  if (asked.has(run)) return true;
  if (!wanted.size)
    setTimeout(() => {
      const all = wanted;
      wanted = new Set();
      for (const r of all) {
        asked.add(r);
        ask(r);
      }
    });
  wanted.add(run);
  return true;
}

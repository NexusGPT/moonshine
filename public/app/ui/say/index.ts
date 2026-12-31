/* The explained words of the screens: an element with data-say="<page>:<word>" opens its card. The words and pictures of a page are
   in say/<page>.ts and load with the first card of that page. A page that marks words imports this file. */
import { watchSay } from "../../_kit/react/say/say.ts";

/** one explained word: what it is, how it is counted, and a picture that plays once; `n` is the figure on the marked element */
export type Word = { title: string; text: string; pic: string | ((n: number) => string) };
export type Words = { [id: string]: Word };

const PAGES: { [page: string]: () => Promise<{ words: Words }> } = {
  clients: () => import("./clients.ts"),
  connections: () => import("./connections.ts"),
  inbox: () => import("./inbox.ts"),
  need: () => import("./need.ts"),
  needs: () => import("./needs.ts"),
  newneed: () => import("./newneed.ts"),
  people: () => import("./people.ts"),
  person: () => import("./person.ts"),
  search: () => import("./search.ts"),
  searches: () => import("./searches.ts"),
  sequences: () => import("./sequences.ts"),
  table: () => import("./table.ts"),
  team: () => import("./team.ts")
};

watchSay("[data-say]", async el => {
  const [page, id] = (el.getAttribute("data-say") ?? "").split(":"),
    word = (await PAGES[page]?.())?.words[id];
  if (!word) return null;
  const { bodyOf } = await import("./body.tsx");
  return bodyOf(word, el);
});

/* What the panel keeps between two people: the tab a person reads stays open on the next one. */
import type { TabId } from "./tabs.tsx";
export const PANEL: { tab: TabId; done: boolean } = { tab: "overview", done: false };
export const OUT = 220;

/** what is said of a verdict, and after the last one of the list that nobody is left */
export function lastOfList(words: string) {
  const done = PANEL.done;
  PANEL.done = false;
  return done ? `${words}. Nobody is left to judge in this list` : words;
}

/* The companies to pick for "Companies you do not recruit from": those of the CRM that hold the typed words, whatever the CRM, and the typed
   name itself, for a company no CRM holds. Nothing is ruled out before somebody picks it: CRMs do not agree on what a client is. */
import type { SearchableItem } from "@astryxdesign/core/Typeahead";
import { NO_CLIENT } from "../../../../src/at-client.ts";
import { O01COPY } from "../copy.ts";
import { fold } from "../fold.ts";

export type Company = SearchableItem<{ name: string }> & { auxiliaryData: { name: string } };
const MOST = 8;

/** listed: the names on the list already, which are not offered */
export async function companiesFor(words: string, listed: readonly string[]): Promise<Company[]> {
  const typed = words.trim();
  if (!typed || fold(typed) === fold(NO_CLIENT)) return [];
  const a = await O01COPY.clients({ q: typed, limit: MOST }, "not-recruited").catch(() => null),
    inCrm: { name?: string | null }[] = a?.clients ?? [],
    has = new Set(listed.map(fold)),
    named = new Map<string, string>();
  for (const { name } of inCrm) {
    const key = fold(name).trim();
    if (key && !has.has(key) && !named.has(key)) named.set(key, String(name).trim());
  }
  const company = (name: string, label: string): Company => ({ id: label, label, auxiliaryData: { name } });
  return [
    ...[...named.values()].map(name => company(name, name)),
    ...(named.has(fold(typed)) || has.has(fold(typed)) ? [] : [company(typed, `Add "${typed}"`)])
  ];
}

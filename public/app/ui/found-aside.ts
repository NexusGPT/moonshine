/* The stored people this page shows in no list: a found person whose own record it does not hold, a second line of one person, and the
   sample's people under another CRM. Each is written back as it was read at every save of "data", never dropped. */
import type { Person } from "../../../src/screen-types.ts";

/** the list of people is written with the ones kept aside at its end */
export const writeBack = (people: Person[], ...aside: Person[][]) =>
  Object.defineProperty(people, "toJSON", { value: () => [...people, ...aside.flat()] });

/** A merge with what a colleague saved puts every stored line in the list: the ones of no record here are kept aside again, each once. */
export function setAside(people: Person[], found: Person[], sample: Person[]) {
  const held = new Set(people.filter(p => Object.hasOwn(p, "toJSON")).map(p => p.id)),
    others = new Set(sample.map(p => p.id));
  for (let i = people.length - 1; i >= 0; i--) {
    const p = people[i],
      line = p.xf && !Object.hasOwn(p, "toJSON");
    if (!line && !others.has(p.id)) continue;
    people.splice(i, 1);
    if (!line || held.has(p.id)) continue;
    const at = found.findIndex(x => x.id === p.id);
    found.splice(at < 0 ? found.length : at, at < 0 ? 0 : 1, p);
  }
}

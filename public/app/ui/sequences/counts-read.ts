/* The counts of the steps as they were last read, and whether the last read failed. A read that failed is said on the screen, is
   asked again by itself (after 5 s, then twice as long, at most a minute) and at once by "Try again"; the counts read before stay. */
import type { Counts } from "./funnel.ts";

type Read = { stamp: string; from: string; counts: Counts | null; lost: boolean; tries: number; again: boolean };
/** the counts since `from`; null: keep those there are; it throws when they could not be read */
type Ask = (from: string) => Promise<Counts | null>;

export function countsStore(ask: Ask, wait: (run: () => void, ms: number) => void = (run, ms) => setTimeout(run, ms)) {
  const reads = new Map<string, Read>(),
    watch = new Set<() => void>();
  let turn = 0;
  const tell = () => {
    turn += 1;
    for (const f of watch) f();
  };
  async function read(had: Read) {
    try {
      const counts = await ask(had.from);
      if (counts) had.counts = counts;
      Object.assign(had, { lost: false, tries: 0 });
    } catch {
      had.lost = true;
      if (!had.again) {
        had.again = true;
        wait(
          () => {
            had.again = false;
            if (had.lost) void read(had);
          },
          Math.min(60_000, 5000 * 2 ** had.tries++)
        );
      }
    }
    tell();
  }
  return {
    /** asks for the counts of `key` when `stamp` says the records changed */
    want(key: string, stamp: string, from: string) {
      const had = reads.get(key) ?? { stamp: "", from, counts: null, lost: false, tries: 0, again: false };
      if (reads.has(key) && had.stamp === stamp) return;
      reads.set(key, Object.assign(had, { stamp, from }));
      void read(had);
    },
    counts: (key: string) => reads.get(key)?.counts ?? null,
    lost: () => [...reads.values()].some(r => r.lost),
    async again() {
      await Promise.all([...reads.values()].filter(r => r.lost).map(read));
    },
    subscribe(f: () => void) {
      watch.add(f);
      return () => void watch.delete(f);
    },
    turn: () => turn
  };
}

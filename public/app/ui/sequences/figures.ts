/* The counts of each step as the server answers them (GET sequences/figures): what left for real, what was a practice run,
   who replied after it and whom the messaging service read as interested. Every count of this screen comes from here, read
   again when the records change (counts-read.ts); what is on screen stays while the next answer is read. */

import { useEffect, useSyncExternalStore } from "react";
import type { Figures } from "../../../../src/contracts/sequence-queue.ts";
import type { App } from "../../../../src/screen-types.ts";
import { SEQ } from "../screen-sequences.ts";
import { AppStore } from "../store.ts";
import { flushed } from "../store-flush.ts";
import { countsStore } from "./counts-read.ts";
import type { Counts, Reads } from "./funnel.ts";
import { countsHere } from "./funnel.ts";
import { askReal } from "./real.ts";

async function ask(from: string): Promise<Counts> {
  await flushed(AppStore);
  const r = await askReal(AppStore, () =>
    fetch(`/api/v3/sequences/figures${from ? `?from=${from}` : ""}`, { credentials: "same-origin" })
  );
  /* a trial page counts its own documents: the server reads the real ones only */
  if (!r) return countsHere(SEQ.Q.seqs ?? [], SEQ.Q.D.runs, from);
  if (!r.ok) throw new Error(`figures: ${r.status}`);
  const said: Figures = await r.json();
  return new Map(said.sequences.map(s => [s.id, s.steps]));
}
const store = countsStore(ask);

/** the counts since the day `days` back (0: all of it); `stamp` says when the records changed */
export function useFigures(days: number, stamp: string): Counts | null {
  const key = String(days);
  useSyncExternalStore(store.subscribe, store.turn);
  useEffect(() => {
    store.want(key, stamp, days ? new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10) : "");
  }, [key, stamp, days]);
  return store.counts(key);
}
/** whether the last read of some counts failed */
export const useCountsLost = () => useSyncExternalStore(store.subscribe, store.lost);
export const readCountsAgain = () => void store.again();

/** what changes when a record does, so that the counts are read again */
export const stampOf = () =>
  `${Object.values(SEQ.Q.D.runs).reduce((a, r) => a + JSON.stringify(r).length, 0)}.${(SEQ.Q.seqs ?? []).length}`;

/** what the counting of people reads of the screen */
export const readsOf = (K: App): Reads => ({
  people: s => SEQ.people(K, s),
  runOf: (s, p) => SEQ.runOf(K, s, p),
  ran: s => !!SEQ.ran(s),
  replied: s => SEQ.replied(s),
  interviewed: p => SEQ.interviewed(K, p)
});

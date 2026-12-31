/* The queue and the figures are read from, and act on, the real documents only (server/app/routes/v3/sequence-queue.ts reads no
   scope). A trial page (?store=<name>) and a page with nothing saved (?nostore=1) therefore never ask them. */
export type Kept = { off?: boolean; scope?: string };
export const awayFromReal = (store: Kept) => Boolean(store.off || store.scope);
/** the answer of the real routes, or null where this page may not ask them */
export async function askReal(store: Kept, ask: () => Promise<Response>): Promise<Response | null> {
  return awayFromReal(store) ? null : ask();
}

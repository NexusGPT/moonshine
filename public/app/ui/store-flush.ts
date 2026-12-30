/* What AppStore.flush() answers: saved, or why the write did not land. store.ts keeps the write loop. */
export type FlushFailReason = "signed-out" | "refused" | "older" | "offline";
export type FlushResult = { ok: true } | { ok: false; reason: FlushFailReason; line: string };
export type FlushSnap = {
  older: boolean;
  signedOut: boolean;
  refused: string;
  dirty: number;
  lastError: string | null;
  olderLine: string;
  brand: string;
};
export function nowSnap(
  older: boolean,
  signedOut: boolean,
  refused: string,
  dirty: number,
  lastError: string | null,
  olderLine: string,
  brand: { name?: string } | null | undefined
): FlushSnap {
  return { older, signedOut, refused, dirty, lastError, olderLine, brand: brand?.name || "The app" };
}
export function resultNow(s: FlushSnap): FlushResult {
  if (s.older) return { ok: false, reason: "older", line: s.olderLine };
  if (s.signedOut)
    return {
      ok: false,
      reason: "signed-out",
      line: "You are signed out, so your last change is not saved. Sign in to save it."
    };
  if (s.refused) return { ok: false, reason: "refused", line: s.refused };
  if (s.dirty || s.lastError)
    return { ok: false, reason: "offline", line: "Not saved yet. " + (s.brand || "The app") + " tries again." };
  return { ok: true };
}
export function takeWaiters(waiters: ((r: FlushResult) => void)[], result: FlushResult): void {
  for (const f of waiters.splice(0)) f(result);
}
/** Settles flush waiters after a failed write. True when the store should try again in 5 s. */
export function afterFail(signedOut: boolean, waiters: ((r: FlushResult) => void)[], result: FlushResult): boolean {
  takeWaiters(waiters, result);
  return !signedOut;
}

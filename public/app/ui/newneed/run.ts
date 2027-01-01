/* The first run of the search of the need just made. It starts at once when that was asked, and one the page was left before it answered is
   read again; its people join the need a page at a time, as they are read. In the sample nothing is asked. */
import type { App, Need, Needs, Person, Search, ServicePerson } from "../../../../src/screen-types.ts";
import type { RunAnswer } from "../../../../src/screen-types-answers.ts";
import { APP } from "../../_kit/app.ts";
import { O01X } from "../data.ts";
import { addKnown, foundIds } from "../known.ts";
import { notReady } from "../not-connected.ts";
import { O01NEEDADD } from "../screen-searches.ts";
import { HELD } from "../searches/base.ts";
import { boughtFor, keepOnce } from "../searches/need-add.ts";
import { pdlPerson } from "../searches/person.ts";
import { missOfRun, rnRun, ruledCount, runRecord } from "../searches/why.ts";
import { AppStore } from "../store.ts";
import { flushed } from "../store-flush.ts";
import { bodyOf } from "./counts.ts";
import { draftFields } from "./draft-search.ts";
import { again, asked, keepMade, real, S, shown } from "./state.ts";
import type { FirstRun } from "./types.ts";

/** a run is being read by this page: a redraw meanwhile reads it no second time */
let back = false;
/** the need whose first search is read by this page now, since when, and for how many people at most */
let going: { need: Need; since: number; most: number } | null = null;
export const readingOf = (n: Need) => (going?.need === n ? going : null);
/** people of the first run of a need are on their way: it is read now, or it found some who are not written into the need yet */
export const peopleComing = (n: Need, searches: Search[]) =>
  !!readingOf(n) || searches.some(s => s.runId && +s.found > 0 && !s.runIn && String(s.runKey || "").startsWith("nn-"));
/** the search whose run did not answer this page: a redraw does not ask it again */
let silent: Search | undefined;
const SILENT = "The people search did not answer";
/** the server refused to start the run: nothing of it can be read later */
class Refused extends Error {}
export const made = (X: Needs): Search | undefined => (S.madeAt == null ? undefined : X.searches[S.madeAt]);

async function ask(route: string, body?: object): Promise<RunAnswer & { runId: string }> {
  const r = await fetch(`/api/v3/people-search/run${route}`, {
      credentials: "same-origin",
      ...(body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {})
    }),
    a = await r.json().catch(() => null);
  /* 409 and the server's own faults: the run may be read there */
  if (!r.ok || !a?.runId)
    throw new (r.status >= 400 && r.status < 500 && r.status !== 409 ? Refused : Error)(a?.error?.message || SILENT);
  return a;
}
const errorOf = (e: unknown) => (e instanceof Error && e.message ? e.message : SILENT);
const said = (e: RunAnswer["error"]) => (e ? (typeof e === "string" ? e : e.message || SILENT) : null);

/** Searches holds each search as it was when its list was made: made again, it has the run, its state and no key left to send */
const relist = () => {
  if (HELD.m) HELD.m.n = -1;
};
const stateOf = (s: Search, status: string | undefined) =>
  status === "failed"
    ? "Failed"
    : status === "stopped"
      ? "Stopped"
      : status !== "done"
        ? "Running"
        : s.f && s.f.rep !== "once"
          ? "Scheduled"
          : "Done";
/** what a run answered, kept with its search: the Searches screen goes on from it */
export function noteRun(X: Needs, s: Search, a: RunAnswer & { runId: string }) {
  const people = (a.people ?? []).filter(Boolean);
  Object.assign(s, {
    runId: a.runId,
    run: runRecord(a.runId, { ...a.progress, status: a.status, ...rnRun(a) }, a.line),
    state: stateOf(s, a.status),
    found: a.progress?.taken ?? people.length,
    last: a.at || new Date().toISOString()
  });
  /* a run that failed says why, after a reload too, as every other run does; one that stopped for credits is said on the need */
  const why = missOfRun(a);
  if (why) s.pdlMiss = why;
  else if (s.pdlMiss?.t === "credits" || s.pdlMiss?.t === "run") delete s.pdlMiss;
  relist();
  X.save("searches");
  return people;
}
/** the server did not start the run: the search says so, and "Run now" asks with a key of its own */
export function noteRefused(X: Needs, s: Search, why: string) {
  Object.assign(s, {
    state: "Failed",
    runKey: "",
    pdlMiss: { t: "error", msg: why.replace(/[.\s]+$/, "") }
  });
  relist();
  X.save("searches");
}
/** what a run is told of its need: whom the agency found before is not paid for, and whom the team's rules keep out does not join */
const ofNeed = (n: Need) => ({ needId: n.uid, exclude: [...new Set([...foundIds(n), ...boughtFor(n)])] });
/** the answers of a run, page by page: a request reads one. A run that waits, or that another request reads, goes on at the server */
export async function* pages(a: Awaited<ReturnType<typeof ask>>) {
  yield a;
  while (a.status === "running" && !a.waiting) {
    const next = await ask("", { runId: a.runId });
    if (next.at === a.at) return;
    a = next;
    yield a;
  }
}
/** how the first search stands after an answer: a run that waits is not being read */
const standOf = (a: RunAnswer, found: number): FirstRun => ({
  ...{ busy: false, source: a.source || "", found, err: said(a.error), ruled: ruledCount(a.progress) },
  ...(a.status === "running" ? (a.waiting ? { left: true } : { reading: true }) : {})
});
/** the pages ended: a run this page still read goes on at the server */
const ended = ({ reading, ...run }: FirstRun): FirstRun => (reading ? { ...run, left: true } : run);
/** the people of one answer join the need; false when they are not saved */
async function join(K: App, X: Needs, n: Need, s: Search, at: number, people: ServicePerson[]) {
  const all = (await Promise.all(people.map(p => person(K, X, p, s.name, s.runId)))).filter(p => p !== null);
  if (all.length) O01NEEDADD(n, all, { search: s.name, s: 0, sx: at, run: s.runId });
  const wrote = await flushed(AppStore);
  if (shown() || (all.length && document.body.dataset.cur === "o01-need")) APP.redraw();
  return wrote.ok;
}
/** every page is with the need: the search is marked, so its people join once. People who are not saved join again after a reload */
function joined(X: Needs, s: Search, kept: boolean) {
  if (!kept) {
    silent = s;
    return;
  }
  s.runIn = true;
  X.save("searches");
}
/** the search asks for nobody yet, by no place either: a people search refuses it */
export const asksNothing = () =>
  Object.values(bodyOf(draftFields(), S.madeAt, S.place || "").criteria).every(v =>
    v && typeof v === "object" ? !Object.keys(v).length : !v
  );
/** whether creating the need runs its first search at once: now, for somebody, on a people search that is ready */
export const runsFirst = (off = notReady("people-search")) =>
  S.first === "now" && S.src.has("LinkedIn") && !off && !asksNothing();
export async function firstRun(K: App, n: Need) {
  const X = O01X,
    at = S.madeAt,
    s = made(X);
  if (!real() || at == null || !s) return;
  if (!runsFirst()) {
    await addKnown(K, X, n);
    return again();
  }
  const same = asked(),
    { criteria } = bodyOf(draftFields(), at, S.place || "");
  S.frun = { busy: true, source: "", found: 0, err: null };
  Object.assign(s, {
    runKey: `nn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    runCrit: criteria
  });
  X.save("searches");
  going = { need: n, since: Date.now(), most: Number(s.max) || 25 };
  /* the answer can take half a minute */
  again();
  let done = S.frun,
    kept = true;
  back = true;
  try {
    /* first, so that nobody the agency knows is paid for */
    await addKnown(K, X, n);
    again();
    for await (const a of pages(await ask("", { criteria, max: s.max, key: s.runKey, ...ofNeed(n) }))) {
      const people = noteRun(X, s, a);
      done = standOf(a, s.found);
      if (same()) S.frun = done;
      kept = (await join(K, X, n, s, at, people)) && kept;
    }
    joined(X, s, kept);
  } catch (e) {
    if (e instanceof Refused) noteRefused(X, s, errorOf(e));
    done = done.busy ? { busy: false, source: "", found: 0, err: errorOf(e) } : { ...done, err: errorOf(e) };
  }
  done = ended(done);
  back = false;
  going = null;
  if (document.body.dataset.cur === "o01-need") APP.redraw();
  /* another need may have been started meanwhile: the people joined this one all the same */
  if (!same()) return;
  S.frun = done;
  keepMade();
  again();
}
/** A page loaded again while the first run of a need was being read reads it on: by its id, else by the key it was started with, which
    starts no second one. The page of the need calls this when it draws a need; it does nothing when there is no such run. */
export async function resumeFirstRun(K: App, n: Need) {
  const X = O01X,
    need = X.needs.indexOf(n),
    at = X.searches.findIndex(x => x?.need === need && !x.runIn && String(x.runKey || "").startsWith("nn-")),
    s: Search | undefined = X.searches[at];
  if (!real() || !s || s === silent || back) return;
  back = true;
  going = { need: n, since: Date.parse(s.run?.at ?? "") || Date.now(), most: Number(s.max) || 25 };
  APP.redraw();
  try {
    /* not started as far as this page knows: whom the agency knows comes first, as in firstRun */
    if (!s.runId) await addKnown(K, X, n);
    const first = s.runId
      ? await ask(`/${encodeURIComponent(s.runId)}`)
      : await ask("", { criteria: s.runCrit, max: s.max, key: s.runKey, ...ofNeed(n) });
    let kept = true;
    for await (const a of pages(first)) kept = (await join(K, X, n, s, at, noteRun(X, s, a))) && kept;
    joined(X, s, kept);
  } catch (e) {
    /* the need's own page shows its search, with "Run now" */
    if (e instanceof Refused) noteRefused(X, s, errorOf(e));
    silent = s;
  }
  back = false;
  going = null;
  APP.redraw();
}

/** a person the page holds already is that person; anyone else is kept as a found record, the same one the Searches page keeps */
export async function person(
  K: App,
  X: Needs,
  p: ServicePerson,
  search: string,
  runId?: string | null
): Promise<Person | null> {
  if (p?.id == null) return null;
  /* the run is kept with the found record: "Get full info" asks that run */
  return keepOnce(K, X, { ...pdlPerson(p, String(p.id)), runId: runId ?? undefined }, { search }).catch(() => null);
}

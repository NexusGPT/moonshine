import type { App, RunAnswer, SearchRec, ServicePerson } from "../../../../src/screen-types.ts";
import { tellStop } from "../screen-search-read.ts";
import { closed } from "../search-asked.ts";
import { again, clock, noPDL, PDL, R, shown, str, svcId } from "./base.ts";
import { decideAll, put } from "./keep.ts";
import { model, place } from "./model.ts";
import { countNew, runToNeed } from "./need-add.ts";
import { keepPriv, pdlPerson, rnHead } from "./person.ts";
import { endState, RUN_FOLLOW_MS, RUN_POLL_MS, waitOf } from "./run.ts";
import { timeWords } from "./schedule.ts";
import { simRead } from "./similar-run.ts";
import { stopTimer, timing } from "./timer.ts";
import { missOfRun, rnRun, runRecord, zeroOf } from "./why.ts";

/** the body of an answer; undefined when the server may answer later, null when it refuses */
const bodyOf = async (r: Response): Promise<RunAnswer | null | undefined> =>
  r.ok ? await r.json() : r.status === 409 || r.status >= 500 ? undefined : null;
/* Stop is of one search: the reading of another one goes on */
const later = (S: SearchRec, f: () => void, ms: number) =>
  setTimeout(() => {
    if (!S.o01skStop) f();
  }, ms);
/* the page follows the run no more. `lost`: it may still go on at the server, which is said, and nothing is asked again by a drawing */
function unfollow(K: App, S: SearchRec, lost = false) {
  S.o01skGo = false;
  if (lost) {
    S.runLost = true;
    S.pdlMiss = { t: "still" };
    put(K, S, ["pdlMiss"]);
  }
  if (shown()) again(K);
}
/** the status of a run after an answer: one stopped here stays stopped, though the page that was asked then still says it runs */
const statusNow = (S: SearchRec, j: RunAnswer) => (S.o01skStop ? "stopped" : j.status);
/* go on with a run kept on the server (after a reload): the same loop as a first run, from its id. A connection lost, or a run another
 request reads, is read again from the people this page has, until RUN_FOLLOW_MS after its last news (since) */
function askMore(K: App, i: number, runId: string | undefined, since = Date.now()) {
  const M = model(K),
    S = M.L[i];
  /* the search is found again by its own key after every wait: a draft launched meanwhile moves the others */
  const skey = S?.k,
    at = () => place(K, skey);
  if (!S) return;
  if (closed(S)) return unfollow(K, S);
  const again3s = () => {
    if (Date.now() - since < RUN_FOLLOW_MS)
      later(S, () => readOn(K, at(), runId, Number(S.runP?.taken) || 0, since), RUN_POLL_MS);
    else unfollow(K, S, true);
  };
  fetch("/api/v3/people-search/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ runId })
  })
    .then(bodyOf)
    .then(j => {
      if (j === null) return unfollow(K, S);
      if (!j || (j.status === "running" && !j.waiting && j.at === S.runAt)) return again3s();
      const have = Number(S.runP?.taken) || 0;
      if ((j.from ?? 0) > have) return readOn(K, at(), runId, have); /* a page this one never got */
      const status = statusNow(S, j);
      S.runAt = j.at;
      S.runP = { ...j.progress, status, ...rnRun(j) };
      addRunPeople(K, at(), j.people || [], false, j.runId || runId, j.at);
      const over = status !== "running" || !j.progress || j.progress.done;
      if (over) {
        S.o01skGo = false;
        S.pdlMiss = missOfRun(j);
        endState(S, status === "running" ? "done" : status);
      }
      put(K, S, ["run", "state", "found", "last", "pdlMiss"]);
      if (shown()) again(K);
      if (!over) return j.waiting ? later(S, () => askMore(K, at(), runId), waitOf(j)) : askMore(K, at(), runId);
    })
    .catch(again3s);
}
/** the people of a kept run from a place on, 1,000 at a time, then askMore while it runs */
function readOn(K: App, i: number, runId: string | undefined, from: number, since = Date.now(), first = false) {
  const M = model(K),
    S = M.L[i];
  /* the search is found again by its own key after every wait: a draft launched meanwhile moves the others */
  const skey = S?.k,
    at = () => place(K, skey);
  if (!S || !runId) return;
  const again3s = () => {
    if (Date.now() - since < RUN_FOLLOW_MS) later(S, () => readOn(K, at(), runId, from, since, first), RUN_POLL_MS);
    else if (S.o01skGo) unfollow(K, S, true);
  };
  fetch(`/api/v3/people-search/run/${encodeURIComponent(runId)}?from=${from}&count=1000`)
    .then(bodyOf)
    .then(j => {
      if (j === null) return unfollow(K, S);
      if (!j || !Array.isArray(j.people)) return again3s();
      const news = j.at === S.runAt ? since : Date.now(),
        status = statusNow(S, j);
      S.runId = j.runId;
      S.runAt = j.at;
      S.runP = { ...j.progress, status, ...rnRun(j) };
      if (j.line) S.runLine = j.line;
      addRunPeople(
        K,
        at(),
        j.people,
        from === 0 && !S.people.length,
        j.runId,
        j.at
      ); /* the saved lines stay; the run's people not listed join them */
      if (shown()) again(K);
      const next = from + j.people.length;
      if (j.people.length && next < (j.progress?.taken || 0)) return readOn(K, at(), runId, next, news, first);
      if (status !== "running") {
        /* it was going as far as this search says, and ended while the page was away */
        const went = S.o01skGo;
        S.o01skGo = false;
        S.pdlMiss ??= missOfRun(j);
        const z = zeroOf(S.runP, S.pdlMiss?.held ?? S.people.length);
        if (z && status !== "stopped" && (!S.pdlMiss || S.pdlMiss.t === "none" || S.pdlMiss.t === "zero")) {
          S.pdlMiss = z;
          if (shown()) again(K);
        }
        if (!first || went || S.state === "Running") {
          endState(S, status);
          put(K, S, ["run", "state", "found", "last", "pdlMiss"]);
          if (shown()) again(K);
        }
      }
      if (first) earlier(K, at(), j.runId, !(Number(j.progress?.taken) > 0));
      if (status === "running") askMore(K, at(), j.runId, news);
    })
    .catch(again3s);
}
/* Stop: the run's next ask is never made (its retry dropped, its answers no longer read, its press's key let go: no draw or reload asks
 it again), the server is told, the people that arrived stay */
export function runStop(K: App, S: SearchRec) {
  S.o01skStop = true;
  if (S.o01skCancel) S.o01skCancel();
  tellStop(S.runId, S.runKey);
  S.runKey = "";
  S.o01skGo = false;
  S.runP = { ...(S.runP || {}), status: "stopped", done: true };
  if (S.run) {
    S.run.status = "stopped";
    S.run.running = false;
  }
  endState(S, "stopped");
  S.readAt = 0;
  put(K, S, ["run", "readAt", "state", "runKey"]);
  stopTimer();
  if (R.run && R.run.s === R.sel) R.run = null;
}
/* one page of a run joins the list of search i (the first page replaces the empty list); none twice; the run is marked running.
   ranAt: when the server wrote the run, which is when it found them: a run read back after a reload did not run now */
export function addRunPeople(
  K: App,
  i: number,
  ps: ServicePerson[],
  first: boolean,
  rid: string | undefined,
  ranAt?: string
) {
  const M = model(K),
    S = M.L[i];
  if (!S) return;
  const have = new Set(first ? [] : S.people.map(svcId)),
    add = ps
      .filter(x => x && typeof x === "object" && !have.has(str(x.id)))
      .map((x, k) => rnHead(x, keepPriv(x, pdlPerson(x, PDL.length + k))));
  if (typeof rid === "string" && rid)
    add.forEach(p => {
      if (p && p.vendor === "renidly" && !p.runId) p.runId = rid;
    });
  /* the day a person was found is theirs: a later run of the search does not move it */
  const ran = ranAt && Number.isFinite(Date.parse(ranAt)) ? ranAt : clock();
  add.forEach(p => {
    p.foundAt ||= ran;
  });
  decideAll(K, add);
  PDL.push(...add);
  S.people = first ? add : [...S.people, ...add];
  S.found = S.people.length;
  const rp = S.runP;
  if (!rp) throw new Error("The run has no progress yet");
  S.pool = rp.total || S.found;
  S.pdl = { n: S.found, total: rp.total || S.found };
  S.run = runRecord(S.runId, rp, S.runLine, S.runPrev);
  countNew(K, S);
  S.foundAt = p => timeWords(p?.foundAt || S.last);
  /* an earlier run read back is not the last one */
  if (!(Date.parse(S.last || "") > Date.parse(ran))) S.last = ran;
  if (R.run && R.run.s === i) {
    R.run.tot = Math.max(1, S.people.length);
    if (!timing()) R.run.read = S.people.length;
  }
  runToNeed(K, i, ps);
}
/* a search whose run is kept on the server (it.run) reads its people back after a reload, 1,000 at a time (GET run/:id?from=N
 &count=1000), and a run still marked running goes on while the page is open. Only on a page with the paid search, or with the check hook. */
export function loadRun(K: App, i: number) {
  const M = model(K),
    S = M.L[i];
  if (!S?.run?.id || S.runLoad || (noPDL() && !window.__appPdlAsk)) return;
  S.runLoad = true;
  /* it goes on: Stop is offered, and Run now would pay for a second one */
  S.o01skGo = S.run.status === "running";
  if (S.run.kind === "similar") {
    return simRead(K, i, S.run.id, 0);
  } /* the same run, by its id; never a second */
  readOn(K, i, S.run.id, 0, Date.now(), true);
}
/* Their ids: the ones this page kept (run.prev) and, when the latest run kept nobody, the ones the server finds
 for it (GET people-search/runs/:id: the same caller, criteria and widen, started before it; a search saved before this change has no run.prev). Each
 earlier run is read back by GET run/:id (stored documents, no vendor call); a person already listed is not added twice. */
export function earlier(K: App, i: number, runId: string | null | undefined, ask: boolean) {
  /* ask: the server is asked only when the latest run kept nobody (the case of K10); otherwise run.prev alone */
  const M = model(K),
    S = M.L[i];
  /* the search is found again by its own key after every wait: a draft launched meanwhile moves the others */
  const skey = S?.k,
    at = () => place(K, skey);
  if (!S || !runId) return;
  const read = (ids: string[]) => {
    const newest = [...new Set(ids)].filter(x => typeof x === "string" && x && x !== runId).slice(-20);
    for (const x of newest)
      fetch(`/api/v3/people-search/run/${encodeURIComponent(x)}?from=0&count=1000`)
        .then(r => (r.ok ? r.json() : null))
        .then(q => {
          if (!q || !Array.isArray(q.people) || !q.people.length) return;
          addRunPeople(K, at(), q.people, false, q.runId || x, q.at);
          if (shown()) again(K);
        })
        .catch(() => {});
  };
  const mine = (S.runPrev || []).slice();
  if (!ask) return read(mine);
  fetch(`/api/v3/people-search/runs/${encodeURIComponent(runId)}`)
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((e: { runs?: unknown[] } | null) => {
      const found = e && Array.isArray(e.runs) ? e.runs.filter((x): x is string => typeof x === "string") : [];
      if (found.length) {
        const old = found.slice().reverse();
        S.runPrev = [...(S.runPrev || []).filter(x => !old.includes(x)), ...old].slice(-20);
        if (S.run) {
          S.run.prev = S.runPrev.slice();
          put(K, S, ["run"]);
        }
      }
      read(S.runPrev?.length ? S.runPrev : [...mine, ...found.slice().reverse()]);
    });
}

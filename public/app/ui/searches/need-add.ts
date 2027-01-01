import { employersNow } from "../../../../src/at-client.ts";
import { looksOf } from "../../../../src/same-person.ts";
import type {
  App,
  Need,
  NeedAdded,
  Needs,
  Person,
  PersonPrivate,
  RunAnswer,
  SearchRec,
  ServicePerson
} from "../../../../src/screen-types.ts";
import { O01ME } from "../data.ts";
import { handleAt } from "../do-not-write.ts";
import { skipIn } from "../need-join.ts";
import { fitIn, lineFit } from "../need-people.ts";
import { notesOf } from "../person-notes.ts";
import { O01REASON } from "../reason.ts";
import { O01NEEDPPL } from "../screen-need.ts";
import { O01SEQ } from "../screen-sequences.ts";
import { reached } from "../step-days.ts";
import { APPSERVICE, APPWORDS, plural } from "../words.ts";
import { again, data, HELD, MY, per, pid, privOf, pst, R, ST, shown, str, svcId } from "./base.ts";
import { model, place } from "./model.ts";
import { fillRn, RNF } from "./reads.ts";
import type { Added, AddMeta } from "./types.ts";

/** The found people a need holds, skipped and removed ones too, by the ids the people search gave them. */
export const boughtFor = (n: Need | null) =>
  (n?.added ?? []).flatMap(a =>
    a && typeof a === "object" && str(a.id).startsWith("pdl-") ? [svcId({ id: str(a.id) })] : []
  );
/** Whether one of these runs put the person in the need. */
export const inRuns = (X: Needs, i: number | null | undefined, runs: string[], p: { id: unknown }) =>
  !!X.needs[i ?? -1]?.added?.some(
    a => !!a && typeof a === "object" && runs.includes(a.run ?? "") && str(a.id) === str(p.id)
  );
/* One source for "new" and "already in the need" after a run: a person of the run is in the need when its stage is Selected or further,
 or when it was added from this screen; every other person of the run is new to the need. */
/* in real mode a search's need is its own (the stored search's "need", its place in the list of needs). A person is "in the need"
 when that need holds it by identity (O01NEEDPPL.who: "bo:<CRM id>", else "id:<id>"), whichever search brought it; read again after a reload. */
export const needOfS = (K: App, S: { at?: number } | null | undefined) => {
  const X = data(K),
    it = S && S.at != null ? X.searches[S.at] : null,
    v: number | string | null | undefined = it ? it.need : null;
  return v != null && String(v) !== "" && Number.isInteger(+v) ? X.needs[+v] || null : null;
};
const whoP = (p: Person) => (O01NEEDPPL && p ? O01NEEDPPL.who(p) : null);
let NW: { n?: Need; k: string | null; set: Set<string | number | null | undefined> } = {
  k: null,
  set: new Set()
};
const needWho = (K: App, n: Need | null | undefined) => {
  if (!n) {
    NW.set.clear();
    return NW.set;
  }
  const k = [
    data(K).needs.indexOf(n),
    (n.added || []).length,
    (n.gone || []).length,
    (n.people || []).length,
    K.P.length
  ].join("|");
  if (NW.n === n && NW.k === k) return NW.set;
  const w: Set<string | number | null | undefined> = new Set();
  const g: Set<string | null | undefined> = new Set((n.gone || []).filter(v => typeof v === "string"));
  (n.added || []).forEach(a => {
    const fs =
      a && typeof a === "object"
        ? [a.who, a.id != null ? "id:" + a.id : null].filter(Boolean)
        : a != null
          ? [/^(bo|id):/.test(String(a)) ? String(a) : "id:" + a]
          : [];
    if (fs.some(v => g.has(v))) return;
    for (const v of fs) w.add(v);
  });
  for (const v of O01NEEDPPL ? O01NEEDPPL.of(n).who : []) if (v) w.add(v);
  NW = { n, k, set: w };
  return w;
};
/* the person of Moonshine for a person of a search: the person of the page with the search's id for them, else the sample agency's person whose
 roster id the sample people search answers (one person, never a second record of it); null when the page holds neither */
export const ownOf = (K: App, p: Person) => {
  const id = svcId(p);
  return id ? K.P.find(q => q && (!q.pdl || q.xf) && (svcId(q) === id || q.roster === id)) || null : null;
};
export const heldOf = (K: App, p: Person) => ownOf(K, p) || p;
/** A search opened again holds short lines, too little for the AI to judge: each takes the score of the same person in the need, whom
    asking for it has read when nobody was yet. Answers whether a line changed. */
export function takeScores(K: App, S: SearchRec) {
  let changed = false;
  for (const p of S.people) {
    const own = p.lite ? ownOf(K, p) : null,
      score = own && data(K).scoreOf(own);
    if (!own || score == null || (p.computed && p.score === score)) continue;
    Object.assign(p, { score, gate: own.gate, computed: true });
    changed = true;
  }
  return changed;
}
/** what the people search said of a person of this search: as it answered, else as the need it is for kept it */
export const fitHere = (K: App, S: SearchRec, p: Person) => lineFit(p) ?? fitIn(needOfS(K, S), heldOf(K, p));
/** the person of Moonshine for a person of a search, kept as a found record when the page holds none; one kept without their profile address gets
 it, with what else the search read of them */
export const keepOnce = async (K: App, X: Needs, p: Person, marks: Parameters<Needs["keepFound"]>[1]) => {
  const own = ownOf(K, p),
    kept = own && !own.xf ? own : await X.keepFound(own ? { ...p, id: own.id } : p, marks);
  /* what the search said of them is not in their record, which holds them across searches: the need they join keeps it (addPeople).
     Nothing said now: what an earlier search said is not for this need */
  if (kept) kept.fit = p.fit;
  return kept;
};
/* "In the need": the need holds the person (any search brought it) at the step after found or further; a person a run found stands at the first step */
const inNeedW = (K: App, p: Person) => {
  if (!HELD.m?.real || R.sel == null || !p) return false;
  const n = needOfS(K, model(K).L[R.sel]);
  if (!n) return false;
  const w = needWho(K, n),
    q = heldOf(K, p);
  return (w.has(whoP(q)) || (q.id != null && w.has("id:" + q.id))) && (!O01NEEDPPL || O01NEEDPPL.step(n, q) >= 1);
};
export const inNeed = (K: App, p: Person) => pst(K, p) >= 1 || R.added.has(pid(K, p)) || inNeedW(K, p);
/* need n holds person p (any step), and: p is in the need of search S (held at the step after found or further), for the list of searches */
export const heldIn = (K: App, n: Need | null | undefined, p: Person) => {
  if (!n || !p || !O01NEEDPPL) return false;
  const w = needWho(K, n),
    q = heldOf(K, p);
  return w.has(whoP(q)) || (q.id != null && w.has("id:" + q.id));
};
/** skipped in the need of this search */
export const isSkipped = (K: App, S: SearchRec, p: Person) => {
  const n = needAsk(K, S);
  return !!n && O01NEEDPPL.out(n, heldOf(K, p));
};
/** New are the people the need holds at its first step through the last run of this search, as the need's page marks them: counted when read. */
export function countNew(K: App, S: SearchRec) {
  S.isNew = p => {
    const n = needOfS(K, S);
    return !!n && heldIn(K, n, p) && O01NEEDPPL.isNew(n, heldOf(K, p));
  };
  Object.defineProperty(S, "fresh", {
    configurable: true,
    enumerable: true,
    get: () => S.people.filter(S.isNew).length,
    set: value => {
      Object.defineProperty(S, "fresh", { value, writable: true, configurable: true, enumerable: true });
    }
  });
}
export const inNeedOf = (K: App, S: SearchRec, p: Person) => {
  const n = HELD.m?.real ? needOfS(K, S) : null;
  return !!n && heldIn(K, n, p) && O01NEEDPPL.step(n, heldOf(K, p)) >= 1;
};
/* Add to the need: a person of Moonshine still "To review" becomes kept in the need (K.D, saved as "data"), so the need and its pipeline show it.
 A person further on (contacted, replied) keeps the stage. A person from People Data Labs stays on this screen only. */
const keepInNeed = (K: App) => {
  let ch = false;
  R.added.forEach(i => {
    const p = i >= 0 ? K.P[i] : null;
    if (p && K.stage(p) === "To review") {
      p.kept = true;
      ch = true;
    }
  });
  if (ch) data(K).save("data");
};
const keepAdded0 = (K: App) => {
  keepInNeed(K);
  const m = MY();
  m.added = [...new Set([...(m.added || []), ...[...R.added].map(i => K.P[i]?.id).filter(Boolean)])];
  ST().save("ui.searches");
};
/* real mode, a search with a need. Each person added (places of this page, a found person's place is negative) joins the need's
 "added" by identity, once: { who, id, mode: "real", status: "Kept", s: 1, search, at, by }. A found person first becomes a person of Moonshine
 (X.keepFound: its record in "x.found", once by its id); a CRM person not yet among the people of Moonshine joins them (saved with "data").
 A person the need holds already (through any search) is not added again; one the need had removed comes back. Returns { need, added, had }.
 Sample mode, or a search with no need: the search's own list only, need null. */
/* A need shows one person once. Whom it holds as a person of the CRM and a search now finds: one it was given as known gives their place to the
 one found, whose profile says more and who keeps the record's id. One whom a recruiter put there, moved on, skipped, took out, wrote a note on
 or put in a sequence stays as they are, and the one found does not join, unless a recruiter adds them by hand after taking the other out.
 Told by the profile address, else, when one of the two has none, by the name at the employer of today (src/same-person.ts): the pair waits
 for a recruiter's answer all the same. */
function twinsIn(K: App, n: Need, people: Person[], byHand: boolean) {
  const all = Array.isArray(n.added) ? n.added : [],
    gone = new Set((n.gone ?? []).map(String)),
    entries = new Map(
      all.flatMap(a =>
        (a && typeof a === "object" ? [a.who, a.id] : [a]).map(v => [String(v).replace(/^(bo|id):/, ""), a] as const)
      )
    ),
    held: { p: Person; handle: string | null; looks: string[]; given: Partial<NeedAdded> | null }[] = [],
    signs = (p: Person) => ({ handle: handleAt(p.linkedin), looks: looksOf(p.name, employersNow(p)) });
  for (const p of people.some(q => !q.bo) ? K.P : []) {
    const a = p?.bo?.id == null ? undefined : (entries.get(String(p.bo.id)) ?? entries.get(String(p.id)));
    if (!a) continue;
    const tookOut = goneForms(p).some(v => gone.has(String(v))) || O01NEEDPPL.out(n, p);
    if (tookOut && byHand) continue;
    const untouched =
      typeof a === "object" &&
      a.known &&
      !tookOut &&
      O01NEEDPPL.step(n, p) < 1 &&
      !notesOf(K, p, true, []).length &&
      !O01SEQ.of(p.id).length;
    held.push({ p, ...signs(p), given: untouched ? a : null });
  }
  const instead = new Map<Person, string>(),
    stays = new Set<Person>(),
    out = new Set<unknown>();
  for (const q of held.length ? people.filter(q => !q.bo) : []) {
    const { handle, looks } = signs(q),
      twin =
        held.find(h => handle && h.handle === handle) ??
        held.find(h => !(handle && h.handle) && h.looks.some(l => looks.includes(l)));
    if (!twin || out.has(twin.given)) continue;
    if (!twin.given) stays.add(q);
    else {
      out.add(twin.given);
      instead.set(q, String(twin.p.bo?.id));
    }
  }
  return { stay: out.size ? all.filter(a => !out.has(a)) : all, instead, stays };
}
/* Returns { need, added, had }. */
const goneForms = (q: Person): (string | number | null | undefined)[] =>
  [whoP(q), q && q.id != null ? "id:" + q.id : null].filter(Boolean);
/* meta.s: the step the people take (default 1, "Add to the need"; a run's people 0, found); meta.run, meta.sx: the run and the place of the search that
 found them (the need page marks them New while that run is the search's last). A person the need holds at a lower step is moved up to meta.s
 (counted as added); never down. */
export function addPeople(K: App, n: Need, people: Person[], meta: AddMeta | undefined) {
  meta = meta || {};
  const { stay: nAdded, instead, stays } = twinsIn(K, n, people, (meta.s ?? 1) >= 1),
    qs = people.filter(q => !stays.has(q));
  n.added = nAdded;
  let added = 0,
    had = stays.size,
    ch = instead.size > 0,
    dch = false;
  const at = new Date().toISOString(),
    by = O01ME?.name || null,
    s = meta.s != null ? meta.s : 1,
    X = data(K),
    key = String(n.id != null ? n.id : X.needs.indexOf(n));
  const lift = (q: Person, w: string, fs: (string | number | null | undefined)[]) => {
    const st = O01NEEDPPL ? O01NEEDPPL.step(n, q) : 0;
    if (st >= s) return false;
    const a = nAdded.find(
      a => a && typeof a === "object" && (fs.includes(a.who) || (a.id != null && fs.includes("id:" + a.id)))
    );
    if (a) Object.assign(a, { s, status: "Kept", at, by });
    else nAdded.push({ who: w, id: q.id, mode: "real", status: "Kept", s, search: meta.search || null, at, by });
    reached(q, key, s);
    dch = true;
    if (q.o01st && typeof q.o01st === "object" && q.o01st[key] != null && +q.o01st[key] < s) {
      q.o01st[key] = s;
    }
    return true;
  };
  qs.forEach(q => {
    const w = whoP(q);
    if (!q || !w) return;
    const fs = goneForms(q);
    if (s >= 1 && q.o01skip?.[key]) skipIn(X, n, q, false);
    let back = false;
    if (Array.isArray(n.gone) && n.gone.some(v => fs.includes(v))) {
      n.gone = n.gone.filter(v => !fs.includes(v));
      ch = back = true;
    }
    NW.k = null;
    const has = nAdded.some(a =>
      a && typeof a === "object"
        ? fs.includes(a.who) || (a.id != null && fs.includes("id:" + a.id))
        : fs.includes(String(a)) || fs.includes("id:" + a)
    );
    if (!has && !needWho(K, n).has(w)) {
      nAdded.push({
        who: w,
        id: q.id,
        mode: "real",
        status: s >= 1 ? "Kept" : "Found",
        s,
        search: meta.search || null,
        ...(meta.run ? { run: meta.run } : {}),
        ...(meta.sx != null ? { sx: meta.sx } : {}),
        /* what a people search said of somebody known before was said for another need */
        ...(instead.has(q) ? { crm: instead.get(q) } : {}),
        ...(meta.known?.has(q)
          ? { known: meta.known.get(q) }
          : q.fit
            ? { fit: { score: q.fit.score, reason: q.fit.reason } }
            : {}),
        at,
        by
      });
      if (s >= 1) {
        reached(q, key, s);
        dch = true;
      }
      ch = true;
      added++;
    } else if (back) added++;
    else if (lift(q, w, fs)) {
      ch = true;
      added++;
    } else had++;
  });
  /* the need has it now: the next one they join is not given it */
  for (const q of qs) if (q && !lineFit(q)) delete q.fit;
  NW.k = null;
  if (dch) X.save("data");
  /* the score the search gave them stands on them from now on */
  if (ch && APPSERVICE.searchScores && n === X.open) for (const q of qs) if (q) X.model.decide(q);
  if (ch) X.save("needs");
  return { need: n, added, had };
}
/* The people of a run of a search are found people of its need (the first step), written by the run: each page of every run comes here (addRunPeople),
 a run read again after a reload too (a person the need holds already is not added twice). A person whose record could not be saved
 (the server restarts) is tried again, for 5 minutes. Real mode, a search with a need. */
const AGAIN_MS = 3000,
  AGAIN_TIMES = 100;
export function runToNeed(K: App, i: number, ps: ServicePerson[], times = 0) {
  const S = model(K).L[i],
    X = data(K),
    n = HELD.m?.real && S ? needOfS(K, S) : null;
  if (!n || !ps.length || typeof X.keepFound !== "function") return Promise.resolve();
  /* the search is found again by its own key after every wait: a draft launched meanwhile moves the others */
  const skey = S?.k,
    at = () => place(K, skey);
  const ids = new Set(ps.map(x => x && str(x.id)).filter(Boolean)),
    mine = S.people.filter(p => p?.pdl && ids.has(svcId(p))),
    rid = S.runId || S.run?.id || null;
  return Promise.all(
    mine.map(p => {
      if (!p.runId && rid) p.runId = rid;
      const pv: Partial<PersonPrivate> = privOf(p) || {};
      return keepOnce(K, X, p, { search: S.name, gender: pv.gender, birthYear: pv.birthYear }).catch(() => null);
    })
  ).then(qs => {
    const unsaved = new Set(mine.filter((_, k) => !qs[k]).map(svcId));
    if (unsaved.size && times < AGAIN_TIMES)
      setTimeout(
        () =>
          runToNeed(
            K,
            at(),
            ps.filter(x => unsaved.has(str(x?.id))),
            times + 1
          ),
        AGAIN_MS
      );
    const g: Set<unknown> = new Set((n.gone || []).map(String));
    const kept = qs.filter(
      (q: Person | null): q is Person => !!q && !goneForms(q).some(v => g.has(v))
    ); /* a person taken out of the need stays out */
    if (!kept.length) return;
    const r = addPeople(K, n, kept, { search: S.name, s: 0, sx: S.at, run: rid });
    if (r.added && shown()) again(K);
  });
}
/* real mode, a search with a need. Each person added (places of this page, a found person's place is negative) joins the need through
 addPeople. A CRM person not yet among the people of Moonshine joins them (saved with "data").
 Returns a Promise of { need, added, had, failed }. Sample mode, or a search with no need: the search's own list only, need null. */
export const keepAdded = (K: App, places: number[]) => {
  keepAdded0(K);
  const X = data(K),
    S = R.sel != null ? model(K).L[R.sel] : null,
    n = HELD.m?.real ? needOfS(K, S) : null;
  if (!n) return Promise.resolve({ need: null, added: 0, had: 0, failed: [] });
  let dataCh = false;
  const failed: Person[] = [];
  const short: Person[] = [];
  /* a lite renidly person is read in full first (POST people-search/person { runId, ids }, at most 50 ids a call); the found
   record keeps the run's id (runId) for the person page's "Get full info"; one whose record could not be read is added with what its line holds */
  const rnAll = places.map(i => per(K, i)).filter(p => p && p.vendor === "renidly");
  rnAll.forEach(p => {
    if (!p.runId && S && S.runId) p.runId = S.runId;
  });
  const lite = rnAll.filter(p => p.lite && p.runId);
  const calls: [string | undefined, Person[]][] = [];
  [...new Set(lite.map(p => p.runId))].forEach(rid => {
    const ps = lite.filter(p => p.runId === rid);
    for (let k = 0; k < ps.length; k += 50) calls.push([rid, ps.slice(k, k + 50)]);
  });
  for (const p of lite)
    RNF.set(p.id, "wait"); /* the panel's own read waits for this one (no second call for the same person) */
  const read = Promise.all(
    calls.map(([rid, ps]) =>
      fetch("/api/v3/people-search/person", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ runId: rid, ids: ps.map(svcId) })
      })
        .then(r => (r.ok ? r.json() : null))
        .then((j: RunAnswer | null) => {
          const got = new Map(
            (j && Array.isArray(j.people) ? j.people : []).filter(x => x && x.lite !== true).map(x => [str(x.id), x])
          );
          ps.forEach(p => {
            const x = got.get(svcId(p));
            if (x) {
              fillRn(K, p, x);
              RNF.delete(p.id);
            } else {
              RNF.set(p.id, "fail");
              short.push(p);
            }
          });
        })
        .catch(() => {
          for (const p of ps) RNF.set(p.id, "fail");
          short.push(...ps);
        })
    )
  );
  return read
    .then(() =>
      Promise.all(
        places.map(i => {
          const p = per(K, i);
          if (!p) return null;
          if (p.pdl) {
            const pv: Partial<PersonPrivate> = privOf(p) || {};
            return keepOnce(K, X, p, { search: S?.name, gender: pv.gender, birthYear: pv.birthYear }).then(q => {
              if (!q) {
                failed.push(p);
                R.added.delete(i);
              }
              return q;
            });
          }
          if (p.bo && p.bo.id != null) {
            const boId = p.bo.id;
            let q = K.P.find(x => x?.bo && x.bo.id === boId) || null;
            if (!q) {
              K.P.push(p);
              q = p;
              dataCh = true;
            }
            return q;
          }
          return p;
        })
      )
    )
    .then(qs => {
      if (dataCh) X.save("data");
      const r: Added = addPeople(
        K,
        n,
        qs.filter((q: Person | null): q is Person => !!q),
        {
          search: S?.name
        }
      );
      r.failed = failed;
      const sh = short.filter(p => !failed.includes(p));
      if (sh.length)
        setTimeout(
          () =>
            K.toast(
              `${sh.map(p => p.short || p.name || "This person").join(", ")}: the full record could not be read, added with what the list holds`
            ),
          2700
        );
      return r;
    });
};
/* After Save, go() adds them as before (keepAdded, unchanged, a Promise);
 then one choice a person is stored (O01REASON.save), none for a person keepAdded reports as failed. A person already in the need is not asked; a search with no need asks nothing. Cancel or Escape: nothing changes.
 The need of a search: its stored need; in sample mode the two seed searches (no need written) are the sample need's (screen-need.ts searchesOf). */
export const needAsk = (K: App, S: SearchRec | null) => {
  const n = needOfS(K, S);
  if (n || !S || S.at == null) return n;
  const X = data(K),
    it = X.searches[S.at];
  return !X.real && it && it.need == null ? X.needs.find(x => x && x.i === 0) || null : null;
};
export const askYes = (K: App, places: number[], go: () => Promise<Added> | undefined) => {
  const RS = O01REASON,
    S = R.sel != null ? model(K).L[R.sel] : null,
    n = RS ? needAsk(K, S) : null;
  if (!n) return go();
  const ps = places.map(i => per(K, i)).filter(p => p && !inNeed(K, p)),
    k = ps.length;
  if (!k) return go();
  RS.ask(K, n, ps, "yes", { sub: `${plural(k, "person", "people")}, from the search to the need ${n.need}` }).then(
    res => {
      if (!res) return again(K);
      /* a reason only for the people the add really added (keepAdded's `added`, read by identity: the need holds them now and did not before,
       or a removal of them was cleared); none for `failed`, none for `had`. Sample mode or a search with no need of its own (need null): every asked person not failed. */
      const real = !!(HELD.m?.real && needOfS(K, S) === n),
        was = real ? new Set(res.map(r => r.person).filter(p => inNeedW(K, p))) : null;
      Promise.resolve(go()).then(ka => {
        const bad = new Set(ka?.failed || []),
          after = real && ka?.need;
        const got = (p: Person) => {
          if (bad.has(p)) return false;
          if (!after) return true;
          NW.k = null;
          return !was?.has(p) && inNeedW(K, p);
        };
        res.forEach(r => {
          if (got(r.person)) RS.save(n, r.person, "yes", r.reason);
        });
        again(K);
      });
    }
  );
};
/* the message of an add, by the name of the step the people are at now. A found person was in the need before it, at the first step */
export const addMsg = (r: Added, one: string | null, k: number, tail = "") => {
  const at = APPWORDS.stage(1);
  if (r.failed?.length)
    return `${r.failed.map(p => p.short || p.name || "This person").join(", ")} could not be saved. Try again.`;
  if (r.need && !r.added && r.had) return `Already at ${at}: ${one ?? `${k} people`}`;
  return one
    ? `${one}: ${at}${tail}`
    : `${at}: ${r.need ? r.added : k} people${r.had ? `, ${r.had} already there` : ""}`;
};

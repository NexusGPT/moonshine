/* What Moonshine reads: the job description (the criteria, the questions for the team and the search), and a sentence (a search, or a change
   of the one there). An answer for a text that is no longer there is dropped, and what the person wrote or changed stays. */
import type {
  NewNeedCriterion,
  NewNeedSearch,
  ReadNeedAnswer,
  ReadNeedCriterion
} from "../../../../src/screen-types-answers.ts";
import { APP } from "../../_kit/app.ts";
import { isForCall } from "../for-call.ts";
import { notReady } from "../not-connected.ts";
import { AppStore } from "../store.ts";
import { questions } from "./clarify.ts";
import { searchSet } from "./draft-search.ts";
import { takeFromText } from "./from-text.ts";
import { readSearchForm, searchOf } from "./search.ts";
import { again, asked, putText, real, S, set } from "./state.ts";
import { localSearch } from "./text.ts";
import { even } from "./weights.ts";
import { rangeIn, rangeName } from "./years.ts";

/* On this computer nothing is read by itself in the sample, so a test starts no reading: autoread=1 in the address turns it on, 0 off. */
const alone = () => {
  const asks = new URLSearchParams(location.search).get("autoread");
  if (real()) return true;
  return asks ? asks === "1" : !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
};

/* ---- the job description ---- */

/* the database gives the keys of a stored search back in another order: the form puts them in one */
const snap = (s: NewNeedSearch | null = null) => JSON.stringify(readSearchForm(s ?? {}));
export const handEdited = () =>
  searchSet() && (!!S.sfields || (!!S.srch && (S.boolTxt != null || snap(S.srch) !== (S.rsnap ?? snap()))));
/** the text is not the one the search and the criteria were read from */
export const changed = () => !!S.jd.trim() && S.srchFor != null && S.srchFor.trim() !== S.jd.trim();
/** the reading that starts by itself on the step Criteria: the first of a text, or again when nothing of the last one was touched */
export function readAlone() {
  if (!alone() || S.reading || !S.jd.trim() || S.autoRead === S.jd) return;
  /* an AI connected over this step reads the text when it is asked to, not by itself */
  if (notReady("ai-steps")) {
    /* with no AI at all, what this computer found in the text is the search to start from; one changed by hand stays */
    if (!handEdited()) {
      S.srch = localSearch(S.jd, S.title.trim());
      S.rsnap = snap(S.srch);
    }
    if (!S.dtouch) takeRange(S.jd);
    takeFromText();
    return void set({ autoRead: S.jd });
  }
  const untouched = !S.dtouch && S.ac.every(c => c.drafted);
  if ((!S.srch && !S.snull) || (changed() && untouched)) {
    S.autoRead = S.jd;
    read();
  }
}

/* the fields of an answer that say a field was found in the text */
const FOUND = {
  title: "jobTitles",
  loc: "location",
  years: "years",
  ind: "industries",
  lang: "languages",
  key: "skills"
};
function drafted(c: ReadNeedCriterion, name: string, id: string): NewNeedCriterion {
  const assess = String(c.assess || "");
  return {
    id,
    name,
    must: c.type === "hard",
    priority: c.importance,
    def: assess,
    drafted: true,
    what: c.what?.trim() ?? "",
    quote: c.quote?.trim() ?? /^Stated in the need: "([\s\S]*)"$/.exec(assess)?.[1] ?? "",
    origin: c.origin === "assumed" || (!c.origin && /^Assumed/.test(assess)) ? "assumed" : "stated"
  };
}
/** the drafted lines take the place of the ones drafted before; those the person decided on stay. What only a call settles starts as a
    question for it. */
function takeCriteria(list: ReadNeedCriterion[]) {
  const mine = S.ac.filter(c => c.isNew),
    /* one that has its answer is the person's too, however the reader words it now */
    asked = S.calls.filter(c => c.isNew || S.answers[c.name]?.trim()),
    held = [...mine, ...asked],
    from = Math.max(0, ...held.map(c => Number(/^a(\d+)$/.exec(c.id)?.[1] ?? 0)));
  const was = Object.fromEntries(mine.filter(c => !c.must).map(c => [c.id, S.w[c.id] || 0])),
    lines = list
      .filter(c => c?.name && !held.some(h => h.name === c.name))
      .map((c, i) => ({ c, line: drafted(c, String(c.name), `a${from + i + 1}`) })),
    now = lines.filter(x => !isForCall(x.c));
  S.calls = [...lines.filter(x => isForCall(x.c)).map(x => ({ ...x.line, callMust: x.line.must })), ...asked];
  S.ac = [...now.map(x => x.line), ...mine];
  S.w = { ...was };
  for (const { c, line } of now) if (!line.must) S.w[line.id] = Math.max(0, Number(c.weight) || 0);
  even();
  S.drafted = lines.length > 0;
  if (!now.length) return;
  S.wby = now.some(x => Number(x.c.weight) > 0) ? "draft" : null;
  const moved = mine.filter(c => !c.must && was[c.id] !== S.w[c.id]).map(c => `${c.name} ${was[c.id]} to ${S.w[c.id]}`);
  S.wline = moved.length ? `Your weights were scaled so the sum stays 100: ${moved.join(", ")}.` : "";
}
/** a range of years said in the text is a must-have of its own. It takes the place of a drafted criterion about years; one the person
    wrote stays */
export function takeRange(text: string) {
  const r = rangeIn(text),
    had = S.ac.find(c => c.id === "years");
  if (!r) {
    if (had) S.ac = S.ac.filter(c => c !== had);
    return;
  }
  const name = rangeName(r);
  if (S.ac.some(c => !c.drafted && /\byears?\b/i.test(c.name))) return;
  S.ac = S.ac.filter(c => !(c.drafted && c.id !== "years" && /\byears?\b/i.test(c.name)));
  const now = {
    id: "years",
    name,
    must: true,
    def: name,
    drafted: true,
    what: "",
    quote: r.from,
    origin: "stated" as const
  };
  const at = S.ac.findIndex(c => c.id === "years");
  if (at < 0) S.ac.unshift(now);
  else S.ac[at] = now;
  even();
}
export function takeReading(r: ReadNeedAnswer, over: boolean) {
  /* the sample runner answers with one fixed job: nothing of it is said to come from this text */
  const sample = !!(r.criteriaSample ?? r.sample),
    { fields = {} } = r;
  S.followUps = questions(S.followUps, sample ? [] : r.questions);
  S.terms = sample ? [] : (r.terms ?? []);
  if (r.title && !S.titled && !sample) S.title = String(r.title);
  S.fpres = sample
    ? null
    : Object.fromEntries(
        Object.entries(FOUND).map(([id, field]) => {
          const v = fields[field];
          return [id, Array.isArray(v) ? v.length > 0 : v != null && v !== "" && v !== 0];
        })
      );
  if (real() || r.criteria?.length) takeCriteria(sample ? [] : (r.criteria ?? []));
  const kept = !over && handEdited();
  takeRange(S.jd);
  if (!kept) {
    S.sfields = null;
    const written = (r.writerSample ?? r.searchSample ?? r.sample) ? null : searchOf(r, S.jd),
      range = rangeIn(S.jd),
      s = range ? { ...(written ?? readSearchForm()), years: range } : written;
    Object.assign(S, {
      srch: s ?? readSearchForm(),
      snull: !s,
      boolTxt: null,
      tw: null,
      sSample: (r.searchSample ?? r.sample) === true
    });
    S.rsnap = snap(S.srch);
  }
  Object.assign(S, { ai: "ok", dtouch: false, aiSample: sample });
  takeFromText();
  return kept;
}
/** reads the job description. `over` puts its search in the place of one changed by hand. */
export async function read(over = false) {
  if (S.reading || notReady("ai-steps")) return;
  const text = S.jd;
  if (!text.trim()) return APP.toast("Paste the job description first");
  const same = asked(),
    before = S.srchFor;
  set({ reading: true, srchFor: text });
  let kept = false,
    late = false;
  try {
    const r = await AppStore.ai("read-need", { text });
    if (!same()) return;
    late = S.jd !== text;
    if (!r || typeof r !== "object") throw new Error("no reading");
    if (!late) kept = takeReading(r, over);
  } catch {
    if (!same()) return;
    late = S.jd !== text;
    if (!late) {
      Object.assign(S, { ai: "fail", fpres: null, aiSample: false });
      takeFromText();
      if (!S.srch || (S.snull && !handEdited())) {
        S.srch = readSearchForm();
        S.snull = true;
        S.rsnap = snap(S.srch);
      }
    }
  }
  /* the text was changed while it was read: this answer is for the old one, so the text still waits for its reading */
  if (late) S.srchFor = before;
  set({ reading: false });
  if (kept) set({ again: {} });
}

/** "Read again": the search of a fresh reading takes the place of the person's own, which "Undo" gives back. With no AI connected the
    reading is this computer's. */
export async function readAgain() {
  const { srch, sfields, boolTxt, rsnap } = S,
    before = { srch, sfields, boolTxt, rsnap };
  if (notReady("ai-steps")) {
    S.srch = localSearch(S.jd, S.title.trim()) ?? readSearchForm();
    Object.assign(S, { sfields: null, boolTxt: null, rsnap: snap(S.srch), srchFor: S.jd });
  } else await read(true);
  /* a reading that wrote no search (the sample's answer reads nothing of this text) gives way to the words this computer finds */
  if (!searchSet()) {
    const found = localSearch(S.jd, S.title.trim());
    if (found) Object.assign(S, { srch: found, sfields: null, snull: false, rsnap: snap(found) });
  }
  set({ again: { before } });
}
export function undoReadAgain() {
  if (S.again?.before) Object.assign(S, S.again.before);
  set({ again: null });
}
/* the text moved on and the search did not: said until the person reads again or leaves it */
export const searchIsOld = () => handEdited() && changed();

/** the text of the job emptied: it can be put back */
export function clearText() {
  putText("");
  again();
}

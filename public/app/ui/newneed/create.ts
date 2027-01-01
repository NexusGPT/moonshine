/* "Create the need": one more need with its criteria and weights, its brief, its first search and that search's schedule. */
import type { Need, Needs, Search } from "../../../../src/screen-types.ts";
import { keepLevels } from "../criteria/levels.ts";
import { O01X } from "../data.ts";
import { callLine } from "../for-call.ts";
import { saveFact } from "../need/facts.ts";
import { newOwner } from "../need-owner.ts";
import { O01NEEDMADE, O01NEEDTPL } from "../screen-need.ts";
import { readOf } from "../search/sentence.ts";
import { schedText } from "../searches/schedule.ts";
import { bodyOf } from "./counts.ts";
import { draftFields } from "./draft-search.ts";
import { closing, schedule } from "./schedule.ts";
import { clientOf, draftAt, keepMade, real, request, S, sources } from "./state.ts";
import type { PageFact } from "./types.ts";

const PAGE_FACTS: PageFact[] = ["contact", "start", "onsite", "contract", "salary", "hire"];
export function create(): Need {
  const X = O01X,
    client = S.pool ? undefined : clientOf(X, S.client),
    i = X.needs.length,
    n = O01NEEDTPL.blank(X);
  Object.assign(n, {
    need: S.title.trim() || "New need",
    client: S.pool ? "No client" : S.client || "No client",
    clientTeam: S.pool ? "" : S.team || "",
    closes: real() || (S.rep && S.until === "close") ? closing() : "",
    state: "running",
    own: newOwner(X),
    team: X.needs.find(Boolean)?.team || "",
    mine: true,
    i,
    g: client ? client.needs[0].g : Math.max(-1, ...X.needs.map(x => x?.g || 0)) + 1,
    domain: client?.domain || "",
    tone: client ? client.tone : "soft",
    col: client ? client.needs[0].col : "#aab2bd",
    people: []
  });
  brief(X, n);
  O01NEEDMADE.add(n);
  X.needs.push(n);
  X.ui.open = i;
  X.open = n;
  X.save("needs");
  X.save("ui");
  firstSearch(X, n);
  criteria(X, n);
  for (const id of PAGE_FACTS) if (S.facts[id]) saveFact(X, n, id, S.facts[id]);
  S.created = true;
  keepMade();
  return n;
}

export function brief(X: Needs, n: Need) {
  const { pick } = S,
    answered = S.calls.map(c => ({ text: c.name, answer: (S.answers[c.name] ?? "").trim() })).filter(q => q.answer);
  /* the sample's needs share one model: this one has criteria of its own */
  if (!real() && S.ac.length) n.critMade = true;
  if (answered.length) n.briefAnswers = answered;
  if (S.calls.length) n.callQuestions = S.calls.map(c => callLine(c.name, c.callMust));
  if (S.terms.length) n.terms = S.terms;
  if (S.jd.trim()) Object.assign(n, { jobText: S.jd.trim(), started: true });
  if (S.sq.trim()) n.searchSay = S.sq.trim();
  if (S.sbrief) n.searchBrief = S.sbrief;
  if (pick?.reviews?.length) {
    n.reviews = pick.reviews;
    if (pick.applied) n.reviewApplied = pick.applied;
  }
  const picks = pick?.skipped ? [] : (pick?.list ?? []).filter(e => e.k !== "cannot");
  if (picks.length)
    n.calib = {
      picks: picks.map(({ a, b, k }) => ({ a, b, k })),
      w0: Object.fromEntries(
        S.ac.filter(c => !c.must && pick?.w0?.[c.id] != null).map(c => [c.name, pick?.w0?.[c.id] ?? 0])
      ),
      at: new Date().toISOString()
    };
  if (S.place) n.place = S.place;
  if (S.boId) Object.assign(n, { boId: S.boId, place: S.place || null });
  else if (!real() && !S.pool && request(X)) n.boId = `sample-request-${S.req}`;
}

function firstSearch(X: Needs, n: Need) {
  const read =
    S.srch || S.sfields ? readOf(X, S.jd.trim() || S.title.trim(), { fields: draftFields() }, "write") : null;
  /* what the window of the search holds is already in the shape a field keeps */
  if (read && S.sfields) read.fields = S.sfields;
  /* the need's own search criteria take the same fields, so its page counts them */
  if (read)
    for (const g of X.groupsOf(n)) {
      const v = read.fields[g.id];
      if (!v) continue;
      g.inc = [...v.inc];
      g.exc = [...(v.exc || [])];
      /* no top: the end of the field's scale, as the field itself keeps it */
      g.range = v.range ? [v.range[0] ?? g.min ?? 0, v.range[1] ?? g.max ?? 0] : null;
      /* what "all of these" said here stands for every later search of the need */
      if (g.id === "key") g.groups = read.kg ?? undefined;
      if (g.id === "lang") g.oi = S.srch?.anyLanguage ? 0 : g.opt?.indexOf("All of these");
    }
  const draft = draftAt(X),
    at = draft < 0 ? X.searches.length : draft,
    f = schedule(),
    s: Search = {
      name: S.title.trim() || "First search",
      src: sources().join(" and ") || "LinkedIn",
      ic: "search",
      sched: schedText(f),
      f,
      found: 0,
      fresh: 0,
      state: S.first === "now" ? "Not run yet" : "Scheduled",
      need: X.needs.indexOf(n),
      way: "wizard",
      at: new Date().toISOString(),
      search: S.srch,
      ...(S.sq.trim() ? { sentence: S.sq.trim() } : {}),
      max: S.most,
      ...(S.boolTxt == null ? {} : { bool: S.boolTxt }),
      ...(read
        ? {
            fields: read.fields,
            when: { lang: S.srch?.anyLanguage ? "any" : "all" },
            ...(read.kg ? { kg: read.kg } : {}),
            kgl: read.kgl || [],
            kgf: read.kgf || [],
            kgo: read.kgo || []
          }
        : {})
    };
  X.searches[at] = s;
  /* its scheduled runs ask what the first run asks */
  if (real() && read) Object.assign(s, { ask: bodyOf(draftFields(), at, S.place || "").criteria });
  /* creating the need is the person's go for the criteria they just went through: the page of the search shows its people */
  X.confirmSearch(s, n);
  if (read) X.save("needs");
  S.madeAt = at;
}

/* they join the need with the weights set here, confirmed by the person who created it */
function criteria(X: Needs, n: Need) {
  if (!S.ac.length) return;
  const added = X.addCrit(
      S.ac.map(c => ({
        name: c.name,
        importance: c.priority,
        source: c.def || c.name,
        must: !!c.must,
        ...(c.drafted ? { drafted: true, what: c.what || "", quote: c.quote || "", origin: c.origin } : {})
      }))
    ),
    m = X.model;
  added.forEach((c, i) => {
    const was = S.ac[i];
    if (S.levels[was.id]?.length) keepLevels(n, c.id, S.levels[was.id]);
    if (!was.must && S.w[was.id] != null) m.S.w[c.id] = S.w[was.id];
  });
  m.S.from = "hand";
  X.save("model");
  m.apply();
  X.confirmCrit(n);
}

/* The AI's reading of a person against the criteria of a need: one call per person (POST ai/score-person, the step judge-profile),
   one verdict per criterion with the profile line behind it. The verdicts are the only source of a score; weights, the order of the
   must-haves and the total are worked out from them in data.ts, so a changed weight asks for nothing.
   Kept on the person: p.verdicts[<need>] = { sig, at, of: { <criterion id>: { status, ev } } }. sig is made of the criteria and the
   profile as sent: a changed criterion or profile is read again, the same one never twice. An answer replayed from the AI's sample
   cases is about somebody else and is never kept. No name, picture or contact detail is sent. */

export type Status = "met" | "probable" | "not_stated" | "not_met";
/** level: the written level the profile shows, 1 to 10, where the criterion has levels */
export type Verdict = { status: Status; ev?: string; level?: number };
/** levelsMissed: why the written levels were not all read; the score then stands on the statuses */
export type Reading = { sig: string; at: string; of: Record<string, Verdict>; levelsMissed?: string };
/** one written level: s points out of 10, t what a profile shows */
export type Level = { s: number; t: string };
export type Criterion = { id: string; name?: string; def?: string; must?: boolean; levels?: Level[] };
export type Person = Partial<import("../../../src/screen-types.ts").Person>;
export type Answer = {
  levelRead?: { outcome?: string };
  sample?: boolean;
  scores?: Array<{ status?: string; evidence?: string[]; level?: number }>;
};
type Body = import("../../../src/screen-types-answers.ts").ScorePersonBody;
export type Ask = Omit<Body, "criteria"> & { criteria: (Body["criteria"][number] & { levels?: Level[] })[] };

const SENT: (keyof Person)[] = [
  "headline",
  "summary",
  "location",
  "years_total",
  "positions",
  "education",
  "certifications",
  "skills",
  "languages"
];
const STATUS: Record<string, Status> = {
  met: "met",
  likely: "probable",
  "not stated": "not_stated",
  "not met": "not_met"
};
const AT_ONCE = 4;
/** what a status counts for out of 10; null: the profile says nothing */
const POINTS: Record<Status, number | null> = { met: 10, probable: 7, not_stated: null, not_met: 0 };
/** A stored level from an older reading cannot turn silence into evidence. */
export const pointsOf = (v: { status: Status; level?: number }) =>
  v.status === "not_stated" ? null : (v.level ?? POINTS[v.status]);
/** the levels that are asked about: those of a scored criterion that say something, two or more as the server takes them */
const levelsOf = (c: Criterion) => {
  const said = c.must ? [] : (c.levels ?? []).filter(l => l.t.trim());
  return said.length < 2 ? [] : said;
};
/** Under the pointer, where a score is not there yet: the AI is at it, or it is the sample agency's, which reads nobody. */
export const UNREAD = "No score yet: the AI is reading this person against the criteria.";
export const NOAI = "No score: the AI reads and scores people. Connect one on Connections.";
/** The place of a score that is not there. why "": one line above the list says it for everybody, so the ring is only empty. */
export const noScore = (
  size = 34,
  why = "No score yet. Scores appear when the assessment criteria of this need are confirmed."
) =>
  why
    ? `<span data-noscore data-tip="${why}" style="display:inline-grid;place-items:center;width:${size}px;height:${size}px;color:var(--sub);font-weight:500">–</span>`
    : `<span data-noscore role="img" aria-label="No score" style="display:inline-block;flex:none;width:${size}px;height:${size}px;border:1.5px dashed var(--faint);border-radius:50%"></span>`;

/** the name a need's readings are kept under */
export const needKey = (n: { need?: string; title?: string; client?: string } | undefined) =>
  `${n?.need || n?.title || "need"}|${n?.client || ""}`;

/** What a criterion asks, in one text: its name, and its definition when that says more. */
const textOf = (c: Criterion) => {
  const name = String(c.name ?? "").trim(),
    def = String(c.def ?? "").trim();
  return def && def !== name ? `${name}: ${def}` : name;
};
const profileOf = (p: Person) => Object.fromEntries(SENT.filter(k => p[k] != null && p[k] !== "").map(k => [k, p[k]]));
/** A short stable hash (FNV-1a, 32 bits). */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}
/** The signature last made for a person, with the values it was made of: a screen asks for it at every cell it draws. */
const LAST: WeakMap<Person, { of: unknown[]; criteria: string; sig: string }> = new WeakMap();
export function signature(p: Person, criteria: Criterion[]) {
  const asks = criteria
      .map(c => {
        const levels = levelsOf(c);
        /* a criterion with no level keeps the signature it had: nobody is read again for nothing */
        return `${c.id}\t${textOf(c)}\t${c.must ? 1 : 0}${levels.length ? `\t${JSON.stringify(levels)}` : ""}`;
      })
      .join("\n"),
    of = SENT.map(k => p[k]),
    last = LAST.get(p);
  if (last && last.criteria === asks && last.of.every((v, i) => v === of[i])) return last.sig;
  const sig = hash(`${asks}\n${JSON.stringify(profileOf(p))}`);
  LAST.set(p, { of, criteria: asks, sig });
  return sig;
}

/** The verdict on one criterion, or null while the person is not read against these criteria as they are now. */
export function verdictOf(p: Person, need: string, criteria: Criterion[], id: string): Verdict | null {
  const r = p.verdicts?.[need];
  return r && r.sig === signature(p, criteria) ? (r.of[id] ?? null) : null;
}

/** A quoted line as it is kept: a long job description is cut at a word. */
const short = (line: string) => (line.length > 300 ? `${line.slice(0, 300).replace(/\s+\S*$/, "")} …` : line);

/** The verdicts of an answer, or null when it is no reading of this person (a sample, or not one verdict per criterion). */
export function verdictsFrom(a: Answer | null | undefined, criteria: Criterion[]): Record<string, Verdict> | null {
  const scores = a?.scores ?? [];
  if (!a || a.sample === true || scores.length !== criteria.length) return null;
  const of: Record<string, Verdict> = {};
  for (const [i, c] of criteria.entries()) {
    const status = STATUS[scores[i].status ?? ""];
    if (!status) return null;
    const level = scores[i].level,
      whole = status !== "not_stated" && level != null && Number.isInteger(level) && level >= 1 && level <= 10;
    of[c.id] = { status, ev: short(scores[i].evidence?.[0] ?? ""), ...(whole ? { level } : {}) };
  }
  return of;
}

const AGAIN_AFTER = 60_000;
/**
 * Reads people against a need in the background, a few at a time, each one once per page for the same criteria and profile. A person
 * held twice, by the need and by a search, is asked about once: every copy gets the answer. One whose reading failed is asked about
 * again, AGAIN_AFTER later at the soonest: each drawing of the page asks for everybody who has none.
 * @param o read: the person has new verdicts
 */
export function profileReader<P extends Person>({
  ask,
  read,
  now = () => new Date()
}: {
  ask: (body: Ask) => Promise<Answer | null>;
  read: (p: P) => void;
  now?: () => Date;
}): (people: P[], need: { key: string; title: string }, criteria: Criterion[]) => Promise<void> {
  type One = { copies: Set<P>; of: Record<string, Verdict> | null; failed?: number; missed?: string };
  const asked: Map<string, One> = new Map();
  const queue: Array<() => Promise<void>> = [];
  let running = 0;
  let idle: Array<() => void> = [];
  const pump = () => {
    while (running < AT_ONCE && queue.length) {
      running++;
      queue
        .shift()?.()
        .finally(() => {
          running--;
          pump();
        });
    }
    if (!running && !queue.length) {
      for (const done of idle) done();
      idle = [];
    }
  };
  return (people, need, criteria) => {
    const list = criteria.filter(c => textOf(c));
    if (list.length)
      for (const p of people) {
        const sig = signature(p, list),
          key = `${p.id}|${need.key}|${sig}`;
        if (p.verdicts?.[need.key]?.sig === sig) continue;
        const give = (copy: P, of: Record<string, Verdict>, missed?: string) => {
          const levels = missed && missed !== "ok" ? { levelsMissed: missed } : {};
          copy.verdicts = { ...copy.verdicts, [need.key]: { sig, at: now().toISOString(), of, ...levels } };
          read(copy);
        };
        const before = asked.get(key);
        if (before && !(before.failed != null && now().getTime() - before.failed >= AGAIN_AFTER)) {
          before.copies.add(p);
          if (before.of) give(p, before.of, before.missed);
          continue;
        }
        const one: One = { copies: new Set([...(before?.copies ?? []), p]), of: null };
        asked.set(key, one);
        queue.push(async () => {
          try {
            const answered = await ask({
                person: profileOf(p),
                needTitle: need.title,
                criteria: list.map(c => ({
                  name: textOf(c),
                  type: c.must ? "hard" : "soft",
                  ...(levelsOf(c).length ? { levels: levelsOf(c) } : {})
                }))
              }),
              of = verdictsFrom(answered, list),
              missed = answered?.levelRead?.outcome;
            if (!of) throw new Error("the answer holds no reading");
            asked.set(key, { ...one, of, missed });
            for (const copy of one.copies) give(copy, of, missed);
          } catch (e) {
            asked.set(key, { ...one, failed: now().getTime() });
            console.info(`[app verdicts] ${p.id}: ${e}`);
          }
        });
      }
    return new Promise(done => {
      idle.push(() => done());
      pump();
    });
  };
}

const SAID: Record<Status, string> = { met: "Met", probable: "Likely", not_stated: "Not stated", not_met: "Not met" };
/** The reading of a criterion in one or two words, as every screen says it: r is the answer of X.model.read. Nothing while nobody
    reads it: the line at the head of the list says that once. */
export const saidOf = (r: { status: Status; pending?: boolean; ev?: string }) =>
  r.pending ? (r.ev ? "Not read yet" : "") : SAID[r.status];

/** How much of a score rests on the profile: "4 of 8" criteria answered. A silent one counts a little (data.ts neutral), so a person
    nothing is known of has a score too. "" when all are answered, and while nobody read the person. */
export function knownSaid(reads: { status: Status; pending?: boolean }[]) {
  const known = reads.filter(r => r.status !== "not_stated").length;
  return known === reads.length || reads.some(r => r.pending) ? "" : `${known} of ${reads.length}`;
}

/** Where a person stands on the must-haves, the order of the people before their score, as must-haves are in no score: all met, one only
    likely, one open (the profile does not say), one failed. */
export const MUSTS = { met: 0, likely: 1, open: 2, failed: 3 } as const;
export const mustRank = (musts: Array<Status | undefined>) =>
  musts.includes("not_met")
    ? MUSTS.failed
    : musts.includes("not_stated")
      ? MUSTS.open
      : musts.includes("probable")
        ? MUSTS.likely
        : MUSTS.met;

/** A name for a criterion typed as a sentence: its first part, and a long one says that it was cut. The sentence itself stays the
    description the AI reads. */
export const nameOf = (text: string) => {
  const w = text
      .trim()
      .split(/[,;]|\.(?=\s|$)/)[0]
      .trim(),
    name = w.length > 60 ? `${w.slice(0, 60).split(/\s+/).slice(0, -1).join(" ") || w.slice(0, 60)}…` : w;
  return name ? name[0].toUpperCase() + name.slice(1) : "New criterion";
};

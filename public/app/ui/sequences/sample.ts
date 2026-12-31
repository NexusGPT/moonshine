/* The sample's own sequences: the first runs on the need of the data with its ten people, the others are invented. */
import type { Need } from "../../../../src/screen-types.ts";
import type { Ready, Step } from "./ready.ts";
import type { Run, Seq, SeqDoc } from "./types.ts";

export type Own = {
  id: string;
  ready: string;
  name: (N: Need[]) => string;
  /** the need it is for: its title, its place when the data has no such need, or null for a pool */
  need: [title: string, place: number] | null;
  own: number[];
  state: string;
  /** how many it holds: the length of its own list */
  people: number;
  schedule?: Seq["schedule"];
  /** its own steps, where no ready sequence says it */
  steps?: Step[];
  /** what it was at first: a store saved then is still the sample's (data.ts sampleSame) */
  was?: { ready: string; people: number };
  /** who is in it and how far: the first sequence holds everyone of the data, with its own record (sampleRuns) */
  story?: Story;
};
/** the person by their place among the data's people, the steps that went, how many days ago the first one did, 1: they replied and are interested, 2: replied only */
export type Story = [person: number, done: number, ago: number, replied?: 1 | 2][];
/* the pool kept for later: the ready sequences speak of a role to fill or of a graduate */
const KEEP: Step[] = [
  { ch: "inv", d: 0, b: "keep1" },
  { ch: "msg", d: 3, b: "keep2", cond: "Once the invitation is accepted" },
  { ch: "msg", d: 10, b: "keep3" }
];
export const sampleSequences = (email: string): Own[] => [
  {
    id: "s1",
    ready: "r1",
    name: N => `${N[0].need}, first touch`,
    need: ["", 0],
    /* the sample's people stand in several sequences on purpose: nobody is skipped for that */
    schedule: { skipDays: null },
    own: [0, 1],
    state: "active",
    people: 10
  },
  {
    id: "s2",
    ready: "r5",
    name: () => "Contract managers, paid message first",
    need: ["", 0],
    own: [1],
    state: "active",
    people: 7,
    was: { ready: "r5", people: 24 },
    story: [
      [3, 2, 9, 1],
      [0, 1, 9, 1],
      [5, 3, 12, 1],
      [1, 3, 12],
      [4, 2, 6],
      [6, 2, 5],
      [7, 0, 0]
    ],
    /* senior people are written to early and late in the day, and not on a Friday afternoon */
    schedule: {
      week: [
        [
          [480, 720],
          [1020, 1140]
        ],
        [
          [480, 720],
          [1020, 1140]
        ],
        [[480, 720]],
        [
          [480, 720],
          [1020, 1140]
        ],
        [[540, 720]],
        [],
        []
      ],
      perDay: 15,
      newPerDay: 5,
      /* its people are in the first sequence too: written to again on purpose */
      skipDays: null
    }
  },
  {
    id: "s3",
    ready: "r4",
    name: () => "Contract managers to keep for later",
    need: null,
    /* the sample's people stand in several sequences on purpose: nobody is skipped for that */
    schedule: { skipDays: null },
    own: [2, 0],
    state: "active",
    people: 7,
    was: { ready: "r2", people: 41 },
    story: [
      [0, 2, 14, 1],
      [3, 3, 15, 2],
      [1, 3, 18],
      [5, 2, 3],
      [4, 2, 7],
      [7, 2, 4],
      [6, 0, 0]
    ],
    steps: KEEP
  },
  {
    id: "s4",
    ready: "r6",
    name: () => `Contract managers, ${email} only`,
    need: ["", 0],
    /* the sample's people stand in several sequences on purpose: nobody is skipped for that */
    schedule: { skipDays: null },
    own: [3],
    state: "active",
    people: 5,
    was: { ready: "r6", people: 18 },
    story: [
      [7, 2, 20, 1],
      [4, 1, 3],
      [6, 1, 3],
      [1, 2, 8],
      [3, 0, 0]
    ]
  },
  {
    id: "s5",
    ready: "r3",
    name: () => "Open to work, quick reply",
    need: ["", 0],
    own: [0],
    state: "paused",
    people: 4,
    was: { ready: "r3", people: 12 },
    story: [
      [5, 2, 16, 1],
      [1, 1, 15, 1],
      [6, 2, 14],
      [3, 2, 19]
    ]
  },
  {
    id: "s6",
    ready: "r4",
    name: () => "Grid operator, contact again after 90 days",
    need: ["Bid Manager", 1],
    own: [1, 2],
    state: "draft",
    people: 0,
    was: { ready: "r4", people: 0 }
  }
];

type People = { id: string; stage: string }[];
/** a day `ago` days back at nine; weekdays only: what falls on a weekend went on the Friday */
function sentOn(now: Date, ago: number) {
  const on = new Date(now.getTime() - ago * 864e5);
  on.setUTCDate(on.getUTCDate() - ([2, 0, 0, 0, 0, 0, 1][on.getUTCDay()] ?? 0));
  on.setUTCHours(8, 0, 0, 0);
  return on.toISOString();
}
/** the people of a sample sequence and what happened to each, on the sequence's own steps */
export function storyOf(steps: Step[], story: Story, people: People, now: Date = new Date()) {
  const enrolled: string[] = [],
    runs: { [person: string]: Run } = {};
  for (const [at, done, ago, replied] of story) {
    const id = people[at]?.id;
    if (id === undefined) continue;
    enrolled.push(id);
    const n = Math.min(done, steps.length);
    if (!n) continue;
    let wait = 0;
    const went = steps.slice(0, n).map((step, i) => {
      wait += i ? step.d : 0;
      return [i, { ch: step.ch, at: "09:00", on: sentOn(now, Math.max(1, ago - wait)), dry: false }];
    });
    runs[id] = {
      ...(steps[0].ch === "inv" ? { accepted: true } : {}),
      ...(replied ? { stopped: "replied", interested: replied === 1 } : {}),
      steps: Object.fromEntries(went)
    };
  }
  return { enrolled, runs };
}
const answeredRun = (r: Run) => r.stopped === "replied";
/** every figure of a line, counted from its list and its record */
export function withPeople(s: Seq, held: { enrolled: string[]; runs: { [person: string]: Run } }): Seq {
  const all = Object.values(held.runs);
  return Object.assign(s, {
    people: held.enrolled.length,
    sent: all.reduce((a, r) => a + Object.keys(r.steps ?? {}).length, 0),
    replied: all.filter(answeredRun).length,
    real: true
  });
}

/** the sample as it is first saved, its lines without their people yet (firstDoc) */
export const sampleList = (own: Own[], N: Need[], readyOf: (id: string) => Ready): Seq[] =>
  own.map(({ id, ready, name, need, own, state, people, steps, schedule }) => ({
    id,
    name: name(N),
    need: need && (N.find(n => n.need === need[0])?.i ?? need[1]),
    steps: steps ?? readyOf(ready).steps,
    own,
    state,
    people,
    sent: 0,
    replied: 0,
    ready: readyOf(ready).name,
    real: true,
    ...(schedule ? { schedule } : {})
  }));

/** The sample's sequences with their texts. `untouched`: the steps, state and people of one nobody changed, by which data.ts tells it from
 *  one a person made their own; built once per id, as the check runs on every read of the list. */
export function sampleOf(readyOf: (id: string) => Ready, withTexts: (steps: Step[]) => Step[], email: string) {
  const own = sampleSequences(email),
    known: { [id: string]: { state: string; holds(people: number, steps: string): boolean } | null } = {};
  const said = (steps: Step[]) => JSON.stringify(withTexts(steps));
  return {
    untouched(id: string) {
      const o = own.find(x => x.id === id);
      if (known[id] === undefined) {
        const now = o && said(o.steps ?? readyOf(o.ready).steps),
          then = o?.was && said(readyOf(o.was.ready).steps);
        known[id] = o
          ? {
              state: o.state,
              holds: (n: number, steps: string) =>
                (n === o.people && steps === now) || (n === o.was?.people && steps === then)
            }
          : null;
      }
      return known[id];
    },
    story: (id: string) => own.find(o => o.id === id)?.story,
    list: (N: Need[]) =>
      sampleList(
        own.map(o => ({ ...o, steps: o.steps && withTexts(o.steps) })),
        N,
        id => ({ ...readyOf(id), steps: withTexts(readyOf(id).steps) })
      )
  };
}

/** what the first sequence did, as its figures say it: ten invitations, five messages and two emails, and three people who replied.
 * Those whose stage says they replied, or were interviewed since, come first. */
export function sampleRuns(
  people: { id: string; stage: string }[],
  replied: string,
  now: Date = new Date()
): { [personId: string]: Run } {
  const sent = (ch: string, daysAgo: number) => {
    const on = new Date(now.getTime() - daysAgo * 864e5);
    /* weekdays only: what falls on a weekend went on the Friday */
    on.setUTCDate(on.getUTCDate() - ([2, 0, 0, 0, 0, 0, 1][on.getUTCDay()] ?? 0));
    on.setUTCHours(8, 0, 0, 0);
    return { ch, at: "09:00", on: on.toISOString(), dry: false };
  };
  const told: Run[] = [
    { accepted: true, stopped: "replied", interested: true, steps: { 0: sent("inv", 16), 1: sent("msg", 13) } },
    {
      accepted: true,
      stopped: "replied",
      interested: true,
      steps: { 0: sent("inv", 16), 1: sent("msg", 13), 2: sent("out", 9) }
    },
    { accepted: true, stopped: "replied", steps: { 0: sent("inv", 16), 1: sent("msg", 12), 2: sent("out", 8) } },
    { accepted: true, steps: { 0: sent("inv", 5), 1: sent("msg", 2) } },
    { accepted: true, steps: { 0: sent("inv", 5), 1: sent("msg", 2) } }
  ];
  const answered = (p: { stage: string }) => p.stage === replied || p.stage === "Interview",
    first = [...people.filter(answered), ...people.filter(p => !answered(p))];
  return Object.fromEntries(
    first.map(({ id }, i) => [id, told[i] ?? { accepted: i % 3 !== 0, steps: { 0: sent("inv", 5) } }])
  );
}

/** Gives each sample line its people and their record, and counts its figures from them: the first sequence holds everyone of
 *  the data. A line that already has a list is left as it is. No people (the real sequences are never filled): only the parts a
 *  saved document may miss. */
export function holdPeople(
  doc: SeqDoc,
  people: People | null,
  replied: string,
  storyFor: (id: string) => Story | undefined
): SeqDoc {
  doc.enrolled ||= {};
  doc.runs ||= {};
  for (const s of people ? doc.list : []) {
    if (!people || doc.enrolled[s.id]) continue;
    const story = storyFor(s.id),
      held =
        s.id === "s1"
          ? { enrolled: people.map(p => p.id), runs: sampleRuns(people, replied) }
          : story && storyOf(s.steps, story, people);
    if (!held) continue;
    doc.enrolled[s.id] = held.enrolled;
    doc.runs[s.id] = held.runs;
    withPeople(s, held);
  }
  return doc;
}

/** the document before anything was saved */
export const firstDoc = (list: Seq[], people: People, replied: string, storyFor: (id: string) => Story | undefined) =>
  holdPeople({ list, enrolled: {}, runs: {}, tests: [] }, people, replied, storyFor);

/* What answers a criterion in the person's own data: the jobs, diplomas, certificates, languages and sentences that show it, with the
   words to mark. Only what the app holds is shown; a criterion the profile does not show has no proof, and the reading's own sentence
   stands there. Pure: no page, no store. */

export type Profile = {
  summary?: string;
  positions?: {
    title: string | null;
    company: string;
    from?: number | string | null;
    to?: number | string | null;
    location?: string;
    description?: string;
    website?: string;
  }[];
  education?: { degree?: string; field?: string; school: string; from?: number | null; to?: number | null }[];
  certifications?: { name: string; by?: string }[];
  languages?: (string | { name?: string; nameText?: string; level?: string })[];
};
export type Asked = { name: string; def?: string; keys?: string[] };
export type Item = {
  kind: "job" | "school" | "certificate" | "language" | "about";
  title: string;
  sub: string;
  when: string;
  quote: string;
  /** the words of the criterion found in the title and the sentence */
  words: string[];
  /** a language: 0 not stated, 1 basic, 2 working, 3 fluent, 4 native */
  level?: number;
  site?: string;
};
export type Proof = { short: string; items: Item[]; more: number };

const LANGUAGES = ["English", "Dutch", "French", "German", "Spanish", "Italian", "Portuguese", "Polish", "Arabic"];
const STOP = new Set(
  "years year with and the or for in of a an at on to have must nice experience least minimum about equivalent project projects knowledge".split(
    " "
  )
);
const DEGREES: [RegExp, string][] = [
  [/ph\.?d|doctor/i, "PhD"],
  [/mba|business administration/i, "MBA"],
  [/master/i, "Master"],
  [/engineer|ing[eé]nieur/i, "Engineer"],
  [/bachelor|licen[cs]/i, "Bachelor"]
];

const sentences = (t = "") => (t.match(/[^.!?]+[.!?]?/g) ?? []).map(s => s.trim()).filter(Boolean);
const stem = (w: string) => w.toLowerCase().slice(0, 6);
/** the words of a criterion worth looking for */
export const keysOf = (c: Asked) => [
  ...new Set(
    [...(c.keys ?? []), ...(c.name.match(/\p{L}+/gu) ?? [])]
      .map(w => w.toLowerCase())
      .filter(w => w.length > 2 && !STOP.has(w))
  )
];
/** the words of a text that begin as one of the keys does */
export const found = (text: string, keys: string[]) => {
  const stems = keys.map(stem);
  return (text.match(/\p{L}+/gu) ?? []).filter(w => stems.some(s => w.length >= s.length && stem(w).startsWith(s)));
};
const year = (v: unknown, now: number) =>
  /today|now/i.test(String(v)) ? now : Number(String(v ?? "").match(/\d{4}/)?.[0]) || 0;
export const whenOf = (from: unknown, to: unknown) => {
  const a = String(from ?? "").match(/\d{4}/)?.[0] ?? "",
    b = /today|now/i.test(String(to)) ? "now" : (String(to ?? "").match(/\d{4}/)?.[0] ?? "");
  return a && b && a !== b ? `${a} to ${b}` : a || b;
};
const item = (kind: Item["kind"], title: string, sub: string, more: Partial<Item> = {}): Item => ({
  kind,
  title,
  sub,
  when: "",
  quote: "",
  words: [],
  ...more
});

const levelOf = (l = "") =>
  /native|bilingual/i.test(l)
    ? 4
    : /full|fluent/i.test(l)
      ? 3
      : /professional|working(?!_)/i.test(l) && !/limited/i.test(l)
        ? 2
        : l
          ? 1
          : 0;
function languages(c: Asked, p: Profile): Proof | null {
  /* in the order the criterion names them */
  const asked = LANGUAGES.filter(l => new RegExp(`\\b${l}\\b`, "i").test(c.name)).sort(
    (a, b) => c.name.toLowerCase().indexOf(a.toLowerCase()) - c.name.toLowerCase().indexOf(b.toLowerCase())
  );
  if (!asked.length) return null;
  const has = (p.languages ?? []).map(x =>
    typeof x === "string" ? { name: x, level: "" } : { name: x.nameText ?? x.name ?? "", level: x.level ?? "" }
  );
  const items = asked.map(name => {
    const l = has.find(x => x.name.toLowerCase().startsWith(name.toLowerCase()));
    return item("language", name, "", { level: l ? levelOf(l.level) || 1 : 0 });
  });
  const missing = items.filter(x => !x.level).map(x => x.title);
  return { short: missing.length ? `${missing.join(", ")} missing` : "All spoken", items, more: 0 };
}

function degrees(c: Asked, p: Profile): Proof | null {
  if (!/degree|master|bachelor|diploma|ph\.?d|university|mba/i.test(c.name)) return null;
  const rank = (t: string) => {
    const i = DEGREES.findIndex(([r]) => r.test(t));
    return i < 0 ? DEGREES.length : i;
  };
  const all = [...(p.education ?? [])]
    .filter(e => e.degree || e.field)
    .sort((a, b) => rank(a.degree ?? "") - rank(b.degree ?? ""));
  const items = all.map(e =>
    item("school", [e.degree, e.field].filter(Boolean).join(", "), e.school, {
      when: whenOf(e.from, e.to),
      words: found([e.degree, e.field].join(" "), keysOf(c))
    })
  );
  return {
    short: items.length ? (DEGREES[rank(all[0]?.degree ?? "")]?.[1] ?? "Diploma") : "",
    items,
    more: Math.max(0, items.length - 2)
  };
}

const jobItem = (j: NonNullable<Profile["positions"]>[number], keys: string[], quote: string) => {
  const q = quote || sentences(j.description).find(s => found(s, keys).length) || "";
  return item("job", j.title ?? "", j.company, {
    when: whenOf(j.from, j.to),
    quote: q,
    words: found(`${j.title ?? ""} ${q}`, keys),
    site: j.website
  });
};

/** `evidence`: what the reading quoted or said; `now`: this year */
export function proofFor(c: Asked, evidence: string, p: Profile, now: number): Proof {
  const special = languages(c, p) ?? degrees(c, p);
  if (special) return special;
  const keys = keysOf(c),
    said = evidence.replace(/[.\s]+$/, "").toLowerCase(),
    jobs = p.positions ?? [],
    quoted = said.length > 8 ? jobs.find(j => (j.description ?? "").toLowerCase().includes(said)) : undefined,
    quote = quoted ? (sentences(quoted.description).find(s => s.toLowerCase().includes(said)) ?? "") : "",
    shows = jobs.filter(j => j === quoted || found(`${j.title ?? ""} ${j.description ?? ""}`, keys).length),
    first = [...(quoted ? [quoted] : []), ...shows.filter(j => j !== quoted)];
  const total = shows.reduce((a, j) => a + Math.max(0, year(j.to, now) - year(j.from, now)), 0),
    long = total ? `${total} ${total === 1 ? "year" : "years"}` : "";
  if (/\d+\+? *years?/i.test(c.name)) {
    return {
      short: shows.length ? long || "In a job" : "",
      items: first.map(j => jobItem(j, keys, j === quoted ? quote : "")),
      more: Math.max(0, first.length - 3)
    };
  }
  const certificates = (p.certifications ?? [])
      .filter(x => found(x.name, keys).length)
      .map(x => item("certificate", x.name, x.by ?? "", { words: found(x.name, keys) })),
    about = [
      said.length > 8 ? sentences(p.summary).find(s => s.toLowerCase().includes(said)) : undefined,
      ...sentences(p.summary)
    ]
      .filter((s): s is string => !!s && found(s, keys).length > 0)
      .slice(0, 1)
      .map(s => item("about", "About", "", { quote: s, words: found(s, keys) })),
    items = [...first.map(j => jobItem(j, keys, j === quoted ? quote : "")), ...certificates, ...about],
    lead = quoted ? items[0] : (certificates[0] ?? items[0]),
    shown = lead ? [lead, ...items.filter(x => x !== lead)] : [];
  return {
    short: !lead
      ? ""
      : lead.kind === "certificate"
        ? "Certificate"
        : lead.kind === "job"
          ? long || "In a job"
          : "In the About",
    items: shown,
    more: Math.max(0, items.length - 3)
  };
}

/** a job's text as short points: one a line, a bullet or a sentence */
export const pointsOfText = (t = "") =>
  t
    .split(/\n|•|(?:^|\s)[-–*]\s/)
    .flatMap(sentences)
    .filter(s => s.length > 1);

/** the criteria that jobs show, to filter the experience by, each with the places of those jobs in the list */
export const filtersOf = (
  criteria: (Asked & { id: string })[],
  jobs: { title?: string | null; text?: string; description?: string }[]
) =>
  criteria
    .filter(
      c =>
        !LANGUAGES.some(l => c.name.includes(l)) &&
        !/degree|master|bachelor|diploma|ph\.?d|university|mba/i.test(c.name)
    )
    .map(c => {
      const keys = keysOf(c),
        name = c.name.replace(/^\d+\+? *years?( of| in)? */i, "");
      return {
        id: c.id,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        keys,
        jobs: jobs.flatMap((j, i) =>
          found(`${j.title ?? ""} ${j.text ?? j.description ?? ""}`, keys).length ? [i] : []
        )
      };
    })
    .filter(f => f.jobs.length);

const PLAIN = new Set(
  "roles role work works working worked now currently today experience years year with and the for his her their has have".split(
    " "
  )
);
/** the reason on top is worth its place only when at least two of its words stand in no criterion and no proof */
export function saysMore(reason: string, said: string[]) {
  const known = new Set((said.join(" ").match(/\p{L}+/gu) ?? []).map(stem));
  return (
    (reason.match(/\p{L}{3,}/gu) ?? []).filter(
      w => !PLAIN.has(w.toLowerCase()) && !STOP.has(w.toLowerCase()) && !known.has(stem(w))
    ).length >= 2
  );
}

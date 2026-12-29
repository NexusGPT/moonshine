/* What a file would add: the one function that reads the file, finds where its columns go, and says who is new, who is already
   here and which lines cannot be read. The check and the add both call it, so the figure on the button is the people added.

   A line is already here, the first match wins: by an e-mail address, when the two names share a word (a mailbox can be of a whole
   company), by a LinkedIn address, and, when no address of the two can be compared, by the same name and company (sameName). The same
   comparisons inside the file make "twice", where the first line stays.
   Read against the people of the copy that are not removed (the CRM's and the earlier files') and the app's own people. */

import { z } from "zod";
import {
  type ImportCheck,
  type ImportColumn,
  type ImportField,
  type KnownBy,
  MAX_COLUMNS,
  MAX_LINES,
  MAX_SIGNS,
  type Unread
} from "../../../../src/contracts/import.ts";
import { employerKey } from "../../../../src/at-client.ts";
import { plain } from "../../crm-copy/common.ts";
import { appKey, copyKey, linkKeys, mailKey } from "../../crm-copy/file-opt-outs.ts";
import { currentEmployer, JOBS, nameKey } from "../../crm-copy/doubles.ts";
import { matchLinkSql } from "../../crm-copy/person-linkedin.ts";
import type { Queryable } from "../../crm-copy/schema.ts";
import { FILE_SOURCE } from "../../crm-copy/sources.ts";
import type { Rows } from "../../db/database.ts";
import { handleSql } from "../../found/identity.ts";
import { peopleOf } from "../../schedule/sequences.ts";
import { handleIn, isProtectedHeading, mailsOf, matchColumns, MOST, optedOut, saysOfMail } from "./columns.ts";
import { readCsv } from "./csv.ts";

/** A file that cannot be imported at all. The message is what the person reads. */
export class FileRefusal extends Error {}

/** A line of the file that holds. */
export type FilePerson = {
  line: number;
  first: string | null;
  last: string | null;
  name: string;
  emails: string[];
  /** the name its LinkedIn address ends with */
  handle: string | null;
  title: string | null;
  company: string | null;
  town: string | null;
  country: string | null;
  phone: string | null;
  skills: string | null;
  /** null when the file does not say */
  noEmail: boolean | null;
  doNotContact: boolean | null;
};

/** How many of a list the answer names. */
const SHOWN = 50;
const LONGEST = 500;
const LONGEST_NAME = 200;

/** A value as it is kept: on one line, with no control sign (Postgres refuses U+0000, and one would fail the whole import), cut.
    An apostrophe before = + - @ is the one our own export adds. */
function clean(value: string | undefined, longest = LONGEST): string | null {
  const said = (value ?? "")
    .slice(0, longest * 4)
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cs}]/gu, "")
    .replace(/ +/g, " ")
    .trim()
    .replace(/^'(?=[=+\-@])/, "")
    .slice(0, longest)
    .replace(/\p{Cs}$/u, "") /* a sign the cut parted in two */
    .trim();
  return said || null;
}

/** This many names with a comma are no list of people who all have a title after their name. */
const MANY = 5;
/** Whether a column of names is written "Last, First": nearly each holds a comma, and one word stands before it in one of them, or they
    are many (two last names each, in Spanish). "John Smith, MBA" stands among names with no comma. */
function lastFirst(names: (string | null)[]) {
  const said = names.filter(name => name !== null && /[ ,]/.test(name)),
    before = said.flatMap(name =>
      name?.includes(",") ? name.slice(0, name.indexOf(",")).trim().split(" ").length : []
    );
  return before.length >= said.length * MOST && (before.includes(1) || before.length >= MANY);
}
/** "Last, First" when the column is written so or one word stands before the comma; else the last word is the last name, and what
    follows a comma is a title, no part of the name. */
function split(full: string, commas: boolean): [string | null, string | null] {
  const [before, after = null] = full.split(",").map(part => part.trim());
  if (before && after !== null && (commas || !before.includes(" "))) return [after || null, before];
  const words = (before || after || full).split(" ");
  return words.length > 1 ? [words.slice(0, -1).join(" "), words[words.length - 1]] : [words[0], null];
}

/** The person of a line, or null when it names nobody. */
function personOf(line: number, cells: string[], at: Map<ImportField, number>, commas: boolean): FilePerson | null {
  const cell = (field: ImportField) => {
      const place = at.get(field);
      return place === undefined ? undefined : cells[place];
    },
    value = (field: ImportField) => clean(cell(field)),
    named = (field: ImportField) => clean(cell(field), LONGEST_NAME),
    full = named("name"),
    lastName = named("lastName"),
    [first, last] = lastName || !full ? [named("firstName"), lastName] : split(full, commas),
    name = [first, last].filter(Boolean).join(" ");
  if (!/[\p{L}\p{N}]/u.test(name)) return null;
  const emails = mailsOf(value("email") ?? "").map(mail => mail.toLowerCase());
  return {
    line,
    first,
    last,
    name,
    emails: [...new Set(emails)],
    handle: handleIn(value("linkedin") ?? ""),
    title: value("title"),
    company: value("company"),
    town: value("town"),
    country: value("country"),
    phone: value("phone"),
    /* a list in a cell can have a line for each */
    skills: clean(cell("skills")?.replace(/[\r\n]+/g, ", ")),
    noEmail: optedOut(value("noEmail")),
    doNotContact: optedOut(value("doNotContact"))
  };
}

/** The LinkedIn address of a handle, as it is stored. */
export const linkOf = (handle: string) => `https://www.linkedin.com/in/${encodeURIComponent(handle)}`;

const wordsOf = (name: string | null | undefined) =>
  plain(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const nameOf = (name: string | null | undefined) => nameKey(wordsOf(name));
const NOWHERE = "";
const employerOf = (company: string | null | undefined) => (company && employerKey(company)) || NOWHERE;
/** The numbers of a person, by their end: a country code and a 0 come and go.
    shortcut: a cell with two numbers is read by its last one; read both when a file has them. */
const numbersOf = (phones: unknown[]) =>
  phones.flatMap(phone => (typeof phone === "string" ? phone.replace(/\D/g, "").slice(-8) : "") || []);

/** The keys a person of this name stands under at an address, and those that find them: the two names share a word, which is the first or
    the last of one of them ("van" is not), nor an initial. Someone with no name is whoever has the address. */
function atMail(mail: string, name: string | null | undefined) {
  const all = wordsOf(name),
    long = all.filter(w => w.length > 1),
    words = long.length ? long : all,
    outer = words.filter(w => w === all[0] || w === all[all.length - 1]),
    ends = outer.length ? outer : words,
    keys = (part: string, of: string[]) => of.map(w => JSON.stringify([mail, part, w])),
    unnamed = JSON.stringify([mail]);
  return {
    stands: words.length ? [...keys("any", words), ...keys("end", ends)] : [unnamed],
    finds: [unnamed, ...keys("any", ends), ...keys("end", words)]
  };
}

/** Someone as they are compared by their name. file: of a file, this one or an earlier one. */
type Named<Who> = {
  who: Who;
  has: Pick<FilePerson, "emails" | "handle">;
  company: string;
  phones: string[];
  file: boolean;
};
/** Who is known, by each of the three. */
type Known<Who> = { mails: Map<string, Who[]>; handles: Map<string, Who[]>; names: Map<string, Named<Who>[]> };
const nobody = <Who>(): Known<Who> => ({ mails: new Map(), handles: new Map(), names: new Map() });
function put<T>(by: Map<string, T[]>, key: string, one: T) {
  const had = by.get(key);
  if (had) had.push(one);
  else by.set(key, [one]);
}
function putMail<Who>(known: Known<Who>, mail: string, name: string | null | undefined, who: Who) {
  for (const key of atMail(mail, name).stands) put(known.mails, key, who);
}
/** Those of one name who are this person, when neither the addresses with @ nor the LinkedIn ones of the two can be compared: at the same
    company; when one of the two has none, by the phone; with nothing to compare, someone of a file only: two people of the CRM are never
    taken for one. */
function sameName<Who>(p: FilePerson, others: Named<Who>[]): Who[] {
  const company = employerOf(p.company),
    phones = numbersOf([p.phone]);
  return others
    .filter(o => {
      if ((p.emails.length && o.has.emails.length) || (p.handle && o.has.handle)) return false;
      if (company && o.company) return company === o.company;
      if (phones.length && o.phones.length) return phones.some(n => o.phones.includes(n));
      return o.file && company === o.company;
    })
    .map(o => o.who);
}
/** What says that this person is known, and everybody an address or the name of theirs stands for. */
function knownBy<Who>(p: FilePerson, known: Known<Who>): { by: KnownBy; who: Who[] } | null {
  const mails = p.emails.flatMap(mail => atMail(mail, p.name).finds.flatMap(key => known.mails.get(key) ?? [])),
    handles = (p.handle && known.handles.get(p.handle)) || [],
    names = mails.length || handles.length ? [] : sameName(p, known.names.get(nameOf(p.name)) ?? []),
    who = [...new Set([...mails, ...handles, ...names])];
  return who.length ? { by: mails.length ? "email" : handles.length ? "linkedin" : "name", who } : null;
}
/** Remembers the addresses of a line as this person's. */
function rememberAt(
  who: FilePerson,
  { emails, handle }: Pick<FilePerson, "emails" | "handle">,
  known: Known<FilePerson>
) {
  for (const mail of emails) putMail(known, mail, who.name, who);
  if (handle) put(known.handles, handle, who);
}
function remember(p: FilePerson, known: Known<FilePerson>) {
  rememberAt(p, p, known);
  const more = { company: employerOf(p.company), phones: numbersOf([p.phone]), file: true };
  put(known.names, nameOf(p.name), { who: p, has: p, ...more });
}

const texts = z.array(z.string()).catch([]);
/** The filled texts of a stored list. */
const textsOf = (list: unknown) => texts.parse(list).filter(text => text.trim());

/** Those of the copy that are one of these people, by the key an opt-out of theirs is kept under (file-opt-outs.ts). */
async function inCopy(db: Queryable, people: FilePerson[], known: Known<string>) {
  const mails = people.flatMap(p => p.emails),
    handles = new Set(people.flatMap(p => p.handle ?? []));
  if (mails.length) {
    const { rows }: Rows<{ mail: string; id: string; nameSearch: string | null }> = await db.query(
      `select distinct f.mail, b.id, b.name_search from crm_person b
         cross join lateral jsonb_array_elements_text(case when jsonb_typeof(b.emails) = 'array' then b.emails else '[]'::jsonb end) e
         join unnest($1::text[]) f(mail) on f.mail = lower(btrim(e))
       where b.removed_at is null`,
      [mails]
    );
    for (const { mail, id, nameSearch } of rows) putMail(known, mail, nameSearch, copyKey(id));
  }
  if (handles.size) {
    /* a CRM keeps an address with an accent as it is or as %C3%A9 */
    const written = [...handles].flatMap(h => [h, encodeURIComponent(h).toLowerCase()]);
    const { rows }: Rows<{ handle: string; id: string }> = await db.query(
      `select distinct f.handle, b.id from crm_person b
         join unnest($1::text[]) f(handle) on f.handle = ${handleSql(matchLinkSql("b.linkedin_url", "b.id"))}
       where b.removed_at is null`,
      [written]
    );
    for (const { handle, id } of rows) put(known.handles, handleIn(`linkedin.com/in/${handle}`) ?? handle, copyKey(id));
  }
  const names = new Set(people.flatMap(p => (knownBy(p, known) ? [] : nameOf(p.name))));
  if (!names.size) return;
  const { rows: all }: Rows<{ id: string; nameSearch: string }> = await db.query(
      "select id, name_search from crm_person where removed_at is null"
    ),
    same = all.filter(r => names.has(nameOf(r.nameSearch))).map(r => r.id);
  if (!same.length) return;
  type Row = {
    id: string;
    nameSearch: string;
    emails: unknown;
    phones: unknown;
    handle: string | null;
    file: boolean;
    jobs: unknown;
  };
  const { rows }: Rows<Row> = await db.query(
    `select id, name_search, emails, phones, ${handleSql(matchLinkSql("p.linkedin_url", "p.id"))} as handle,
       coalesce(raw_list ->> 'connector' = $2, false) as file, ${JOBS} as jobs
     from crm_person p where id = any($1::text[])`,
    [same, FILE_SOURCE]
  );
  for (const r of rows)
    put(known.names, nameOf(r.nameSearch), {
      who: copyKey(r.id),
      has: { emails: textsOf(r.emails), handle: r.handle },
      company: employerOf(currentEmployer(r.jobs)),
      phones: numbersOf(textsOf(r.phones)),
      file: r.file
    });
}

/** The app's own people, found by a search or added by hand, the same way. Answers what else each is known by. */
async function inApp(db: Queryable, known: Known<string>): Promise<Map<string, string[]>> {
  const also = new Map<string, string[]>();
  for (const [id, p] of await peopleOf(db)) {
    if (p.removed) continue;
    const who = appKey(id),
      keys: string[] = [],
      has: Named<string>["has"] = { emails: [], handle: null };
    also.set(who, keys);
    const c = p.contact ?? {};
    for (const v of [c.workEmail, c.personalEmails, c.recommendedPersonalEmail, c.emails, p.email, p.emails].flat()) {
      const mail = typeof v === "string" ? v : v?.address;
      const address = typeof mail === "string" ? mail.trim().toLowerCase() : "";
      if (!address) continue;
      putMail(known, address, p.name, who);
      has.emails.push(address);
      keys.push(mailKey(address));
    }
    for (const link of [p.linkedin, p.linkedin_url, p.url]) {
      const handle = typeof link === "string" ? handleIn(link) : null;
      if (!handle) continue;
      put(known.handles, handle, who);
      has.handle = handle;
      keys.push(...linkKeys(handle));
    }
    const phones = numbersOf([c.mobilePhone, c.phoneNumbers, c.phones].flat());
    put(known.names, nameOf(p.name), { who, has, company: employerOf(p.positions?.[0]?.company), phones, file: false });
  }
  return also;
}

/** What the lines of the copy are known by besides their key: an opt-out has to outlive a line that is erased. */
async function addressesOf(db: Queryable, who: string[]): Promise<string[]> {
  if (!who.length) return [];
  const { rows }: Rows<{ mails: unknown; handle: string | null }> = await db.query(
    `select b.emails as mails, ${handleSql(matchLinkSql("b.linkedin_url", "b.id"))} as handle
     from crm_person b join unnest($1::text[]) k on k = 'copy:' || b.id`,
    [who]
  );
  return rows.flatMap(r => {
    const handle = r.handle && (handleIn(`linkedin.com/in/${r.handle}`) ?? r.handle);
    return [...textsOf(r.mails).map(mail => mailKey(mail.trim().toLowerCase())), ...(handle ? linkKeys(handle) : [])];
  });
}
/** Which of these the CRM or an earlier file already says opted out. */
async function alreadyOut(db: Queryable, who: string[]): Promise<Set<string>> {
  if (!who.length) return new Set();
  const { rows }: Rows<{ key: string }> = await db.query(
    `select key from file_opt_out where key = any($1::text[])
     union select 'copy:' || id from crm_person where no_email and 'copy:' || id = any($1::text[])`,
    [who]
  );
  return new Set(rows.map(r => r.key));
}

/** Which of these the CRM, or their own file, marks "Do not contact". */
async function alreadyStopped(db: Queryable, who: string[]): Promise<Set<string>> {
  if (!who.length) return new Set();
  const { rows }: Rows<{ key: string }> = await db.query(
    "select 'copy:' || id as key from crm_person where do_not_contact and 'copy:' || id = any($1::text[])",
    [who]
  );
  return new Set(rows.map(r => r.key));
}

/** What the file would add, the people themselves, the keys of those already here, and those under which their opt-outs are kept. */
export async function checkFile(
  db: Queryable,
  { text, columns }: { text: string; columns?: (ImportField | null)[] }
): Promise<{ answer: ImportCheck; people: FilePerson[]; known: string[]; optOuts: string[] }> {
  if (text.length > MAX_SIGNS) throw new FileRefusal("This file is over 5 MB.");
  const { headings, lines } = readCsv(text, MAX_LINES);
  if (!lines.length) throw new FileRefusal("This file is empty.");
  if (lines.length > MAX_LINES) throw new FileRefusal("This file is over 20,000 lines.");
  if (headings.length > MAX_COLUMNS) throw new FileRefusal("This file has over 500 columns.");

  const good = lines.filter(l => !l.broken).map(l => l.cells),
    kept = headings.map(h => isProtectedHeading(h)),
    to = columns ? headings.map((_, i) => (kept[i] ? null : (columns[i] ?? null))) : matchColumns(headings, good),
    at = new Map(to.flatMap((field, i): [ImportField, number][] => (field ? [[field, i]] : []))),
    full = at.get("name"),
    commas = full !== undefined && lastFirst(good.map(cells => clean(cells[full], LONGEST_NAME)));

  const unread: { line: number; why: Unread }[] = [],
    inFile = nobody<FilePerson>(),
    once: FilePerson[] = [];
  for (const { line, cells, broken } of lines) {
    const p = broken ? null : personOf(line, cells, at, commas);
    if (!p) unread.push({ line, why: broken ? "broken" : "no-name" });
    else {
      const twice = knownBy(p, inFile);
      if (twice) {
        unread.push({ line, why: "twice" });
        /* the line goes, the opt-outs it holds do not, nor an address the first line lacks */
        for (const one of twice.who) {
          one.noEmail = p.noEmail || one.noEmail;
          one.doNotContact = p.doNotContact || one.doNotContact;
        }
        const [one, another] = twice.who;
        if (twice.by === "name" && !another) {
          one.emails.push(...p.emails);
          one.handle ??= p.handle;
          rememberAt(one, p, inFile);
        }
      } else {
        remember(p, inFile);
        once.push(p);
      }
    }
  }

  const known = nobody<string>(),
    here: ImportCheck["here"]["first"] = [],
    people: FilePerson[] = [],
    hereAs: string[] = [],
    out: { p: FilePerson; who: string[] }[] = [];
  let also = new Map<string, string[]>();
  if (once.length) {
    await inCopy(db, once, known);
    also = await inApp(db, known);
  }
  for (const p of once) {
    const had = knownBy(p, known);
    if (!had) people.push(p);
    else {
      here.push({ name: p.name, by: had.by });
      hereAs.push(...had.who);
      /* who is not to be contacted gets no e-mail either: for someone already here, that half is all a file can say */
      if (p.noEmail || p.doNotContact) out.push({ p, who: had.who });
    }
  }
  const who = out.flatMap(o => o.who),
    already = await alreadyOut(db, who),
    stopped = await alreadyStopped(db, who),
    optOuts = [
      ...who,
      ...who.flatMap(key => also.get(key) ?? []),
      ...(await addressesOf(db, who)),
      ...out.flatMap(({ p }) => [...p.emails.map(mailKey), ...(p.handle ? linkKeys(p.handle) : [])])
    ];

  const answer: ImportCheck = {
    columns: headings.flatMap((h, i): ImportColumn[] => {
      const sample = clean(good.find(cells => cells[i]?.trim())?.[i]) ?? "",
        heading = clean(h) ?? "";
      if (!heading && !sample) return [];
      if (kept[i]) return [{ at: i, heading, sample: "", to: null, protected: true }];
      const aboutMail =
        !to[i] &&
        saysOfMail(
          h,
          good.map(cells => cells[i] ?? "")
        );
      return [{ at: i, heading, sample, to: to[i], ...(aboutMail ? { aboutMail } : {}) }];
    }),
    add: people.length,
    here: { n: here.length, first: here.slice(0, SHOWN) },
    optOuts: out.filter(o => o.who.some(key => !already.has(key))).length,
    onlyEmail: out.filter(o => o.p.doNotContact && !o.who.some(key => stopped.has(key))).length,
    unread: { n: unread.length, first: unread.slice(0, SHOWN) }
  };
  return { answer, people, known: hereAs, optOuts: [...new Set(optOuts)] };
}

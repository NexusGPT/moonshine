/* Whether a sequence may write to a person, by everybody the app holds who is the same person as far as anyone can tell: the app may
   have them twice, found on the web with a LinkedIn address and copied from the CRM without one, and their e-mail address tells. */
import type { Queryable } from "../db/database.ts";
import { contactedIn } from "../../../src/contracts/held.ts";
import { handleOf, handleOfValue } from "../found/identity.ts";
import { contactRules } from "../routes/v3/similar.ts";
import { markedDoNotContact } from "../usecases/outreach/no-email.ts";
import { addressOf, crmIdOf, everyMail, ruleOf, str } from "./person.ts";
import { went } from "./sequences.ts"; /* used at call time only: sequences.ts imports this file */
import type { CampaignRecord, JobPerson, PersonRun, SentStep, SequencesDoc, Why } from "./stored-docs.ts";

const low = (mail: string) => mail.trim().toLowerCase();
/** All that a person may be known by, as the CRM's marks are asked. */
export const whoIs = (p: JobPerson) => ({
  crmId: crmIdOf(p),
  id: str(String(p.id ?? "")),
  handle: handleOf(p),
  mails: everyMail(p)
});

/** Why the rules of contact refuse a person at this address, or null: asked of them, and of everybody who shares an e-mail address with
    them, so a "no" said to one of the two holds the other. */
export async function rulesOf(db: Queryable, people: Map<string, JobPerson>, now: Date) {
  const rules = await contactRules(db, now),
    at = new Map<string, JobPerson[]>();
  for (const p of people.values())
    for (const m of new Set(everyMail(p).filter(Boolean).map(low))) at.set(m, [...(at.get(m) ?? []), p]);
  return async (p: JobPerson, url: string | null, email: string | null, seq: string): Promise<Why | null> => {
    const same = new Set(everyMail(p).flatMap(m => at.get(low(m)) ?? []));
    same.delete(p);
    if (await markedDoNotContact(db, whoIs(p))) return "marked do not contact";
    let why = await rules.refusal(ruleOf(p, url, email), seq);
    for (const q of same) why ??= await rules.refusal(ruleOf(q, handleOf(q), addressOf(q, "email")), seq);
    return why;
  };
}

/* a claim of the timer not answered yet: it may go, so it counts in the day's limit (two runs at once never pass it) */
export const inFlight = (x: Pick<SentStep, "by" | "dry" | "failed"> | null | undefined) =>
  !!x && x.by === "timer" && x.dry !== true && x.dry !== false && !x.failed;
/** One address, whatever its case or the way its link is written. */
export const placeOf = (to: unknown) => handleOfValue(to) ?? low(String(to ?? ""));
/* "Skip people contacted in the last N days" (src/contracts/sending.ts skipDaysOf: the sequence's own number, else 90 while its
   rules[2] is on): a real send, or a claim not answered yet, of another sequence to the same person (their id, or the same address)
   in that time holds the step. The timer's
   own records are this contact history: Outreach's (thread and message rows) are read by the rules of contact through the
   person table, which the people of the Sequences screen are not in. */
export const elsewhere = (days: number): Why => `contacted in the last ${days} days by another sequence`;
const sameTo = (a: unknown, b: unknown) => !!placeOf(a) && placeOf(a) === placeOf(b);
export const contactedElsewhere = (
  D: SequencesDoc | null | undefined,
  p: { seq: string; person: string; to?: string },
  now: Date,
  days: number
) =>
  contactedIn<PersonRun | CampaignRecord, SentStep>(sequenceRuns(D), p, now, days, {
    counts: x => went(x) || inFlight(x),
    place: placeOf,
    joined: (r, person) => joinedIn(r, person, p, now, days)
  });
const sequenceRuns = (D: SequencesDoc | null | undefined) => D?.runs ?? {};
/* a person who joined a sequence's campaign in that time: contacted by that sequence (sequence-campaigns.ts) */
const joinedIn = (
  r: PersonRun | CampaignRecord | null | undefined,
  person: string,
  p: { person: string; to?: string },
  now: Date,
  days: number
) =>
  !!r &&
  typeof r.enrolment === "string" &&
  (person === p.person || sameTo(r.to, p.to)) &&
  +now - Date.parse(String(r.joinedOn)) < days * 864e5;

export const TWICE = "someone else in this sequence has the same address";
/** Another person of the same sequence was written to at this very address before them: the same words would arrive twice. Of two
    written to already, the first goes on. */
export const writtenHere = (D: SequencesDoc | null | undefined, p: { seq: string; person: string; to: string }) => {
  const runs = D?.runs?.[p.seq] ?? {},
    first = (person: string) =>
      Object.values(runs[person]?.steps ?? {})
        .flatMap(x => ((went(x) || inFlight(x)) && sameTo(x.to, p.to) ? `${x.on} ${person}` : []))
        .sort()[0],
    mine = first(p.person);
  return Object.keys(runs).some(k => {
    const theirs = k !== p.person && first(k);
    return !!theirs && (!mine || theirs < mine);
  });
};

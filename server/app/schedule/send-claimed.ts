/* The claimed steps of one run of the sequences job (sequences.ts), sent one after the other. A claim waits its turn (queued) until the
   write right before its own send, and that write also records what became of the send before it. So a server that stops, or a database
   that is away, in the middle of a run leaves one step at most whose answer nobody knows. The claims still queued never went: the next
   run takes them back first (takeBack). */
import type { MessagingConnector } from "../../connectors/contracts/messaging.ts";
import { ConnectorError } from "../../connectors/errors.ts";
import { faultOf, type Queryable } from "../db/database.ts";
import { updateDoc } from "./docs.ts";
import { noMail } from "./person.ts";
import { type DueStep, type GoingPlan, inner, KEY, LOG, sentOf } from "./sequences.ts"; /* used at call time only */
import type { PersonRun, SentStep, SequencesDoc } from "./stored-docs.ts";

/** Why a step waits a day: the service said the account is at a limit, so nothing went. */
const AT_LIMIT = "the account is at its sending limit for now: tried again in a day";
/** Why a step waits for the next run: the service was away before it was asked to send. */
const NO_ANSWER = "the messaging service did not answer: tried again in a few minutes";

/** Takes back the claims a run left queued: it ended before their turn, so nothing went. */
export const takeBack = (db: Queryable) =>
  updateDoc(db, KEY, V => {
    let back = 0;
    for (const people of Object.values(inner(V).runs ?? {}))
      for (const run of Object.values(people ?? {})) {
        const steps = run?.steps ?? {};
        for (const [i, x] of Object.entries(steps))
          if (x.queued) {
            delete steps[Number(i)];
            back++;
          }
      }
    return back ? V : null;
  });

export async function sendClaimed({
  db,
  messaging,
  claimed,
  on,
  goes,
  stopping
}: {
  db: Queryable;
  messaging: Pick<MessagingConnector, "send">;
  claimed: GoingPlan[];
  /** when this run claimed them: the mark of its own claims */
  on: string;
  /** whether a step may still go, on fresh data */
  goes: (p: GoingPlan) => Promise<boolean>;
  /** the server is stopping: nothing more goes in this run */
  stopping: () => boolean;
}) {
  const sent: DueStep[] = [],
    dryRuns: DueStep[] = [],
    late: DueStep[] = [],
    unsure: DueStep[] = [],
    waiting: (DueStep & { why: string })[] = [],
    failed: (DueStep & { failed: string })[] = [],
    asksToWait = new Set<string>(); /* the accounts the service sends nothing more from today */
  let answers: ((D: SequencesDoc) => void)[] = []; /* not written yet */
  const answer = (p: DueStep, change: (r: PersonRun, x: SentStep, D: SequencesDoc) => void) =>
    answers.push(D => {
      const r = D.runs?.[p.seq]?.[p.person],
        x = r?.steps?.[p.i];
      if (r && x?.on === on) change(r, x, D);
    });
  const back = (p: DueStep, held = {}) =>
    answer(p, r => {
      delete r.steps[p.i];
      Object.assign(r, held);
    });
  /* writes the answers there are, and begins the next step: whether it is still this run's to send */
  const write = async (next?: GoingPlan) => {
    let mine = false;
    await updateDoc(db, KEY, V => {
      const D = inner(V);
      for (const a of answers) a(D);
      const x = next && D.runs?.[next.seq]?.[next.person]?.steps?.[next.i];
      mine = !!x && x.on === on && x.queued === true;
      if (x && mine) delete x.queued;
      return V;
    });
    answers = [];
    return mine;
  };
  const wait = (p: GoingPlan, why: string, soon = false) => {
    waiting.push({ ...p, why });
    back(p, { held: why, ...(soon ? {} : { wait: on }) });
  };
  for (const p of claimed) {
    const from = `${p.channel} ${p.account}`;
    if (asksToWait.has(from)) {
      wait(p, AT_LIMIT);
      continue;
    }
    const may =
      !stopping() &&
      (await write(p)
        .then(mine => mine && goes(p))
        .catch(e => {
          console.log(`${LOG} ${p.seq} step ${p.i + 1} back to wait: a check failed (${faultOf(e).code ?? "no code"})`);
          return false;
        }));
    if (!may) {
      late.push(p);
      back(p);
      continue;
    }
    try {
      const { state } = await messaging.send({
        channel: p.channel,
        to: p.to,
        text: p.text,
        ...(p.subject ? { subject: p.subject } : {}),
        ...(p.account ? { account: p.account } : {})
      });
      (state === "sent" ? sent : dryRuns).push(p);
      answer(p, (r, x, D) => {
        x.dry = state !== "sent";
        delete r.held; /* another run may have said meanwhile that it may have gone */
        const s = D.list?.find(x => x.id === p.seq);
        if (s && !x.dry) s.sent = sentOf(D, p.seq);
      });
    } catch (e) {
      const code = faultOf(e).code;
      if (e instanceof ConnectorError && e.notSent && (code === "unavailable" || code === "not-connected"))
        wait(p, NO_ANSWER, true);
      else if (code === "unavailable") unsure.push(p);
      else if (code === "rate-limited") {
        asksToWait.add(from);
        wait(p, AT_LIMIT);
      } else if (code === "not-yet") wait(p, noMail(String(faultOf(e).message)));
      else {
        const words = noMail(e instanceof Error ? e.message : String(e)) || "the send failed";
        failed.push({ ...p, failed: words });
        answer(p, (_, x) => {
          x.failed = words;
        });
      }
    }
  }
  if (claimed.length) await write();
  return { sent, dryRuns, late, unsure, waiting, failed };
}

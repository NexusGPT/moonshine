/* What a campaign changes in a sequence. The messaging connection can run each sequence as its own campaign (boot.ts
   app.messaging.campaigns): an invitation first, with no note (a message reaches only people already connected), then messages
   only, no approval before each send, and the steps of a started sequence stay as they are. */
import type { APPSERVICE } from "../words.ts";
import type { Channel, Ready, Step } from "./ready.ts";
import type { Seq } from "./types.ts";

export function campaignRules(service: typeof APPSERVICE, CH: { [ch: string]: Channel }) {
  const campaigns = () => !!service?.campaigns;
  const kinds = (i: number) => (campaigns() ? (i ? ["msg"] : ["inv"]) : Object.keys(CH));
  const locked = (s: Seq | null | undefined) => campaigns() && !!s && s.state !== "draft";
  const FIRST = "a campaign starts with an invitation: a message reaches only people already connected";
  const LOCKED = "A started sequence keeps its steps: duplicate it to change them";
  /** The steps as a campaign takes them: the first invitation goes first, with no note; messages keep their order; any other step
   *  is left out; an invitation is put first when there is none, and a message after it when there is none. Each change is
   *  said in `notes`, never made silently. */
  const fit = (steps: Step[], notes: string[] = []) => {
    if (!campaigns()) return steps;
    const at = (x: Step, i: number) => `step ${i + 1} (${CH[x.ch] ? CH[x.ch].s.toLowerCase() : x.ch})`,
      k = steps.findIndex(x => x.ch === "inv"),
      out: Step[] = [];
    if (k < 0) notes.push(`an invitation was put first: ${FIRST.split(": ")[1]}`);
    else {
      if (k) notes.push(`${at(steps[k], k)} was moved first: ${FIRST}`);
      if (steps[k].b?.trim()) notes.push("the invitation's note was taken out: a campaign's invitation has none");
    }
    out.push(k < 0 ? { ch: "inv", d: 0, b: "", subj: "" } : { ...steps[k], d: 0, b: "" });
    steps.forEach((x, i) => {
      if (i === k) return;
      if (x.ch === "msg") out.push(x);
      else
        notes.push(
          `${at(x, i)} was left out: ${x.ch === "inv" ? "an invitation goes only first" : "a campaign sends an invitation and messages only"}`
        );
    });
    if (out.length < 2) {
      /* no text: it cannot be checked, nor sent, before someone writes it */
      out.push({ ch: "msg", d: 3, b: "", subj: "", cond: "Once the invitation is accepted" });
      notes.push("an empty message was added after the invitation, for you to write: a campaign sends at least one");
    }
    return out;
  };
  /** The ready sequences to start from, as they will run: one with no step a campaign can send is not offered. */
  const offers = (ready: Ready[]) =>
    campaigns()
      ? ready.filter(r => r.steps.some(x => x.ch === "inv" || x.ch === "msg")).map(r => ({ ...r, steps: fit(r.steps) }))
      : ready;
  return { campaigns, kinds, locked, FIRST, LOCKED, fit, offers };
}

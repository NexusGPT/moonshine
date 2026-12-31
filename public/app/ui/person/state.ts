/* The page of a person: which part and which score is open, and how the page is entered and left. */
import type { App, Person } from "../../../../src/screen-types.ts";
import { data, idx, Q } from "../people/members.ts";
import { personOf as inNeedOf, S as marks } from "../profile/state.ts";
import { O01INBOX } from "../screen-inbox.ts";
import { personAt } from "./address.ts";
import { esc as escFile } from "./files.ts";
import { shrink } from "./move.ts";
import { readRecord } from "./record.ts";
import { inNeed } from "./walk.ts";

export type Tab = "overview" | "match" | "career" | "activity" | "notes" | "files";
export const S: { tab: Tab; last: string } = {
  tab: "overview",
  last: ""
};

/** the person of the address; the first one of the list without it */
export function personOf(K: App): Person | null {
  data(K); /* a signed-in person: the invented people leave the list first */
  if (inNeed()) return inNeedOf(K);
  return K.state() === "missing" ? null : personAt(K, K.arg("p") || "0");
}
export function enter(K: App, state: string, p: Person) {
  /* who is in which need may have changed on another page */
  Q.M = null;
  void readRecord(K, p);
  O01INBOX.read(K, idx(K, p));
  const now = `${state}:${idx(K, p)}`;
  if (now === S.last) return;
  S.last = now;
  marks.pick = null;
  S.tab =
    state === "conversations" || state === "messages"
      ? "activity"
      : state === "open" || state === "evidence"
        ? "match"
        : state === "notes"
          ? "notes"
          : "overview";
  /* "Add to a need" stands in the top bar and can be pressed before this page is drawn: that window stays */
  if (Q.add.ids[0] !== idx(K, p)) Q.sheet = null;
}

/** Escape does one thing at a time: the marks in the profile, then back to the list the page came from */
export function esc(K: App) {
  if (escFile()) return true;
  /* an open window or menu takes the key itself */
  if (document.querySelector("#view dialog[open], #view [popover]:popover-open")) return;
  if (marks.pick) {
    marks.pick = null;
    K.redraw();
    return true;
  }
  const p = personOf(K);
  if (p) void shrink(K, p);
  else K.go(inNeed() ? "o01-need" : "o01-people");
  return true;
}

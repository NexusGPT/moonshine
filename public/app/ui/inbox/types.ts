/* The shapes of the Inbox: a conversation (Thread), what a person did to it (Entry, saved in "x.inbox") and the state of the screen. */
import type { WindowLogo } from "../../../../server/connectors/contracts/_shapes.ts";
import type { Need } from "../../../../src/screen-types.ts";
import type { Who } from "../inbox-team.ts";
import type { Message } from "../last-contact.ts";
import type { Tagged } from "./filters.ts";

/** a channel as it is drawn: the service's own logo when it brings one, else the icon */
export type Channel = { name: string; icon: string; logo?: WindowLogo; kind: string };
export type Msg = {
  /** a line that only names the day of the messages under it */
  day?: string;
  /** "them", or who of the team wrote it */
  by?: Who;
  at?: string;
  /** its time, in milliseconds */
  ms?: number;
  t?: string;
  via?: string;
  file?: string[];
  /** it did not go, or not yet, and why */
  note?: string;
  /** written in another language than it is shown in */
  tr?: boolean;
};
export type Draft = { t: string; why: string[][] };
/** one person, one need, one channel, one colleague who holds it */
export type Thread = {
  id: string;
  /** the person, a place in K.P */
  p: number;
  ch: string;
  /** "first" or "app": the person wrote first, or applied */
  kind?: string;
  need: Need | null;
  own: Who | null;
  wait: boolean;
  unread: boolean;
  time: string;
  /** the time of the person's last message, in milliseconds */
  since?: number;
  /** in the sample, which stores no time: how many minutes the person has waited */
  ago?: number;
  msgs: Msg[];
  /** how the messaging service read their last reply, one of its own words */
  meaning?: string | null;
  draft?: Draft;
  why?: string[][];
  /** what to do next, a word about it, and when */
  next: string[];
  /** a stored conversation, not one of the sample */
  real?: boolean;
  /** read from the app's database, where the messaging connection writes */
  srv?: boolean;
  /** its person's id, of one the app's database holds */
  who?: string;
  /** on an account of the reader */
  mine?: boolean;
  /** who held it and has left the team: nobody holds it now */
  left?: string;
  /** on the account of somebody who has left the team: nobody can answer in it */
  shut?: boolean;
  /** started here, nothing written yet */
  fresh?: boolean;
  lang?: string;
};
/** a conversation started on this page; `who` is the person's own id, `mode` where it was started */
export type Made = {
  id: string;
  p?: number;
  ch: string;
  need: number | null;
  who?: string | null;
  mode?: string;
};
export type StoredMsg = { at?: string; day?: string; t?: string; by?: unknown };
export type LastMessage = {
  at: string;
  direction: string;
  text: string;
  sendMode?: string | null;
  /** what the messaging service said later of one that did not go */
  undelivered?: { state: string; reason: string | null } | null;
  /** the member whose account sent it */
  author?: { memberId: string } | null;
};
export type ServerMessage = LastMessage & {
  /** on the reader's own account */
  mine?: boolean;
};
/** a conversation of GET /api/screens/inbox */
export type ServerThread = {
  kind: string;
  sample?: boolean;
  person: { id: string | number };
  threadId: string;
  connectionId?: string;
  mine?: boolean;
  lastMessage?: LastMessage;
  /** every message of it, read when it is opened, and when that was asked */
  messages?: ServerMessage[];
  readAt?: number;
  /** sent from here since the read */
  sent?: { at: string; text: string }[];
  waiting?: boolean;
  meaning?: string | null;
  product?: string;
  ownedByMe?: boolean;
  owner?: { memberId: string; name?: string } | null;
  ownerLeft?: boolean;
  accountLeft?: boolean;
};
export type Reply = { t: string; ch: string; day: string; note: string; on?: string; by?: Who };
export type Entry = {
  unread?: boolean;
  own?: Who | null;
  status?: string;
  /** when it comes back, an ISO time; one stored in words before the time was kept is over */
  snooze?: string | null;
  snoozedAt?: number;
  archived?: boolean;
  need?: number | null;
  person?: number | null;
  replies?: Reply[];
  who?: string | null;
  ch?: string;
  msgs?: StoredMsg[];
  application?: { file?: string[]; via?: string } | null;
  /** the person's last message when it was answered, done or archived: a later one waits on an answer again */
  since?: number;
};
export type InboxDoc = { c: { [id: string]: Entry }; made?: Made[] };
export type Starting = { p: number; ch: string; need: number | null };
/** what is open on the screen */
export type State = {
  /** the state the address asks for */
  state: string;
  /** the open conversation */
  sel: string;
  /** it was opened by the page, not pressed: it stays unread */
  auto: boolean;
  /** the tab: "me", "col", "cand" or "done" */
  turn: string;
  /** a channel, or "all" */
  ch: string;
  /** the words in the search box, and the filters taken from it */
  q: string;
  tags: Tagged[];
  /** the person panel is open */
  prof: boolean;
  /** another conversation of the same person, read beside the open one */
  beside: string | null;
  nt: Starting | null;
  /** "Add to a need" is open, on the need `pick` */
  add: boolean;
  pick: number | null;
  /** the box shows a draft of the AI, and where that one stands: "wait", "ok" or "fail" */
  draft: boolean;
  ai: string | null;
  /** the text in the box of each conversation */
  text: { [id: string]: string };
  /** the sample draft put in a box: no AI wrote it */
  smp: { [id: string]: string };
  /** the conversation whose Send has asked about an unchanged sample draft */
  sure: string;
  /** marked done while this page is open */
  done: Set<string>;
  /** the box takes the focus at the next draw */
  focus: boolean;
  /** the conversations whose answer is on its way */
  sending: Set<string>;
};
/** the open need an application fits, as the AI step read it */
export type Fit = {
  wait?: boolean;
  fail?: string;
  need?: Need | null;
  score?: number | null;
  reason?: string;
  sample?: boolean;
};

/** what the other screens read of a conversation */
export type InboxLine = {
  id: string;
  /** the person, a place in K.P */
  p: number;
  messages: (Message & { need: number | null })[];
  name: string;
  need: number | null;
  /** the person wrote first, to apply */
  applied: boolean;
  channel: string;
  time: string;
  last: string;
  lastBy: string;
  wait: boolean;
  mine: boolean;
  /** it waits on the reader: theirs, or nobody's yet */
  myTurn: boolean;
  unread: boolean;
  closed: boolean;
};

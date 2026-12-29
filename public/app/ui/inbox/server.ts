/* What the Inbox asks the app's server: the signed-in member's conversations, and a real answer. */
import { readRefusals } from "../do-not-write.ts";
import { tab } from "./tab.ts";
import type { ServerMessage, ServerThread } from "./types.ts";

type Read = {
  items?: ServerThread[];
  openThread?: { messages?: ServerMessage[] } | null;
  accounts?: ({ connectionId?: string } | null)[];
};

/** the conversations of the app's database (GET /api/screens/inbox); only one on the reader's own accounts can be answered from here */
export async function readThreads(): Promise<ServerThread[]> {
  /* a conversation that ends with "do not write again" says so, whatever the page read at its start */
  const [r] = await Promise.all([fetch("/api/screens/inbox"), readRefusals()]);
  if (!r.ok) throw new Error(`the server answered ${r.status}`);
  const j: { data?: Read } | null = await r.json(),
    { items = [], accounts = [] } = j?.data ?? {},
    own = new Set((Array.isArray(accounts) ? accounts : []).map(a => a?.connectionId));
  return (Array.isArray(items) ? items : [])
    .filter(x => x && x.kind === "thread" && !x.sample && x.person && x.threadId)
    .map(x => ({ ...x, mine: own.has(x.connectionId) }));
}

/* an open conversation is asked again after this long, so what came or went meanwhile shows */
const AGAIN = 60_000;
/** reads every message of the opened conversation into its item, then calls `done`; a failed read leaves its last message */
export async function readMessages(items: ServerThread[], threadId: string, done: () => void) {
  const it = items.find(x => x.threadId === threadId);
  if (!it || Date.now() - (it.readAt ?? 0) < AGAIN) return;
  it.readAt = Date.now();
  /* an answer sent before this read is among its messages */
  const held = it.sent?.length ?? 0;
  try {
    const r = await fetch(`/api/screens/inbox?thread=${encodeURIComponent(threadId)}`),
      j: { data?: Read } | null = r.ok ? await r.json() : null,
      messages = j?.data?.openThread?.messages;
    if (!Array.isArray(messages)) return;
    const { lastMessage, waiting, meaning } = j?.data?.items?.find(x => x?.threadId === threadId) ?? it;
    Object.assign(it, { messages, lastMessage, waiting, meaning, sent: it.sent?.slice(held) });
    done();
  } catch (e) {
    console.info(`[app inbox] the messages of a conversation: ${(e instanceof Error && e.message) || e}`);
  }
}

/** hands a conversation to a member, on the server and in its item here; a refusal comes back in the server's words */
export async function postHand(items: ServerThread[], threadId: string, to: string, mine: boolean) {
  try {
    const r = await fetch("/api/actions/hand-thread", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ threadId, to })
    });
    if (!r.ok) {
      const j: { error?: { message?: string } } | null = await r.json().catch(() => null);
      return j?.error?.message || "Not handed over: the server could not answer. Try again.";
    }
  } catch {
    return "Not handed over: the server could not be reached. Try again.";
  }
  const it = items.find(x => x.threadId === threadId);
  if (it) Object.assign(it, { ownedByMe: mine, owner: { memberId: to }, ownerLeft: false });
  return null;
}

const MAY_HAVE_GONE =
  "This may have been sent: no answer came back. Send the same text again, and it still goes only once.";
/* the send of each conversation whose answer did not come back: the same words within a day carry the same key again, after a reload
   too. The server holds a key of its own (reply-message.ts ASKED) only until it knows that the send went, which this page may not hear */
type Asked = { v: string; key: string; at: number };
const DAY = 24 * 60 * 60 * 1000;
let asks: { [threadId: string]: Asked | undefined } | null = null;
const asked = () => {
  if (!asks)
    try {
      asks = JSON.parse(tab.get("asked") || "{}");
    } catch {
      /* not ours: nothing was asked */
    }
  asks ??= {};
  return asks;
};
const keep = (threadId: string, a: Asked | undefined) => {
  asked()[threadId] = a;
  tab.put("asked", JSON.stringify(asked()));
};
/** posts a real answer. "dry": the server kept it as a dry run (real sending turned off meanwhile). A refusal comes back in the server's words */
export async function postReply(threadId: string, v: string): Promise<{ went: "live" | "dry" } | { refused: string }> {
  const was = asked()[threadId],
    now = Date.now(),
    a =
      was?.v === v && now - was.at < DAY
        ? was
        : { v, at: now, key: `rp-${now.toString(36)}-${Math.random().toString(36).slice(2, 12)}` };
  keep(threadId, a);
  try {
    const r = await fetch("/api/actions/reply-message", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadId, text: v, key: a.key })
      }),
      j: { ok?: boolean; error?: { message?: string }; changes?: ({ after?: string } | null)[] } | null = await r
        .json()
        .catch(() => null);
    if (!r.ok || j?.ok !== true) {
      /* refused, so nothing went; the key of an earlier press that may have gone stays */
      if (a !== was && r.status >= 400 && r.status < 500) keep(threadId, undefined);
      return { refused: (r.status !== 500 && j?.error?.message) || MAY_HAVE_GONE };
    }
    keep(threadId, undefined);
    return { went: j.changes?.some(c => c?.after === "live") ? "live" : "dry" };
  } catch {
    return { refused: MAY_HAVE_GONE };
  }
}

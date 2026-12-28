import { productName } from "../../../settings/load.ts";
/* Every number and fixed word of the Inbox part, with its source. */

/** Signed choice 7 default: the warning after 3 messages with no answer.
    A partner can change it (question 1 of the handoff: the record that stores the change). */
export const DEFAULT_LIMITS = Object.freeze({ silenceCount: 3 });

export const NOT_YOURS_THREAD = `This conversation belongs to a colleague's account; ${productName()} shows you only your own accounts.`;

/** The source mark of an incoming message on a thread with no source of its own. */
export const REPLY_SOURCE = "reply";

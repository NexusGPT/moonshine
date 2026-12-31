/* What the CRM keeps of others who were in touch with a person: its actions that name who did them. A proposal and the day the
   person entered the CRM are no contact, and the reader's own actions are no warning. */
import type { CopyEvent } from "../people/types.ts";

export type CrmContact = { name: string; label: string; at: number };

export const crmContacts = (history: CopyEvent[], myName: string): CrmContact[] =>
  history
    .flatMap(h => {
      const name = h.by?.name ?? "",
        at = Date.parse(h.at ?? "");
      if (h.kind === "proposal" || h.kind === "entered" || !name || name === myName || !at) return [];
      return [{ name, label: h.type?.label || "Action", at }];
    })
    .sort((a, b) => b.at - a.at);

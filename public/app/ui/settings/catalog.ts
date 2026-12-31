/* What a service does, in one sentence, and what it handles, for its card on Settings. A connector brings only its name and
   its logo; the sentences are written here from what each connector does. A service with no line says what its part does. */
export type About = { says: string; tags: string[] };

const ABOUT: { [key: string]: About } = {
  "crm/sample": { says: "Invented clients and contacts, so you can look around.", tags: ["Invented"] },
  "people-search/renidly": {
    says: "Searches people by job, skill and place. Used by the search of each need.",
    tags: ["Search", "Profiles"]
  },
  "people-search/pdl": { says: "Finds people by job, skill and place.", tags: ["Search", "Profiles"] },
  "people-search/prism": { says: "Searches people and, with the same key, sends your messages.", tags: ["Search"] },
  "messaging/unipile": {
    says: "Sends sequence steps from your own accounts. A reply stops the sequence and does not reach the Inbox.",
    tags: ["Invitations", "Messages"]
  },
  "messaging/prism": {
    says: "Sends invitations and messages from each member's own account, and reads the replies.",
    tags: ["Invitations", "Messages"]
  },
  "messaging/dry-run": { says: "Messages are written and kept, and none is sent.", tags: ["Practice"] },
  "email/smtp": { says: "Sends invitations and password links through your mail server.", tags: ["Send"] },
  "ai-steps/nexus": {
    says: "Runs the AI steps as tasks in your own workspace.",
    tags: ["Brief", "Scores", "Drafts"]
  },
  "ai-steps/direct": { says: "Calls a model you choose for each AI step.", tags: ["Brief", "Scores", "Drafts"] },
  "typing-suggestions/ai-autocomplete": {
    says: "Suggests the rest of a sentence while you type.",
    tags: ["Notes", "Messages"]
  }
};

/* A CRM is named only by its own connector, so each one is described by what every CRM here copies. */
export const aboutOf = (key: string, does: string): About =>
  ABOUT[key] ?? { says: does, tags: key.startsWith("crm/") ? ["Clients", "Contacts", "Needs"] : [] };

/** The groups a person filters by; a kind with none is part of the app. */
export const KINDS: [kind: string, word: string, job: string][] = [
  ["crm", "CRM", "Clients"],
  ["people-search", "People search", "People"],
  ["messaging", "Messages", "Messages"],
  ["email", "Email", "Email"],
  ["ai-steps", "AI", "AI"]
];
export const kindWord = (kind: string) => KINDS.find(k => k[0] === kind)?.[1] ?? "Part of the app";

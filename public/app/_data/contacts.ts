/* The invented mail addresses and phone numbers of the demo's people: example.com, and numbers no one has. */
import { shared } from "../ui/shared.ts";

const CONTACTS: { [id: string]: { workEmail: string; mobilePhone?: string } } = {
  "sample-1": { "workEmail": "thibault.marliere@example.com", "mobilePhone": "+44 7700 900101" },
  "sample-2": { "workEmail": "pascal.hennebert@example.com" },
  "sample-4": { "workEmail": "matteo.corradini@example.com", "mobilePhone": "+44 7700 900104" },
  "sample-5": { "workEmail": "wout.van.steenkiste@example.com" },
  "sample-6": { "workEmail": "selin.aydemir@example.com", "mobilePhone": "+44 7700 900106" },
  "sample-7": { "workEmail": "ludo.verbrugghe@example.com" }
};

/** gives them to the demo's people, right after the people are there */
export function start() {
  for (const p of shared.DATA?.people ?? []) p.contact ??= CONTACTS[String(p.id)];
}

# Connectors proven on their live service

Every connector is tested on recorded, invented replies. This page lists the connectors that were also called once on
their real service, with what was sent and what came back. No real person's data is in a call or in a result here.
A connector that is not listed in the first table has not run against its live service yet; the second table says why.

## Proven

| Connector | Date | The call | The result |
|---|---|---|---|
| `people-search/prism` | 9 and 10 December 2026 | one search for 1 person; the connection test | a person in the contract's shape in 22 s; connected |
| `messaging/prism` | 21 December 2026 | on a test key of the service (invented people, simulated LinkedIn accounts; real sending off, so nothing was sent): the connection test; one page of events; one page of conversations | connected in 1.0 s; 41 events (replies, account states, campaign moves) in 7.8 s and 5 conversations in 0.3 s, each answer in the contract's shape |
| `people-search/renidly` | 10 December 2026 | the connection test; searches on the criteria of two needs | connected; people in the contract's shape |
| `ai-steps/nexus` | 10 December 2026 | one step, sent to the real service | an answer in the step's output format |
| `ai-steps/direct` | 10 December 2026 | the fixture step `fixture-echo`, 3 cases, on a hosted small chat model | 3 answers in the step's output format in 5 s; see the note below |
| `crm/hubspot` | 24, 25 and 29 December 2026 | on a developer test account that held invented records: the connection test; the lists of people, clients and needs; one search; one person, one client, one need, its owner and its stages; the test again with a wrong key, and without the permission to read deals. Then, on Moonshine's own screen: a developer test account connected with a key that was already made, and "Copy now". On the second day, on screen again, with two invented contacts added, one of them opted out of all e-mail: "Copy now" for all contacts, for one list, then for all again; then a copy of the account's people, for the LinkedIn address and a yes/no property named as do not contact | connected, and marked as a test account; each read answered 200 and the need had its client; the wrong key was a 401 and the missing permission a 403, and the test told them apart. On screen: the account shown by its name and marked as a test account; 2 people, 1 client and 1 need copied in 1.4 s, and no page failed. On the second day 4 people came, and only the one who opted out was marked "No e-mail"; the list was offered with its count, its 1 person stayed and the 3 others left; all 4 came back with all contacts; see the note below; the address came for the contacts that hold one and was null for the others, and a contact emptied of it lost it at the next copy; one invented person saved from two places at once, then again by e-mail and by LinkedIn address: one contact |
| `crm/salesforce` | 24 December 2026 | reads only, on a new Developer Edition that held no person, client or need: the connection test, which signs in and asks for one person, one client, one need and the account; the test again with a wrong secret, with a wrong consumer key, with the app's flow off in its policies, and as three users | connected, and marked as a test account, as the person's own administrator account and as the built-in integration user; each of the three reads answered 200 with no record; the three mistakes were each a 400, and the test told them apart; as a user with no right to the three objects each read was a 400, and the test named the three rights; see the note below |
| `typing-suggestions/ai-autocomplete` | 10 December 2026 | the connection test; one suggestion for an invented sentence | connected in 1.8 s; 1 suggestion in 1.3 s |
| `people-search/renidly` | 31 December 2026 | on the app's own screens: a wrong key, then the key; a need's first search and "Run now"; a person shortlisted; the key changed, "Stop using it", connected again; server restarts | the wrong key was refused and nothing changed; 50 people, then 81 new people over 3 pages; no picture, by design of the connector; still connected after a restart |
| `ai-steps/direct` | 31 December 2026 | on the app's own screens, on a hosted small chat model: a key the service no longer takes, then a working one; a job text read into a need; the people of a need read against its criterion; a message written | refused in words, then connected; the need filled in about 19 s; 131 people read; a draft for the step |
| `typing-suggestions/ai-autocomplete` | 31 December 2026 | on the app's own screens: a wrong key, the public key, then a sentence typed in a search | refused, then connected; the service read the sentence while it was typed |
| `ai-steps/nexus` | 31 December 2026 | the connection test from its window: a wrong key, then a working key with no task made | refused; the key is taken and the window says the tasks are not made yet. No step ran |
| `file-reading/address` | 10 December 2026 | the connection test, which sends a small invented text file | connected in 0.2 s; a wrong token is refused |
| `company-logos/site` | 10 December 2026 | the icon named by one public web site | a PNG of 1,313 bytes in 0.3 s; no request is made for a company with no site |

Note on `messaging/prism`: the proof read and sent nothing. A send, a campaign started and a do-not-contact entry have not run
from this repository against a real LinkedIn account.

Note on `crm/hubspot`: a save with a key that may not write is not proven yet, and nobody has yet made a key from the window's steps alone. Nor are a contact's notes, an owner that is a queue and
a search that finds someone: none was met. A permission added to a key took up to a few minutes to apply.

Note on `crm/salesforce`: the account was empty, so no record was read. The copy into Moonshine, the connection on
screen, one right missing out of three, a hidden field, an app that belongs to another address and a limit are not proven.
Saving a person is not built.

Note on `ai-steps/direct`: the connector reached the model and took its answers. The three cases of `fixture-echo`
did not pass on a real model: the model repeated the whole message it was sent, where the cases expect the text alone.
The fixture's prompt was written for the stand-in and needs one clearer sentence.

## Run on screen against a local stand-in, 31 December 2026

No call left the machine. The stand-in answers with the connector's own recorded, invented replies.

| Connector | What was pressed | What came back |
|---|---|---|
| `crm/hubspot` | wrong key; a key without the permission to read deals; the key; "Copy now" for all contacts and for one segment; a client and a person opened; a typed person written to the CRM; a company made; "Stop using it" | each failure was said at its box or step; 7 people, 4 clients and 3 requests, then 3 people of the segment; the opted-out contact marked "No e-mail"; one contact and one company written with the fields shown |
| `crm/salesforce` | wrong secret; a user with no right to read opportunities; the key; "Copy now" | each failure was said; 5 people, 4 clients, 2 requests; the HubSpot records left |
| `people-search/pdl` | wrong key; the key | refused, then connected |
| `email/smtp` | wrong password; the password; a test e-mail; an invitation of a team member to an invented address; "Stop using it" | refused, then connected; the invitation and its code arrived at the local mail catcher |

## Not proven yet

| Connector | Why |
|---|---|
| `crm/boond`, directly and through Nexus | the only key at hand belongs to an agency and reaches real people. Reading waits for a check of five calls that prints no value (`connectors/crm/boond/live-check/shapes.ts`). Saving waits for a sandbox, or for that agency's agreement to one test record. The names of the steps in its window were not compared with a real screen |
| `messaging/unipile` | needs the address of an account; a proof may read, and must send no message |
| `email/smtp` | a proof would send an e-mail; none is sent |
| `people-search/pdl` | a paid search; no key where these proofs run |
| `people-search/nexus-similar` | needs a search tool of an organisation on the service; none is set here |
| `company-logos/people-search-lookup` | spends people-search credits; no key where these proofs run |
| `sign-in/nexus` | needs a copy hosted behind the service's own sign-in; none exists yet |
| `scheduled-jobs/caller` | is called by an outside scheduler; none is set |

The connectors `sample`, `folio`, `canned`, `dry-run`, `off`, `builtin`, `local` and `timer` call no outside service.

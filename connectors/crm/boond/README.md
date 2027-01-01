# The BoondManager CRM connector (connectors/crm/boond/)

A CRM connector (docs/connectors/crm.md) for BoondManager. An agency connects it in one of two ways, and stays on it:

- **directly**: BoondManager's own API, `https://ui.boondmanager.com/api`, with the agency's keys;
- **through Nexus**: a Nexus tool that covers that API, with a Nexus key.

Choose it in `moonshine.settings.yaml`, under `connectors:`, or on Connections:

    crm: boond

Check it: `pnpm run test:connector crm boond` (the contract tests) and `node --test 'connectors/crm/boond/**/*.test.ts'` (its own tests). Both run on recorded, invented replies and call nothing outside.

**Not proven.** Neither way has run on a live account from this repository. What is below comes from BoondManager's public reference (`https://doc.boondmanager.com/api/`, read on 31 December 2026), from its help pages, and from open source clients that agree on how a call is signed. "The live check" says what is left to see.

## The key

The Connect window makes one key of its boxes. On the server it is `MOONSHINE_KEY_CRM_BOOND`. Each value goes through `encodeURIComponent`, and they are joined by `|`:

| Way | The key |
|---|---|
| Directly | `direct\|<client token>\|<user token>\|<client key>` |
| Through Nexus | `nexus\|<address>\|<tool id>\|<credential id>\|<Nexus key>` |

- Directly, each call carries the header `X-Jwt-Client-Boondmanager`: a token of the client token and the user token, signed (HS256) with the client key. BoondManager shows a key what its user may see, so a user made for Moonshine is best: an integration tied to a colleague loses data when their role changes.
- Through Nexus, the address is that of its API, https only. It may stay empty (`nexus\|\|<tool id>...`) where the server names one: `CRM_RELAY_BASE_URL`, else `NEXUS_BASE_URL`.

**With the ids on the server.** An installation may hold `CRM_TOOL_ID` and `CRM_CREDENTIAL_ID` on the server, and its Nexus key in `CRM_RELAY_API_KEY`, or typed. It keeps what it had: the state codes 0 and 5 for an open need and 5 for "do not contact", the saved views of the People page, and `CRM_WRITES=1` before anything can be written. Its window shows one box, for the Nexus key alone.

## What it reads

| Moonshine | BoondManager |
|---|---|
| people | `/candidates`: name, e-mail, town and country, skills, LinkedIn address, state |
| one person | `/candidates/<id>/information`, `/technical-data` (past jobs) and `/actions` (history); the same of `/resources` for a consultant |
| clients | `/companies`: name, web site |
| needs | `/opportunities`: title, company, manager, date; the text from `/opportunities/<id>/information` |

- A list is read 500 records a page, the most BoondManager gives, oldest first (companies by name). A page that holds fewer or more records than its own total says, or tells no total, is an error: taken for the last one, it would mark everybody after it as removed.
- The reference lists no job title in a candidate's record, though its search can sort by one. The title is shown when it comes.
- Consultants, client contacts, notes and phone numbers are not copied.

## What a state means

Each agency names its own states in BoondManager, so their numbers mean nothing before its list is read (`/application/dictionary`):

| Meaning | From the list | Setting that wins |
|---|---|---|
| open need | the opportunity states marked `active` | `open_states` |
| do not contact | the candidate states whose name says "do not contact", "ne pas contacter" or "ne plus contacter" | `do_not_contact_states` |

    connector_settings:
      crm:
        boond:
          open_states: "3, 4"
          do_not_contact_states: 9

- A setting that names a state the agency does not have is refused, by the test and by the copy.
- No state says "do not contact": nobody's mark is known, and the window says so. It is never told as "no".
- No opportunity state is active: the test fails and names the setting. An empty list would close every need.
- The list does not say which state is won or lost, so a need that is not open is "closed".

## What it writes

"Add to the CRM" makes one candidate: first and last name, e-mail, town, LinkedIn address. No other call can change BoondManager: `onlyCreates` of `lib/connector/guard.ts` refuses it.

Before that it looks for the person among the candidates, then the consultants: by the full name, then by each e-mail. It compares the whole LinkedIn address and the whole e-mails itself, since the reference promises no exact match. It also lists no check for duplicates when a candidate is made. Somebody added in BoondManager by hand with neither is not recognised.

- The search and the creation are two separate calls. Moonshine saves one person at a time, so two colleagues who press at the same moment make one candidate; the same person added in BoondManager itself between the two calls would be there twice.
- A person who is there is answered, and nothing is written. A consultant stays out of the lists after the next copy, which reads candidates only, and is still known as saved.
- Not written: a job title and a company, for which the reference has no field, and a country, which BoondManager takes from a list of its own.

## Calls, and the limit of the month

BoondManager counts an agency's calls by the month, and a call that fails counts. In December 2026 its pricing page gave 500 calls a month per manager on the smallest plan, 2,000 on the next, 10,000 on the others.

| | Calls |
|---|---|
| one test | 5: the user, one candidate, one company, one opportunity, the states; 4 right after a copy, which read the states |
| one night | a page for each 500 candidates and each 500 companies, a page for each open state of the needs, the states, one test |
| one person opened | up to 3 |
| one save | 3 to 13, then 3 to read the person back |

On the smallest plan with one manager, about 4,000 candidates fit, with little left for anything else. Past the limit the row on Connections says "Trying again.", and the copy asks again after 12 hours. Testing the connection says that the monthly limit is reached. Through Nexus only the status of a refusal is known, so the words also name its other cause, wrong keys in Nexus.

## The live check

`live-check/shapes.ts` makes at most five calls, all of them reads, with a direct key in `MOONSHINE_KEY_CRM_BOOND`, and prints names of fields, counts and yes or no: never a value.

    node connectors/crm/boond/live-check/shapes.ts

It answers what the reference leaves open:

1. whether a call signed with the two tokens is accepted;
2. how many opportunity states are active, and whether a candidate state says "do not contact";
3. whether a candidate in a list holds a title, an e-mail and social networks;
4. whether a search by e-mail finds the exact address.

Never leave a server running with an agency's key to try things: it copies real people each night.

## The older adapter

`lib/README.md` is about the adapter of `lib/`, which only its own tests call, and about `CRM_MODE=real`.

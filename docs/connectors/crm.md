# The CRM connector (kind `crm`)

A CRM connector is the folder `connectors/crm/<name>/`, chosen in `moonshine.settings.yaml` under `connectors:` (`crm: <name>`). Its contract is `server/connectors/contracts/crm.ts` (zod shapes); this guide is written from it.

The core reaches the CRM only through this contract. A CRM that offers saved views answers views() and viewPeople(); the People page then offers them (the optional views, below). Every record a CRM connector answers is the shape below: a field the contract does not name is a wrong shape.

## The folder

- `index.ts` (or `index.mjs`): its default export is the connector object, or a function `create({ settings, env, db })` that answers it. The object has `label` (the words the screens show), `connect.test({ key? })` (its answer is described below) and the functions below.
- `connect-window.js`: the Connect window this connector draws (docs/connectors/connect-window.md).
- A key is never in the folder or in the settings file: it comes from the environment or the Connections screen.

What `connect.test()` may answer (`connectTestOutput` in `server/connectors/contracts/_shapes.ts`). A field that is not named here makes the whole answer a wrong shape, and the test counts as failed:

- `{ state: "connected", account?, testAccount?, hidden? }`: `account` is the name of the CRM account that answered (at most 120 characters), `testAccount: true` says that the CRM calls it a test account. `hidden` names what the CRM keeps from this key and the copy can do without, in the CRM's own names (at most 5, of 80 characters): the e-mail opt-out, without which nobody is known to have opted out, or the LinkedIn address, without which nobody a search finds is known as a person of the CRM. The key still passes, and your window says what to do (`connected` in docs/connectors/connect-window.md). The CRM's row on Connections tells administrators too, and the app asks the test again after each whole copy, so a change in the CRM is told without anybody pressing Test. Name only what the CRM was seen to hide, never what could not be read. Leave out what the CRM does not say.
- `{ state: "failed", reason, code?, missing?, read?, retryAfter?, mark? }`: `reason` is one sentence for a person. `code` is `refused`, `rate-limited`, `unavailable`, `invalid` or `not-connected` ("Errors" below). `missing` lists the permissions the CRM did not give and `read` those that worked, in the CRM's own names. `retryAfter` is the wait in seconds. `mark` names the box or the step your window marks (`a-z 0-9 -`).

Answer `connected` only when people, clients and needs can all be read: the CRM's row on Connections says "Connected" only after a test that passed. No field ever holds a key.

A key can be there and not be enough. The row then shows what the last test answered (`reason`, `code`, `mark`), so name the setting that is missing, or say that the key is not complete. Before a test, the row only says that the CRM waits for its settings: drawing it runs no test.

## Keys, address, recorded replies

- `create()` is handed `key`: the key typed on Connections (it wins), else the environment's `MOONSHINE_KEY_CRM_<NAME>` (upper case, every other sign `_`), else null. A key accepted by `connect.test({ key })` reaches every function below at once (the server calls `create()` again with it) and after a restart (docs/guides/write-a-connector.md).
- The CRM's address and any other value that is not a secret: `connector_settings.crm.<name>` of the settings file, handed to `create()` as `own`.
- With no key (or no address), a connector loaded alone, as the contract tests load it, answers from recorded replies in its folder and calls nothing. A running server never shows those: while `connect.needsKey` says that the connector waits, each call is refused with `not-connected`. Set `connect.needsKey` to a function that answers true while the key, the address or another setting is missing, with no outside call. Example: `connectors/crm/folio/` (an invented HTTP CRM, its replies in `recorded/replies.json`, its tests in `folio.test.ts`).

## The functions

Words of the shapes: `day` is text `YYYY-MM-DD`; `time` is text that starts `YYYY-MM-DDThh:mm` (a time in UTC ends in `Z`, or the screens read it as local time); `cursor` is non-empty text the connector chooses (the CRM's own page cursor will do): the core passes it back as `after` for the next page, and `null` says there is no next page. A record has exactly the fields shown: drop every other field of the CRM.

### listNeeds()

the needs of the CRM, a page at a time (after: the next of the page before).

- input: `{ state: "open" or "all" (optional), after: text (optional) }`
- answer: `{ items: array of { id: text, title: text, client: { id: text, name: text } or null, state: "open" or "won" or "lost" or "closed", openedOn: day or null, owner: text or null, description: text or null }, next: cursor or null }`

### getNeed()

one need by its id; an unknown id throws ConnectorError not-found.

- input: `{ id: text }`
- answer: `{ id: text, title: text, client: { id: text, name: text } or null, state: "open" or "won" or "lost" or "closed", openedOn: day or null, owner: text or null, description: text or null }`

### listPeople()

the people of the CRM, a page at a time; query filters by name; group, only with groups(): the people of one group, and a group that is gone throws ConnectorError not-found.

- input: `{ query: text (optional), group: text (optional), after: text (optional) }`
- answer: `{ items: array of { id: text, name: text, headline: text or null, email: text or null, location: text or null, skills: array of text, positions: array of { title: text, company: text or null, from: day or null, to: day or null }, history: array of { at: time, kind: text, text: text }, noEmail: true or false or null (optional), noCalls: true or false or null (optional), doNotContact: true or false or null (optional), linkedin: text or null (optional) }, next: cursor or null }`

### getPerson()

one person by id, with the history of the CRM (asked when a page opens the person: a list may leave it empty); an unknown id throws ConnectorError not-found.

- input: `{ id: text }`
- answer: `{ id: text, name: text, headline: text or null, email: text or null, location: text or null, skills: array of text, positions: array of { title: text, company: text or null, from: day or null, to: day or null }, history: array of { at: time, kind: text, text: text }, noEmail: true or false or null (optional), noCalls: true or false or null (optional), doNotContact: true or false or null (optional), linkedin: text or null (optional) }`

### listClients()

the clients of the CRM; own: the client is the agency's own.

- input: `{ after: text (optional) }`
- answer: `{ items: array of { id: text, name: text, site: text or null, own: true or false }, next: cursor or null }`

### views() (optional)

optional: the saved views of the CRM the People page offers as tabs; a connector without views() offers none.

- input: `{  }`
- answer: `array of { id: text, label: text }`

### viewPeople() (optional, with views())

optional, with views(): the people of one view, a page at a time (after: the next of the page before); an unknown view id throws ConnectorError not-found.

- input: `{ id: text, after: text (optional) }`
- answer: `{ items: array of { id: text, name: text, headline: text or null, email: text or null, location: text or null, skills: array of text, positions: array of { title: text, company: text or null, from: day or null, to: day or null }, history: array of { at: time, kind: text, text: text }, noEmail: true or false or null (optional), noCalls: true or false or null (optional), doNotContact: true or false or null (optional), linkedin: text or null (optional) }, next: cursor or null }`

### groups() (optional)

optional: the groups of people the agency can copy instead of everybody.

- input: `{  }`
- answer: `array of { id: text, label: text, people: number or null }`

### writeCandidate() (optional)

optional: writes one candidate record for a person of Moonshine; created false when the CRM already holds that person (crmId is then the record held, and nothing is written). getPerson({ id: crmId }) reads it back.

- input: `{ personId: text, name: text, linkedin: text (optional), emails: array of text (optional), fields: map of text to text }`
- answer: `{ crmId: text, created: true or false }`

### createCompany() (optional)

optional: makes one company; looks for it first, by its domain and then its name, and answers created false with the one held, writing nothing. sectorWritten false: the CRM did not take the sector

- input: `{ name: text, domain: text (optional), sector: text (optional) }`
- answer: `{ crmId: text, created: true or false, sectorWritten: true or false (optional) }`

The app asks `GET /api/v3/crm/company` whether the connected CRM has it, and shows no such button when it has not. A call that got no answer is not repeated for a minute, so that your search has time to show what was made.

## The optional write

"Add to the CRM" on a person shows what will be written, then calls `writeCandidate()` once for each click (`server/app/crm-copy/save-person.ts`). A connector without it only reads, and the button says so.

- **Look before you write.** Compare the LinkedIn address (`linkedin`), then each e-mail (`emails`: all the app knows of them up to a small number, the one to write first). Both are given also when the recruiter left them out of the fields, or never saw them: they are to look by, and you write only what is in `fields`. Compare the whole of each: a search of your CRM may answer addresses that only begin the same. When your CRM has the person, answer its `crmId` with `created: false`, and write nothing. An e-mail can be a mailbox that several people share, so the app compares the names: with another name and no LinkedIn address in common it tells the recruiter whom your CRM has, and asks which it is under Possible duplicates.
- **Name the fields you write** in `writeFields`, a list beside your functions, in the words of the page: `first`, `last`, `title`, `company`, `town`, `country`, `email`, `linkedin`, or another field of `public/app/ui/crm-write.ts`. The page then offers and counts these only. Without the list it offers every field it has, except `company` and `linkedin`, and says that the recruiter owns the record.
- `fields` holds what the recruiter leaves in, and texts only. `name` is the whole name, for a CRM that keeps one.
- The app saves one person at a time for the whole agency, and looks in its own copy first. So a second click finds the person even while your CRM's search does not know the new record yet.
- Whom you wrote, or had already, is asked of `getPerson()` and put in the copy at once: every colleague sees them as a person of the CRM without a new copy. When that step fails, they are still told as saved: a record you just made is kept as it was written, and the next copy brings what your CRM says. When only one group of people is copied, whoever is not in it leaves the copy again with the next one, and is still known as saved.
- Answer within 30 seconds. The app stops waiting then, says that nobody knows whether the person was saved, and lets the next save go on.

What to throw tells the recruiter what happened, so do not turn one into another:

- `invalid`: your CRM did not take the record. The message is shown as its reason, so it holds no name and no address;
- `refused`: the key, or a permission of it. Give the permission in `missing`;
- `unavailable`: your CRM was asked to write and did not say whether it did. The page says that the person may have been saved. When you only looked and wrote nothing yet, add `notSent: true`: it says then that nothing was written;
- any other code: nothing was written.

## The optional groups

Some agencies keep candidates and client contacts in one place. A connector with `groups()` lets an administrator copy one group of people (a list, a segment) instead of everybody. Each group has an `id`, a `label` and how many `people` it holds (null when your CRM does not say). `listPeople({ group, after? })` then answers the people of that group only, a page at a time.

- A copy reads one group from its first page to its last, whatever is chosen meanwhile. Order the pages by something that does not move, such as the number of the record.
- A group that was deleted throws `not-found`: the copy ends there, removes nobody, and Connections says which group is gone. It never copies everybody instead.
- A group whose people are not all known yet throws `unavailable`: read half full, it would remove the others.
- When the choice changed, the people outside the new group leave at once: that shorter list was chosen. A group with nobody in it removes nobody.
- A permission that only the groups need is not part of `connect.test()`: throw `refused` with its name in `missing`.

The Connect window asks for the choice after a good key (`choice` in docs/connectors/connect-window.md); its calls `groups` and `group` are answered by the core, so your `connect` needs no function for them.

## The optional views

A CRM may keep saved views of its people ("Consultants", "On the bench"). A connector that offers them has both functions: `views()` answers each view's `id` and `label`, and `viewPeople({ id, after? })` answers the people of one view in the person shape of `listPeople()`, a page at a time. The People page shows the labels as tabs beside its own views; a click asks the people of that view. A connector that offers no view has neither function and is a valid CRM connector: the People page then shows its own views only.

The app reads them, for a signed-in person, at two addresses (reads only):

- `GET /api/v3/crm/views` answers `{ views: [{ id, label }] }`: the views of the installation's CRM connector, `[]` when it offers none.
- `GET /api/v3/crm/view?id=<view id>[&after=<cursor>]` answers `{ view: { id, label }, people: [{ id, name, headline, location, skills, positions }], next: cursor or null }`: one page of the people of that view (a list line holds no mail and no history); pass `next` back as `after` for the next page. An id the connector does not offer is a 404.

The contract test runs `viewPeople()` on the first view `views()` answers, then on the id `no-such-view` (it must throw `not-found`). Examples: the sample connector `connectors/crm/sample/` (five views, `views.ts`) and the fixture `server/connectors/fixtures/crm/` (two invented views); `connectors/crm/folio/` offers none.

## The copy

Your CRM is copied into Moonshine's own tables (`server/app/crm-copy/contract-copy.ts`), so the People page and the client pages read the copy, not your CRM. "Copy now" under the CRM row of Connections does it at once, and the `crm-copy` job of the schedule does it once a day:

- the copy of the day starts at 05:00 in the time zone of `sending_hours` in the settings, or at the first run of the job after it when the server was off. A copy that ended after 05:00, started by hand or not, is the day's. When your CRM asked for a wait that is still on at 05:00, the copy of the day starts after it;
- a CRM connected today is copied by itself from the next 05:00 on, so nothing starts while somebody still chooses whom to copy;
- a refused key is not tried again each night: the copy waits until the key passes a test;
- the sample connector, and a CRM without its key, are never copied by the job;
- the first copy an administrator starts after the window said that the sample leaves clears the sample, once it was whole. No other copy deletes a record of the sample.

What a copy does:

- it calls `listPeople()`, `listClients()` and `listNeeds({ state: "open" })`, a page at a time, giving back each page's `next` as `after` until `next` is null;
- people go to `crm_person`, clients to `crm_company`, open needs to `crm_opportunity`; only the fields of the contract's shapes are stored (a gender, a birth date or an age a connector answers is dropped);
- a second copy writes the same lines again: nothing is doubled, only the times change;
- a line your CRM no longer lists is marked removed, and only when its whole list was read with no failed page. It leaves the lists at once and is erased after 30 days, unless a need, a conversation or a sequence holds the person, or a colleague wrote a note about them. A client stays for a need, a note, a file or a mark of who decides. Listed again, it comes back under the same key;
- an empty list of people or of clients removes nobody. An empty list of open requests closes them all: the last one may close. People, or clients, wait when more than one in five of them, and at least ten, would go in one copy: they stay until your CRM lists them again, or until an administrator presses "Remove them" on Connections or on Home;
- a line whose record does not hold the contract's shape is not written, and still counts as listed, so answer its `id` whatever else is wrong. When a record has no `id` that can be read, that copy removes nobody from that list;
- `noEmail` is a person who opted out of e-mail, `noCalls` one who asked not to be called. Answer true or false only when your CRM says it; answer null, or leave the field out, when it does not (a field hidden from this key, a setting that names none). Silence never clears a mark that is there: only a false does. Neither means "do not contact": the marks show on the person, and an e-mail opt-out leaves the other channels open. They stay after the 30 days;
- `doNotContact` is a person nobody may write to, on any channel. It follows the same rule: silence never clears it, a false does;
- `linkedin` is the address of their LinkedIn profile. Somebody a people search finds with the same address is known as this person: the pages say so, and what the person refused in the CRM holds for them. Answer null when your CRM holds no address, and leave the field out when it does not say: null clears the address the copy had, silence keeps it. Any address that is not a profile (`linkedin.com/in/...`) is not kept;
- another CRM or another key put in place during a copy ends it: nothing of the new one is written under the old one's name;
- a page that throws `unavailable`, `rate-limited` or `busy`, or that does not answer within 5 minutes, is asked again after 2, 10 and 30 seconds. Then the copy pauses at its place and goes on by itself after 5, 15, 30 and 60 minutes. It never asks sooner than `retryAfter`, so give it when your CRM says how long to wait;
- a page that throws `refused` ends the copy at once: no other list is read, and the user is asked for a new key, or for the permission named in `missing`;
- a page that throws anything else counts 1 failed for its object and ends that list; the copy goes on with the next object. A copy that read nothing ends "failed" with a plain reason;
- a page that throws `not-connected` (the CRM lost its key half-way) stops the copy at its place: no other list is read, that page does not count as failed, and nobody is marked removed. Once the CRM has its key again, "Copy now" goes on from the same page;
- under the CRM's row, Connections shows how many people were read so far, then how the copy ended: a green check only when every page of every list was read, "Copied in part" when a page could not be, "Trying again." while it is paused, "The copy stopped." when it ended before its lists did or never started, each with the time of the last full copy. The History holds the time of the last copy and, per object, read, written and failed. Stop and start again resume at the cursor of the page reached, and so does "Copy now" after a restart of the server that cut a copy short; after 20 hours, or once another key was typed, a copy starts again from the first page.

The log lines of the copy carry the object, counts and a code: never a name, an e-mail, a phone or a text of your CRM.

## Errors

A function throws `ConnectorError(code)` (`server/connectors/errors.ts`) with one of these codes:

- `not-connected`: the connector has no key or no sign-in yet: open Connections
- `refused`: the outside service refused the key or the request
- `unavailable`: the outside service did not answer
- `rate-limited`: the outside service asks to wait before the next call
- `not-found`: no record with this id
- `invalid`: the input does not have the contract's shape

A wrong key and a missing permission are both `refused`. `missing` tells them apart: with the names of the permissions, the key works and a right was not given; without it, the key itself is wrong. Name the permission of the read that failed: a CRM may list every permission that would do, which is not the one to add.

A thrown error carries the same facts as a failed test: `throw Object.assign(new ConnectorError("refused", words), { missing: ["people.read"] })`, or `{ retryAfter: 42 }` with `rate-limited` when the CRM says how long to wait. When `connect.test()` throws, the core keeps the code and these facts, and shows its own words for the code.

## Prove it

`pnpm run test:connector crm <name>` prints one line per test, then `all pass` and the settings line to set. It loads the connector with an empty environment and no key: it runs on the recorded replies, whatever the shell holds. `node scripts/check-invented.ts connectors/crm/<name>` checks that every name in the folder's JSON files is in `sample/invented-names.json`. The fixture `server/connectors/fixtures/crm/` is the smallest connector that passes: copy it to start.

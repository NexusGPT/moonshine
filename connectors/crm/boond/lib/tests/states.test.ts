/* What the states of an agency mean (states.ts). Each agency names its own in BoondManager, so none is known before it is read. The
   states are invented. Run: node --test connectors/crm/boond/lib/tests/states.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { codeOf, ConnectorError } from "../../../../../server/connectors/errors.ts";
import { recordedExecute } from "../connector/recorded.ts";
import { agencyCodes, codesFrom, SERVER_CODES } from "../states.ts";

const state = (opportunity: object[], candidate: object[]) => ({ setting: { state: { opportunity, candidate } } });
const NEEDS = [
  { id: 3, value: "En cours", active: true },
  { id: 4, value: "Gagnée", active: false }
];

test("open is what the agency marks as active, and do not contact what it named so", () => {
  assert.deepEqual(codesFrom(state(NEEDS, [{ id: 9, value: "À ne plus contacter" }]), {}), {
    open: [3],
    won: [],
    lost: [],
    doNotContact: [9]
  });
  for (const said of ["Do not contact", "DO NOT CONTACT (GDPR)", "Ne pas contacter", "Ne plus contacter"])
    assert.deepEqual(codesFrom(state(NEEDS, [{ id: 9, value: said }]), {}).doNotContact, [9], said);
});

test("a name that does not say it is never taken for do not contact: nobody's mark is known then", () => {
  for (const other of ["To contact", "Contacted", "Vivier"])
    assert.equal(codesFrom(state(NEEDS, [{ id: 9, value: other }]), {}).doNotContact, null, other);
  assert.equal(codesFrom(state(NEEDS, [{ id: 9 }]), {}).doNotContact, null, "a state with no name");
});

test("the settings win over the dictionary, as one number or several", () => {
  const own = { open_states: "3, 4", do_not_contact_states: 7 };
  assert.deepEqual(codesFrom(state(NEEDS, [{ id: 7, value: "Vivier" }]), own), {
    open: [3, 4],
    won: [],
    lost: [],
    doNotContact: [7]
  });
});

test("a setting that names a state the agency does not have is refused: every need would read as closed", () => {
  const states = state(NEEDS, [{ id: 7, value: "Vivier" }]);
  for (const own of [
    { open_states: 99 },
    { open_states: "3, 99" },
    { open_states: "0x3" },
    { open_states: "3.0" },
    { open_states: "En cours" },
    { do_not_contact_states: 3 }
  ])
    assert.throws(
      () => codesFrom(states, own),
      e =>
        e instanceof ConnectorError &&
        e.code === "invalid" &&
        e.mark === "states-setting" &&
        e.message.includes(Object.keys(own)[0]),
      JSON.stringify(own)
    );
});

test("a number may come as text; with no active state none is open, and none is guessed", () => {
  assert.deepEqual(codesFrom(state([{ id: "3", value: "x", active: true }], []), {}).open, [3]);
  assert.deepEqual(codesFrom(state([{ id: 3, value: "x", active: false }], []), {}).open, []);
  assert.deepEqual(codesFrom(state([{ id: 3, value: "x" }], []), {}).open, [], "a state that does not say");
});

test("an answer without the states is a wrong answer", () => {
  for (const wrong of [{ setting: {} }, {}, null, "invented"])
    assert.throws(
      () => codesFrom(wrong, {}),
      e => codeOf(e) === "invalid"
    );
});

test("the dictionary is asked once for the pages of a copy, and again at a first page after ten minutes", async () => {
  let at = Date.parse("2026-12-10T12:00:00Z"),
    asked = 0;
  const codes = agencyCodes({
    execute: async (action, input) => {
      asked += 1;
      assert.equal(action, "getApplicationDictionary");
      return recordedExecute(action, input);
    },
    own: {},
    now: () => new Date(at)
  });
  const expected = { open: [0, 5], won: [], lost: [], doNotContact: [5] };
  assert.deepEqual(await Promise.all([codes(true), codes()]), [expected, expected]);
  assert.equal(asked, 1);
  at += 10 * 60_000 + 1;
  await codes();
  assert.equal(asked, 1, "never between two pages: a copy keeps to its end what it began with");
  await codes(true);
  assert.equal(asked, 2);
});

test("a dictionary that could not be read is the answer, never another agency's codes; the next call asks again", async () => {
  let down = true;
  const codes = agencyCodes({
    execute: async (action, input) => {
      if (down) throw new ConnectorError("unavailable");
      return recordedExecute(action, input);
    },
    own: {},
    now: () => new Date("2026-12-10T12:00:00Z")
  });
  await assert.rejects(codes(true), e => codeOf(e) === "unavailable");
  down = false;
  assert.deepEqual((await codes()).open, [0, 5]);
});

test("the installation whose ids are on the server keeps the codes it has", () => {
  assert.deepEqual(SERVER_CODES, { open: [0, 5], won: [1], lost: [2], doNotContact: [5] });
});

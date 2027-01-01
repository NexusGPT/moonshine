/* Route inputs that the canned runner answered on main, through the real runStep (no fake runner).
   Every person, need and text here is invented. */

import { after, test } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { ApiError, ERROR_STATUS, type Ctx } from "../../router.ts";
import { faultOf } from "../../db/database.ts";
import { readStep, runStep } from "../../../ai/step.ts";
import { validate } from "../../../../scripts/lib/json-schema.ts";
import { useStepRunner } from "./_ai-map.ts";
import { call, loadRoutes } from "./_ai-fake-runner.ts";
import { readReplyInput, fitApplicationInput } from "./ai-inbox.ts";
import { writeMessageInput } from "./_ai-map.ts";
import { reasonsInput } from "./ai-reasons.ts";
import { checkKeywordsInput } from "./_ai-core-check.ts";

const day = "2026-12-31";
useStepRunner(null);
after(() => useStepRunner(null));

const inbox = await loadRoutes(new URL("./ai-inbox.ts", import.meta.url).pathname);
const ai = await loadRoutes(new URL("./ai.ts", import.meta.url).pathname);
const readSearch = await loadRoutes(new URL("./ai-read-search.ts", import.meta.url).pathname);
const reasonsRoutes = (await import("./ai-reasons.ts")).routes;

async function callReasons(body: unknown) {
  const route = reasonsRoutes.find(r => r.method === "POST" && r.path === "/api/v3/ai-reasons");
  if (!route) return { status: 404, body: { error: { code: "not-found", message: "no route ai-reasons" } } };
  const req = Object.assign(new IncomingMessage(new Socket()), {
    headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": "invented-user" }
  });
  const refuseDb = async () => {
    throw new Error("an AI route reads no database");
  };
  const ctx: Ctx = {
    req,
    res: new ServerResponse(req),
    url: new URL("http://x/api/v3/ai-reasons"),
    requestId: "test-req",
    twin: false,
    params: {},
    query: new URLSearchParams(),
    db: { configured: false, query: refuseDb, transaction: refuseDb, close: refuseDb },
    readJson: async () => body,
    json: () => {},
    fail: (code, message, field = null) => {
      throw new ApiError(code, message, field);
    }
  };
  try {
    const out = await route.handler(ctx);
    return { status: 200, body: JSON.parse(JSON.stringify(out)) };
  } catch (e) {
    if (!(e instanceof ApiError))
      return { status: 500, body: { error: { code: "internal", message: String(faultOf(e).message ?? e) } } };
    return { status: ERROR_STATUS[e.code], body: { error: { code: e.code, message: e.message, field: e.field } } };
  }
}

const holds = (step, input) => {
  const faults = validate(input, readStep(step).inputSchema);
  assert.deepEqual(faults, [], faults.join("; "));
};

test("inbox reply without a client still answers through canned runStep", async () => {
  const r = await call(inbox, "inbox", {
    kind: "reply",
    reply: "Yes, invented reply: tell me more.",
    thread: [{ from: "us", text: "Invented first message.", at: "2026-12-01" }],
    needs: [{ id: "n1", title: "Invented planner" }],
    channel: "email"
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.kind, "reply");
});

test("inbox reply with a thread message that has no at still answers through canned runStep", async () => {
  const r = await call(inbox, "inbox", {
    kind: "reply",
    reply: "Yes, invented reply: tell me more.",
    thread: [{ from: "us", text: "Invented first message." }],
    needs: [{ id: "n1", title: "Invented planner", client: "Invented Client" }],
    channel: "email"
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.kind, "reply");
});

test("inbox application with a 1000-character line still answers through canned runStep", async () => {
  const r = await call(inbox, "inbox", {
    kind: "application",
    lines: ["x".repeat(1000)],
    needs: [
      {
        id: "n1",
        title: "Invented planner",
        criteria: [{ id: "c1", kind: "must", question: "At least 3 years of planning", levels: [] }]
      }
    ]
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.kind, "application");
});

test("write-message for a person with a first name still answers through canned runStep", async () => {
  const r = await call(ai, "write-message", {
    person: { first: "Mira", headline: "Data engineer" },
    need: { title: "Data platform engineer" }
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
});

test("write-message for a person with only a stored full name still answers through canned runStep", async () => {
  const r = await call(ai, "write-message", {
    person: { name: "Mira Solenne", headline: "Data engineer" },
    need: { title: "Data platform engineer" }
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
});

test("write-message for a person with no name at all is refused at the route", async () => {
  const r = await call(ai, "write-message", { person: { headline: "Data engineer" } });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, "person needs a first name");
});

test("reasons with a level that has t and no s still answers through canned runStep", async () => {
  const r = await callReasons({
    need: {
      title: "Invented planner",
      criteria: [{ id: "c1", name: "Rail", kind: "nice", text: "Has rail", levels: [{ t: "some rail" }] }]
    },
    reasons: [{ kind: "yes", text: "invented reason one" }]
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.available, true, JSON.stringify(r.body));
});

test("inbox application with a need title of 201 characters still answers through canned runStep", async () => {
  const r = await call(inbox, "inbox", {
    kind: "application",
    lines: ["planner at an invented firm"],
    needs: [
      {
        id: "n1",
        title: "T".repeat(201),
        criteria: [{ id: "c1", kind: "must", question: "At least 3 years of planning", levels: [] }]
      }
    ]
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.kind, "application");
});

test("check-keywords leaves out a core term longer than 80 characters and canned runStep still answers", async () => {
  const long = "x".repeat(81);
  const search = {
    location: [],
    languages: [],
    keywords: [{ concept: "invented", fr: [], nl: [], en: [long, "planner"] }],
    pastCompanies: [],
    currentCompanies: [],
    schools: [],
    fieldsOfStudy: [],
    years: null,
    notes: []
  };
  const input = checkKeywordsInput(
    `invented ${long} planner`,
    {
      noSearch: false,
      location: [],
      pastCompanies: [],
      currentCompanies: [],
      schools: [],
      fieldsOfStudy: [],
      languages: [],
      keywords: [],
      years: null,
      notes: [],
      plan: { mainFunction: { fr: "planificateur", nl: "planner", en: "planner" } }
    },
    search
  );
  assert.deepEqual(
    input.terms.map(t => t.term),
    ["planner"]
  );
  assert.deepEqual(search.keywords[0].en, [long, "planner"]);
  const settings = (await import("../../../settings/load.ts")).loadSettings();
  const out = await runStep("check-keywords", input, { settings });
  assert.equal(typeof out.sample, "boolean");
});

test("read-search with 1000 characters and a trailing space still answers through canned runStep", async () => {
  const r = await call(readSearch, "read-search", { sentence: `${"a".repeat(1000)} ` });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.available, true, JSON.stringify(r.body));
});

test("each mapper builds an input its step schema accepts", () => {
  holds(
    "read-reply",
    readReplyInput(
      {
        kind: "reply",
        reply: "Yes, invented.",
        thread: [{ from: "us", text: "Invented first message." }],
        needs: [{ id: "n1", title: "Invented planner" }],
        channel: "email"
      },
      day
    )
  );
  holds(
    "fit-application",
    fitApplicationInput(
      {
        kind: "application",
        lines: ["x".repeat(1000)],
        needs: [
          {
            id: "n1",
            title: "Invented planner",
            criteria: [{ id: "c1", kind: "must", question: "Planning", levels: [] }]
          }
        ]
      },
      day
    )
  );
  holds("write-message", writeMessageInput({ person: { name: "Mira Solenne", headline: "Data engineer" } }, day));
  holds(
    "fit-application",
    fitApplicationInput(
      {
        kind: "application",
        lines: ["short"],
        needs: [
          {
            id: "n1",
            title: "T".repeat(201),
            criteria: [{ id: "c1", kind: "must", question: "Planning", levels: [] }]
          }
        ]
      },
      day
    )
  );
  holds(
    "write-reasons",
    reasonsInput(
      {
        need: {
          title: "Invented planner",
          criteria: [{ id: "c1", name: "Rail", kind: "nice", text: "Has rail", levels: [{ t: "some rail" }] }]
        },
        reasons: [{ kind: "yes", text: "invented reason one" }]
      },
      day
    )
  );
  holds("read-search", {
    sentence: "a".repeat(1000),
    today: day,
    fields: [{ id: "titles", label: "Titles", kind: "values", values: null, min: null, max: null }]
  });
  holds(
    "check-keywords",
    checkKeywordsInput(
      "invented search",
      {
        noSearch: false,
        location: [],
        pastCompanies: [],
        currentCompanies: [],
        schools: [],
        fieldsOfStudy: [],
        languages: [],
        keywords: [],
        years: null,
        notes: [],
        plan: { mainFunction: { fr: "x".repeat(81), nl: "planner", en: "planner" } }
      },
      {
        location: [],
        languages: [],
        keywords: [
          {
            concept: "invented",
            fr: [],
            nl: [],
            en: ["x".repeat(81), ...Array.from({ length: 40 }, (_, i) => `term${i}`)]
          }
        ],
        pastCompanies: [],
        currentCompanies: [],
        schools: [],
        fieldsOfStudy: [],
        years: null,
        notes: []
      }
    )
  );
});

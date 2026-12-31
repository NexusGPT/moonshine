/* The Connect window of BoondManager, built from the kit only (public/app/_kit/connect-kit.js). It asks first which way the agency
   connects: with its own keys, or through a Nexus tool that covers BoondManager. Then it shows the steps and the boxes of that way.
   The boxes make the one key index.ts reads (lib/link.ts), the secret last; left empty, the kept key is tested. */

/* Written from BoondManager's help pages in December 2026. Nobody has compared the names with a real administrator's screen yet, nor
   those of Nexus with its own. The four names under the last step are the modules the user needs; a test that fails marks them. */
/** @typedef {import("../../../server/connectors/contracts/_shapes.ts").WindowSteps} WindowSteps */
/** @typedef {import("../../../server/connectors/contracts/_shapes.ts").WindowField} WindowField */
/** @typedef {{ box?: string, words: string }} Mark */
/** @typedef {{ name: string, label: string, logo: { box: string, line: string }, steps: WindowSteps, fields: WindowField[], order: string[],
 *   marks: { [mark: string]: Mark } }} Way */

const TITLE = "Connect your CRM";
/* what the test says of the agency's states, whichever way it reached them */
const STATES = {
  "open-states": {
    words: "BoondManager marks no opportunity state as active. Name yours in the setting open_states."
  },
  "states-setting": {
    words: "A setting names a state BoondManager does not have. Check open_states and do_not_contact_states."
  }
};
/** @type {Way} */
const DIRECT = {
  name: "direct",
  label: "Directly",
  logo: { box: "0 0 24 24", line: "M4 12h16 M14 6l6 6-6 6" },
  steps: {
    title: TITLE,
    who: "For a BoondManager administrator",
    list: [
      {
        acts: [
          { open: "Open BoondManager", url: "https://ui.boondmanager.com" },
          { go: ["Administration", "Developer space", "API/Sandbox"] }
        ]
      },
      { acts: [{ tick: "Allow calls to the REST API" }] },
      { acts: [{ say: "copy the client token and the client key" }] },
      {
        section: "The user Moonshine acts for",
        acts: [
          { say: "best a user made for Moonshine, who can read these and create candidates:" },
          { copy: "Candidates", permission: true },
          { copy: "Resources", permission: true },
          { copy: "Companies", permission: true },
          { copy: "Opportunities", permission: true },
          { go: ["Resources", "their card", "Admin"] },
          { say: "copy the user token" }
        ]
      }
    ]
  },
  fields: [
    { name: "clientToken", label: "Client token", type: "secret", step: 3 },
    { name: "clientKey", label: "Client key", type: "secret", step: 3 },
    { name: "userToken", label: "User token", type: "secret", step: 4 }
  ],
  order: ["clientToken", "userToken", "clientKey"],
  marks: {
    "keys": {
      words: "BoondManager refused these keys. Copy the three again, and check that API calls are allowed."
    },
    "quota": { words: "BoondManager's monthly limit of API calls is reached." },
    ...STATES
  }
};
/** @type {Way} */
const NEXUS = {
  name: "nexus",
  label: "Through Nexus",
  logo: { box: "0 0 24 24", line: "M2 12h6 M16 12h6 M8 7h8v10H8z" },
  steps: {
    title: TITLE,
    who: "For an administrator of your Nexus organization",
    list: [
      {
        acts: [{ open: "Open Nexus", url: "https://gpt.nexus" }, { say: "copy an API key, and the address of its API" }]
      },
      {
        acts: [{ go: ["My tools", "BoondManager"] }, { say: "copy the tool's id: the page's address ends with it" }]
      },
      { acts: [{ say: "copy the id of the tool's credential" }] }
    ]
  },
  fields: [
    { name: "key", label: "Nexus key", type: "secret", step: 1 },
    /* empty where the server names one (CRM_RELAY_BASE_URL) */
    { name: "address", label: "Nexus address", type: "url", placeholder: "https://", optional: true, step: 1 },
    { name: "tool", label: "Tool id", type: "text", step: 2 },
    { name: "credential", label: "Credential id", type: "text", step: 3 }
  ],
  order: ["address", "tool", "credential", "key"],
  marks: {
    "nexus-key": { box: "key", words: "Nexus refused this key." },
    "address": { box: "address", words: "Type the https address of the Nexus API: this server names none." },
    "tool": { box: "tool", words: "Nexus has no tool with this id for this key." },
    "credential": { box: "credential", words: "BoondManager refused the keys kept in Nexus under this id." },
    "nexus-ids": { words: "Nexus refused the call. Check the tool id and the credential id." },
    "quota-or-keys": {
      words: "BoondManager refused the call: its monthly limit is reached, or its keys in Nexus are wrong."
    },
    ...STATES
  }
};
/** An older installation, whose server holds the ids of its Nexus tool. It is not offered: its key alone can be changed here, and
 *  what it had stays (index.ts). @type {Way} */
const SERVER = {
  name: "server",
  label: "Through Nexus",
  logo: NEXUS.logo,
  steps: {
    title: TITLE,
    who: "For an administrator of your Nexus organization",
    list: [{ acts: [{ open: "Open Nexus", url: "https://gpt.nexus" }, { say: "copy an API key" }] }]
  },
  fields: [{ name: "key", label: "Nexus key", type: "secret", step: 1 }],
  order: ["key"],
  marks: {
    "server-ids": { words: "The server names no tool. Set CRM_TOOL_ID and CRM_CREDENTIAL_ID there." },
    "server-key": { box: "key", words: "The Nexus key is not set." }
  }
};
const WAYS = new Map([DIRECT, NEXUS, SERVER].map(way => [way.name, way]));
const BOTH_WAYS =
  'Moonshine copies from BoondManager every night. It adds a person there only when someone presses "Add to the CRM", and never changes an existing record.';
/* What it costs that no state of the agency says it, by the name lib/connection-test.ts gives it. */
const HIDDEN = {
  "Do not contact":
    'No candidate state in BoondManager says "Do not contact", so nobody will show with that mark. The setting do_not_contact_states can name yours.'
};

/** @type {import("../../../server/connectors/contracts/_shapes.ts").Mount} */
export default function mount(kit, ctx) {
  const frame = kit.frame({
    title: TITLE,
    brand: ctx.brand,
    wide: true,
    onClose: () => ctx.done({ result: "closed" })
  });
  /** @param {Parameters<typeof kit.connected>[0]} answer */
  function reached(answer) {
    const panel = kit.connected(answer, { again: start, hidden: HIDDEN });
    frame.body.replaceChildren(panel.el);
    panel.focus();
  }
  /** Connect, with what a test that failed says above it.
   * @param {ReturnType<typeof kit.failed>} failed @param {() => { key?: string }} given */
  const connect = (failed, given) =>
    kit.testButton(async () => {
      const answer = await ctx.call("test", given());
      if (answer.state === "connected") reached(answer);
      else failed.set(answer);
    });

  /** @param {string} [kept] the way of the kept key, which its own empty boxes test */
  function ask(kept) {
    const tiles = kit.pick("How do you connect BoondManager?", [DIRECT, NEXUS], way =>
      draw(way, way.name === kept).focus()
    );
    frame.body.replaceChildren(tiles.el);
  }
  /** The steps and the boxes of one way. @param {Way} way @param {boolean} kept */
  function draw(way, kept) {
    const steps = kit.steps(way.steps);
    const boxes = kit.fields(way.fields, { fresh: !kept, ...(kept ? { last4: ctx.state.last4 } : {}) });
    const failed = kit.failed({ service: "BoondManager", steps, boxes, marks: way.marks });
    const test = connect(failed, () => {
      const values = boxes.values();
      const typed = way.order.map(name => values[name].trim());
      if (!boxes.typed()) return {};
      return { key: way === SERVER ? typed[0] : kit.pack([way.name, ...typed]) };
    });
    const other = kit.action("Connect another way", () => ask(kept ? way.name : undefined));
    /* the server of an older installation says whether anything is written */
    const both = way === SERVER ? [] : [kit.cost(BOTH_WAYS).el];
    frame.side.replaceChildren(boxes.el, ...both, failed.el, kit.row(test.el, other.el).el);
    frame.body.replaceChildren(steps.el, frame.side);
    return { focus: boxes.focus, failed };
  }

  /** The question, until the server said which way is set up: then that one, with the failure the window opened on. An older installation
   *  is known by the ids on its server, also while its key is missing: it is never asked, or it would lose what those ids give it. */
  function start() {
    ask();
    ctx.call("way", {}).then(({ state }) => {
      const way = WAYS.get(state);
      /* somebody who picked one meanwhile goes on with it */
      if (way && !frame.side.isConnected) draw(way, !!ctx.kept).failed.set(ctx.state);
    });
  }

  if (ctx.mayType === false) {
    /* a member tests what an administrator set up */
    const failed = kit.failed({ service: "BoondManager", boxes: { el: frame.side } });
    frame.side.append(failed.el, connect(failed, () => ({})).el);
    failed.set(ctx.state);
  }
  if (ctx.state.state === "connected") reached(ctx.state);
  else if (ctx.mayType !== false) start();
  return frame;
}

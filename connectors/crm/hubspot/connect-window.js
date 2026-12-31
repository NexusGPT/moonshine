/* The Connect window of HubSpot, drawn through the kit only (docs/connectors/connect-window.md): how to make a service key,
   beside the one box it goes in. The names of the menus and buttons are those HubSpot shows, seen on a test account on 24
   December 2026. The first four permissions are those the connector's test reads with, in its order. The last one saves a
   person ("Add to the CRM"). The test cannot tell whether it was given, since that would write: the first save does. */
/** @type {import("../../../server/connectors/contracts/_shapes.ts").WindowSteps} */
const STEPS = {
  title: "Connect your CRM",
  who: "For a HubSpot super admin",
  whoElse: "or someone with the Developer tools access permission.",
  list: [
    {
      acts: [
        { open: "Open HubSpot", url: "https://app.hubspot.com/l/service-keys" },
        { go: ["Development", "Keys", "Service Keys"] }
      ]
    },
    { acts: [{ press: "Create service key" }, { say: "any name" }] },
    {
      acts: [
        { press: "Add new scope" },
        { copy: "crm.objects.contacts.read", permission: true },
        { copy: "crm.objects.companies.read", permission: true },
        { copy: "crm.objects.deals.read", permission: true },
        { copy: "crm.objects.owners.read", permission: true },
        { copy: "crm.objects.contacts.write", permission: true },
        { copy: "crm.objects.companies.write", permission: true },
        { press: "Update" }
      ]
    },
    { acts: [{ press: "Create" }, { say: "then again to confirm" }] },
    { acts: [{ press: "Copy" }, { say: "beside the hidden key" }] }
  ]
};

/* All contacts, or one of HubSpot's contact lists: its screens call them segments, its permission still says lists. That permission is
   named only when they are asked for without it. The hint also says the limit of the opt-out the copy reads (README.md). */
const CHOICE = {
  title: "Contacts to copy",
  all: "All contacts",
  one: "One segment",
  hint: 'Pick a segment if your contacts include client contacts. Only contacts unsubscribed from all email show as "No e-mail": an opt-out from one type of email is not read.',
  pick: "Pick a segment",
  reading: "Reading your segments",
  none: "HubSpot has no contact segment.",
  narrower: "People outside this segment leave Moonshine, except those in a need or a conversation.",
  noAnswer: "HubSpot did not answer.",
  permissionHint: "Add it to the key in HubSpot, then try again."
};

/** What it costs that HubSpot answers without a property, by the setting that names it. */
const WITHOUT = new Map([
  ["person_no_email", 'nobody will show as "No e-mail"'],
  ["person_linkedin", "a contact is not recognised when a search finds them"],
  ["person_do_not_contact", 'nobody will show as "Do not contact"']
]);
/** @param {string} told the property and its setting, as the test names them: "hs_email_optout (person_no_email)" */
const notGiven = told => {
  const [property, setting = ""] = told.replace(/\)$/, "").split(" (");
  return `HubSpot gives no ${property}, so ${WITHOUT.get(setting) ?? "it is not known"}. Correct the setting ${setting}, then copy again.`;
};

/** @type {import("../../../server/connectors/contracts/_shapes.ts").Mount} */
export default function mount(kit, ctx) {
  const frame = kit.frame({
    title: STEPS.title,
    brand: ctx.brand,
    wide: true,
    onClose: () => ctx.done({ result: "closed" })
  });
  const steps = kit.steps(STEPS);
  const key = kit.keyBox({ label: "Service key", last4: ctx.state.last4, step: STEPS.list.length });
  const failed = kit.failed({
    service: "HubSpot",
    steps,
    boxes: key,
    stillMissing: "HubSpot can take a few minutes to apply a permission."
  });
  const test = kit.testButton(async () => {
    const typed = key.value();
    const answer = await ctx.call("test", typed ? { key: typed } : {});
    if (answer.state === "connected") reached(answer);
    else failed.set(answer);
  });
  frame.body.prepend(steps.el);
  frame.side.append(key.el, failed.el, test.el);
  const whole = [...frame.body.children];
  /** @param {Parameters<typeof kit.connected>[0]} answer */
  function reached(answer) {
    const panel = kit.connected(answer, {
      again: () => frame.body.replaceChildren(...whole),
      hidden: Object.fromEntries((answer.hidden ?? []).map(name => [name, notGiven(name)])),
      choice: { ...CHOICE, read: () => ctx.call("groups", {}), save: id => ctx.call("group", { id }) }
    });
    frame.body.replaceChildren(panel.el);
    panel.focus();
  }
  failed.set(ctx.state);
  if (ctx.state.state === "connected") reached(ctx.state);
  return frame;
}

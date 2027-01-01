/* The words of the Sequences pages. Each text says what the code counts. */
import { APPSERVICE, APPWORDS } from "../words.ts";
import {
  BL,
  GY,
  IN,
  OR,
  PL,
  SK,
  an,
  box,
  clock,
  cross,
  env,
  g,
  man,
  n,
  say9,
  tick,
  tx
} from "../../_kit/react/say/draw.ts";
import type { Word, Words } from "./index.ts";

const frame = (w: number, h: number, stroke = "#dbe2f2") =>
  `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="${stroke}"/>`;
const bar = (x: number, y: number, w: number, c = "#d5dceb", a = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="5" rx="2.5" fill="${c}" ${a}/>`;
const arrow = (x1: number, x2: number, y = 56, a = "") =>
  `<path d="M${x1} ${y}H${x2}m-7-6 7 6-7 6" fill="none" stroke="${BL}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${a}/>`;
const link = `<rect x="-14" y="-14" width="28" height="28" rx="7" fill="${BL}"/><text y="6" text-anchor="middle" class="wl">in</text>`;
const stack = (ys: number[], mark: (i: number) => string) =>
  ys
    .map((y, i) =>
      g(
        134,
        y,
        `${frame(170, 26)}<g transform="translate(-68 0)">${man(PL, 0.8)}</g>${bar(-50, -3, 80 - i * 14)}${mark(i)}`,
        an("up9", i * 130)
      )
    )
    .join("");

/** a channel a step goes out by */
export const channels: { [id: string]: Word } = {
  "ch-inv": {
    title: "Invitation",
    pic:
      g(70, 56, man(BL, 2)) +
      g(198, 56, man(GY, 2)) +
      arrow(96, 170, 56, an("growx9", 250)) +
      g(134, 30, link, an("pop9", 700)) +
      g(216, 34, tick(), an("pop9", 1000)),
    text: `Asks a person on ${APPSERVICE.networkHead} to connect. A message can follow only once they accept.`
  },
  "ch-msg": {
    title: `${APPSERVICE.networkHead} message`,
    pic: g(66, 56, man(BL, 2)) + g(134, 56, link, an("fly9", 150, -50, 0)) + g(200, 52, say9(BL, 56), an("pop9", 650)),
    text: `A message to someone you are connected with on ${APPSERVICE.networkHead}.`
  },
  "ch-inm": {
    title: "Paid message",
    pic:
      g(70, 56, man(PL, 2)) +
      g(190, 56, say9(IN, 60), an("fly9", 250, -80, 0)) +
      g(134, 30, `<circle r="12" fill="${OR}"/><text y="5" text-anchor="middle" class="wl">€</text>`, an("pop9", 700)),
    text: `A ${APPSERVICE.networkHead} message to someone you are not connected with. It uses a credit of the account.`
  },
  "ch-out": {
    title: "Email",
    pic:
      g(64, 56, frame(62, 72) + bar(-22, -24, 44) + bar(-22, -12, 30) + bar(-22, 0, 38)) +
      g(150, 56, `<g transform="scale(2.6)">${env}</g>`, an("fly9", 250, -80, 0)) +
      g(216, 56, man(BL, 1.8), an("fade9", 600)),
    text: "A message from your mailbox to their address."
  }
};

/* The families: a table with one column lit, the tabs with one lit, a list cut down, a form's line. Only the detail changes. */
const bars = (x: number, y: number, w: number[], c = "#d5dceb") =>
  w.map((v, i) => bar(x, y + i * 16, v, c, an("growx9", 150 + i * 110))).join("");
const column = (detail: string) =>
  g(134, 56, frame(196, 90)) +
  bars(48, 40, [44, 38, 48, 34]) +
  `<rect x="112" y="16" width="46" height="80" rx="8" fill="#eaf0ff"/>` +
  g(135, 28, detail, an("pop9", 450)) +
  bars(118, 48, [34, 26, 30]) +
  bars(172, 40, [44, 30, 40, 36]);
const tabs = (lit: number, detail: string) =>
  [0, 1, 2, 3]
    .map(i =>
      g(62 + i * 48, 26, `<rect x="-21" y="-10" width="42" height="20" rx="10" fill="${i === lit ? BL : "#e8ecf6"}"/>`)
    )
    .join("") + g(134, 72, frame(196, 56) + detail, an("up9", 200));
const some = (keep: number[], detail: string) =>
  [0, 1, 2, 3, 4]
    .map(i =>
      g(
        108,
        20 + i * 18,
        `${frame(132, 14)}${bar(-56, -2.5, 60 + (i % 3) * 14, keep.includes(i) ? BL : "#e3e7f0")}`,
        keep.includes(i) ? an("up9", i * 110) : ""
      )
    )
    .join("") + g(216, 56, detail, an("pop9", 700));
const sheet = (detail: string) =>
  g(134, 56, frame(196, 84)) +
  bar(52, 32, 70) +
  bar(52, 76, 50) +
  bar(52, 54, 90) +
  g(188, 56, detail, an("pop9", 400));
const word = (s: string) => tx(s, 0, 4, "sl");
const chip = (s: string, c = "#e8eefc", w = 56) =>
  `<rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12" fill="${c}"/>${word(s)}`;
const col = (title: string, mark: string, text: string): Word => ({ title, pic: column(mark), text });
const view = (title: string, keep: number[], mark: string, text: string): Word => ({
  title,
  pic: some(keep, mark),
  text
});
const part = (title: string, lit: number, mark: string, text: string): Word => ({ title, pic: tabs(lit, mark), text });
const set = (title: string, mark: string, text: string): Word => ({ title, pic: sheet(mark), text });

const more: Words = {
  name: col("Sequence", env, "The name of the sequence, with the need and client it writes for."),
  path: col(
    "Path",
    `<path d="M-14 0H14" stroke="${BL}" stroke-width="2"/><circle cx="-14" r="4" fill="${BL}"/><circle r="4" fill="${SK}"/><circle cx="14" r="4" fill="${IN}"/>`,
    "The steps in order, each with its channel, spread over the days they wait. Open the sequence to change them."
  ),
  owners: col("Owners", man(BL, 0.9), "The people of your team who last changed what it sends."),
  chans: col(
    "Channels",
    link.replace(/28/g, "20").replace(/-14/g, "-10"),
    "Every channel any of its steps goes out by."
  ),
  client: col("Client", box("C", IN, 18), "The client of the need this sequence writes for."),
  need: col("Need", box("N", BL, 18), "The need this sequence was made for. Its people are offered to add."),
  statecol: col(
    "State",
    `<circle r="7" fill="#0f7a4a"/>`,
    "Running, paused, draft or archived. Only a running one sends."
  ),
  sentcol: col("Messages sent", env, "All messages that left, over all steps and people. A practice run is not in it."),
  steps: col("Steps", word("1·2·3"), "How many messages the sequence can send to one person."),
  length: col("Length", word("7 d"), "Days from the first message to the last one."),
  language: col("Language", word("EN"), "The language its messages are written in."),
  period: set(
    "Period",
    chip("30 days"),
    "Counts only what happened in these days: messaged, replied and the reply rate."
  ),
  clientfilter: view("Client filter", [0, 2], box("C", IN, 26), "Shows only the sequences of the clients you pick."),
  vall: view(
    "In use",
    [0, 1, 2, 3],
    tick(),
    "Running and paused sequences. Drafts and archived ones have their own tabs."
  ),
  vmine: view("Mine", [1, 3], man(BL, 2), "The sequences you last changed."),
  vlow: view(
    "Few replies",
    [2, 4],
    word("≤ 33 %"),
    "Sequences where a third or fewer of the people written to answered."
  ),
  vdraft: view("Drafts", [4], chip("draft"), "Made and never started: nothing leaves from them."),
  varchive: view("Archived", [3], box("▤", GY, 30), "Put away. Nothing goes out; restore one to use it again."),
  qperson: col("Person", man(BL, 0.9), "Who the message goes to, with their job."),
  qchannel: col("Channel", env, "The way this message goes out: it belongs to its step."),
  qmessage: col("Message", say9(BL, 30), "The text as it will leave. Open the line to read it all or change it."),
  qsequence: col("Sequence", box("S", BL, 18), "The sequence this message is a step of."),
  qstep: col("Step", word("2/3"), "The place of this message among the steps of its sequence."),
  qchecked: col("Checked", tick(), "Ticked once someone has read the text and finds it right."),
  qservice: col("Service", box("in", BL, 18), "The service that carries the message: its daily limit counts there."),
  qsender: col("Sender", man(IN, 0.9), "Who last changed what the sequence sends."),
  qjob: col("Job", box("J", GY, 18), "What the person does now, as on their page."),
  qday: col("Day", clock(BL), "The day it leaves. From the menu of the line it can go a day later."),
  qall: view("All", [0, 1, 2, 3, 4], env, "Every message waiting, on every day."),
  qtoday: view("Today", [0, 1], clock(BL), "What leaves today."),
  qfirst: view(
    "First messages",
    [0, 3],
    word("step 1"),
    "Only the first step of each person: the message that opens the talk."
  ),
  qcheck: view("To check", [1, 2], tick("#0f7a4a"), "Today’s messages that nobody has ticked yet."),
  held: set("Held", cross, "This message does not leave as it is. The line says why."),
  tabpath: part("Path", 0, env + "", "The steps of the sequence and the text of each."),
  tabpeople: part("People", 1, man(BL, 1.4), "Everyone in the sequence, the step each is at, and who stopped."),
  tabresults: part("Results", 2, word("40 %"), "What each step sent and brought back."),
  tabrules: part("Rules", 3, clock(BL), "When it sends, how fast, and who is left out."),
  count: set("People in it", man(BL, 2), "Everyone added to this sequence, whatever step they are at."),
  days: set("Wait", chip("4 days"), "The days between one message and the next, counted from the one before."),
  chars: set("Length of the text", word("186 of 1,900"), "Characters used, against the most this channel takes."),
  variable: set(
    "Variable",
    chip("First name", "#e8eefc", 76),
    "Replaced by the person’s own value when the message leaves."
  ),
  preview: set("Text or preview", say9(BL, 44), "Edit the text with its variables, or read it as one person gets it."),
  lang: set("Language", chip("EN · FR"), "Which language of this step you see and edit."),
  zoom: set("Zoom", word("100 %"), "How large the path is drawn."),
  fall: view("All", [0, 1, 2, 3, 4], man(BL, 2), "Everyone in the sequence."),
  fdue: view("Due today", [0, 2], clock(BL), "People with a message leaving today."),
  fwait: view("Waiting", [1, 3], clock(GY), "People whose next message is on a later day, or held."),
  fstop: view("Stopped", [4], cross, "People who get nothing more: they answered, or someone stopped them."),
  stands: set("Where they stand", chip("Step 2"), "The last thing that happened to this person, or what comes next."),
  bystep: set("Step by step", box("1", BL, 30), "One line for each step: what left, what came back and who waits."),
  stepcol: col("Step", word("1"), "The message of this step: its channel and first words."),
  best: set(
    "Best step",
    tick("#0f7a4a"),
    "The step with the highest share of answers, among those sent more than once."
  ),
  records: set("Records", box("≡", BL, 30), "Each send, one by one: who, which step, what happened and when."),
  rperson: col("Person", man(BL, 0.9), "Who this send was for."),
  rstatus: col(
    "Status",
    `<circle r="7" fill="${OR}"/>`,
    "What happened to this send: it left, it was a practice run, or why not."
  ),
  rwhen: col("When", clock(BL), "The day and hour of the send."),
  hours: set("Sending hours", clock(BL), "The days and hours messages may leave, in the time zone shown."),
  zone: set("Time zone", word("Brussels"), "The hours are read on this clock."),
  day: set(
    "A sending day",
    chip("09:00–17:00", "#e8eefc", 92),
    "Messages leave inside these hours. A closed day sends nothing."
  ),
  dayhours: set("Hours of the day", word("8 h"), "How many hours of this day can send."),
  nothing: set("What leaves next", env, "What the sending hours and the people waiting give for the coming days."),
  date: set("A day ahead", chip("12"), "How many messages leave that day. Press it to see who gets what."),
  heldpeople: set("Held", cross, "People whose next step is held back. Press to see them and why."),
  first: set(
    "First message",
    `<rect x="-12" y="-12" width="24" height="24" rx="5" fill="${BL}"/>`,
    "A person’s first step: blue in the days ahead."
  ),
  follow: set(
    "Follow-up",
    `<rect x="-12" y="-12" width="24" height="24" rx="5" fill="${SK}"/>`,
    "A later step to someone already written to: pale blue."
  ),
  pace: set("Pace", chip("20 a day"), "How many messages and new people this sequence may start each day."),
  whom: set("People", man(BL, 2), "Who is left out, who stops, and whether each send waits for a yes."),
  from: set("Sends from", env, "The accounts the messages leave from, and what each may still send today."),
  account: set("Account", tick("#0f7a4a"), "One account of yours: connected or not, and what it has left today."),
  changes: set(
    "What Save changes",
    box("Δ", BL, 30),
    "What will differ once you save: days, waiting messages and people."
  )
};

export const words: Words = {
  ...more,
  ...channels,
  added: {
    title: "Added",
    pic:
      g(56, 56, man(BL, 1.8), an("fly9", 100, -40, 0)) +
      arrow(84, 124, 56, an("fade9", 500)) +
      g(188, 56, frame(96, 86, BL) + [-24, 0, 24].map(y => g(0, y, man(PL, 0.9))).join("")) +
      g(232, 18, box("+", BL, 22), an("pop9", 800)),
    text: "People put into the sequence. Nothing has to have left for them yet."
  },
  messaged: {
    title: "Messaged",
    pic:
      g(60, 56, man(BL, 1.8)) +
      [0, 1, 2].map(i => g(124 + i * 40, 56, say9(i ? SK : BL, 36), an("fly9", 150 + i * 220, -60, 0))).join("") +
      g(238, 56, man(GY, 1.4)),
    text: "People the sequence has written to at least once. A practice run counts too, though nothing left."
  },
  replied: {
    title: APPWORDS.stage(3),
    pic:
      g(64, 56, man(BL, 1.8)) +
      g(200, 56, man(IN, 1.8)) +
      g(130, 38, say9(BL, 50), an("fly9", 100, -40, 0)) +
      g(136, 76, say9(IN, 50), an("fly9", 700, 40, 0)),
    text: "People who wrote back, whatever they said. Counted once each, however many steps they got."
  },
  interested: {
    title: "Interested",
    pic:
      g(64, 56, man(BL, 2)) +
      g(152, 56, say9(IN, 76), an("pop9", 150)) +
      g(
        214,
        34,
        `<circle r="16" fill="#0f7a4a"/><path d="M-7 1h4v8h-4zM-1 9V1l4-9c3 0 3 3 2 6h5c2 0 3 2 2 4l-2 6c-.4 1-1 1-2 1z" fill="#fff"/>`,
        an("pop9", 650)
      ),
    text: "Replies the messaging service read as a yes. Counted after the step the person answered."
  },
  interview: {
    title: "Interview",
    pic:
      g(70, 56, man(BL, 2)) +
      g(198, 56, man(IN, 2)) +
      g(134, 56, frame(52, 52, BL) + bar(-16, -10, 32, BL) + bar(-16, 2, 22), an("pop9", 300)) +
      g(160, 32, tick(), an("pop9", 800)),
    text: "Of those who replied, the people whose step in the need is now Interview."
  },
  rate: {
    title: "Reply rate",
    pic:
      n(10, i => g(30 + i * 23, 46, man(PL))) +
      n(4, i => g(30 + i * 23, 46, man(BL), an("fade9", 250 + i * 150))) +
      `<rect x="22" y="76" width="224" height="9" rx="4.5" fill="#e6ebf6"/><rect class="q9 growx9" style="--d:850ms" x="22" y="76" width="90" height="9" rx="4.5" fill="${BL}"/>`,
    text: "Of the people who were written to, how many wrote back."
  },
  next: {
    title: "Next",
    pic:
      [-2, -1, 0, 1, 2]
        .map(k => g(134 + k * 44, 56, frame(36, 48, k === 0 ? BL : "#dbe2f2") + bar(-10, -12, 20, "#d5dceb")))
        .join("") + g(134, 62, env, an("pop9", 500)),
    text: "The next day a message of this sequence leaves. “Today” opens what goes today."
  },
  queue: {
    title: "Queue",
    pic: stack([28, 58, 88], i => (i ? g(68, 0, clock(SK), "") : g(68, 0, tick(), an("pop9", 700)))),
    text: "Every message that will leave, day by day. Read it, check it, move it a day later or stop it first."
  },
  active: {
    title: "Running",
    pic:
      g(
        62,
        56,
        `<rect x="-28" y="-15" width="56" height="30" rx="15" fill="${BL}"/><circle cx="13" r="11" fill="#fff"/>`,
        an("pop9", 100)
      ) + [150, 188, 226].map((x, i) => g(x, 56, env, an("fly9", 400 + i * 220, -70, 0))).join(""),
    text: "Messages leave on the sending days and hours. Pause it and nothing leaves until you start it again."
  },
  paused: {
    title: "Paused",
    pic:
      g(
        62,
        56,
        `<rect x="-28" y="-15" width="56" height="30" rx="15" fill="${GY}"/><circle cx="-13" r="11" fill="#fff"/>`,
        an("pop9", 100)
      ) +
      g(
        176,
        56,
        `<rect x="-22" y="-26" width="14" height="52" rx="4" fill="${IN}"/><rect x="8" y="-26" width="14" height="52" rx="4" fill="${IN}"/>`,
        an("up9", 400)
      ),
    text: "Nothing leaves. The people keep their place and go on from there when it starts again."
  },
  practice: {
    title: "Practice",
    pic:
      g(66, 56, env) +
      arrow(92, 140, 56, an("growx9", 150)) +
      `<path d="M168 22v68" stroke="${OR}" stroke-width="4" stroke-dasharray="6 5" class="q9 fade9" style="--d:450ms"/>` +
      g(168, 56, cross, an("pop9", 800)) +
      g(222, 56, man(GY, 1.8)),
    text: "Nothing leaves. Each send is written down as if it went, so you can see the whole run."
  },
  limit: {
    title: "Daily limit",
    pic:
      n(8, i => g(34 + i * 29, 70, env, an("up9", i * 90))) +
      `<path d="M178 20v68" stroke="${OR}" stroke-width="2.5" stroke-dasharray="5 4"/>` +
      g(178, 18, tx("max a day", 0, 0, "sl"), an("fade9", 800)),
    text: "The most messages of this kind the team lets out in a day. The figure is what is planned today; the rest wait."
  },
  perday: {
    title: "Messages a day",
    pic:
      g(134, 56, frame(176, 78)) +
      n(5, i => g(78 + i * 28, 62, env, an("up9", i * 140))) +
      g(134, 30, tx("today", 0, 0, "sl")),
    text: "The most messages this sequence sends in one day. With no limit, only the team’s limits hold."
  },
  newperday: {
    title: "New people a day",
    pic:
      n(3, i => g(40 + i * 34, 56, man(BL, 1.3), an("fly9", 150 + i * 200, -30, 0))) +
      `<path d="M152 24v64" stroke="${OR}" stroke-width="2.5" stroke-dasharray="5 4"/>` +
      n(3, i => g(182 + i * 30, 56, man(GY, 1.1))),
    text: "The most people who start the first step in one day. The others wait their turn."
  },
  weeks: {
    title: "Coming weeks",
    pic: n(7, i => {
      const a = [34, 40, 30, 22, 36, 8, 6][i],
        b = [8, 14, 20, 16, 12, 4, 2][i];
      return g(
        44 + i * 30,
        92,
        `<rect x="-9" y="${-a - b}" width="18" height="${b}" rx="3" fill="${SK}"/><rect x="-9" y="${-a}" width="18" height="${a}" rx="3" fill="${BL}"/>`,
        an("up9", i * 90)
      );
    }),
    text: "Messages leaving each day at this pace, from the people waiting. Blue is a first message, pale a follow-up."
  },
  stop: {
    title: "Stop on reply",
    pic:
      g(46, 56, env) +
      g(100, 56, env, an("fade9", 150)) +
      g(140, 34, say9(IN, 46), an("pop9", 550)) +
      g(168, 56, `<rect x="-4" y="-24" width="8" height="48" rx="4" fill="${OR}"/>`, an("up9", 850)) +
      g(204, 56, env.replace(BL, GY)) +
      g(236, 56, env.replace(BL, GY)),
    text: "When a person answers, nothing more of this sequence goes to them."
  },
  skip: {
    title: "Contacted lately",
    pic:
      g(70, 56, man(PL, 2)) +
      g(132, 56, `<g transform="scale(2)">${clock(BL)}</g>`, an("pop9", 250)) +
      arrow(162, 200, 56, an("fade9", 600)) +
      g(228, 56, cross, an("pop9", 900)),
    text: "People another sequence wrote to in these days are left out. The team’s wait between contacts holds too."
  },
  ask: {
    title: "Ask before each send",
    pic:
      g(62, 56, env) +
      g(
        134,
        56,
        `<circle r="26" fill="#fff" stroke="${BL}" stroke-width="2.5" stroke-dasharray="5 5"/>${man(BL, 1.6)}`,
        an("pop9", 250)
      ) +
      g(152, 36, tick(), an("pop9", 800)) +
      arrow(176, 224, 56, an("growx9", 1000)),
    text: "Each message waits in the queue until someone says yes to it."
  },
  wait: {
    title: "Wait here",
    pic:
      g(62, 56, box("1", BL, 34)) +
      g(206, 56, box("2", GY, 34)) +
      [0, 1, 2].map(i => g(108 + i * 28, 56, man(PL, 1.2), an("fly9", 200 + i * 200, -40, 0))).join("") +
      g(134, 24, clock(OR), an("pop9", 800)),
    text: "People whose next message is this step and has not left yet."
  },
  sent: {
    title: "Sent",
    pic:
      g(52, 56, box("1", BL, 34)) +
      [0, 1, 2].map(i => g(120 + i * 44, 56, env, an("fly9", 150 + i * 220, -80, 0))).join("") +
      g(232, 30, tick(), an("pop9", 950)),
    text: "Messages of this step that left. A practice count says what a practice run would have sent."
  },
  stepreplied: {
    title: "Replied after this step",
    pic:
      g(52, 56, box("1", BL, 34)) +
      arrow(80, 130, 56, an("growx9", 200)) +
      g(166, 44, say9(IN, 50), an("pop9", 600)) +
      g(216, 70, man(IN, 1.6), an("fade9", 800)),
    text: "People whose answer came after this step and before the next one."
  },
  steprate: {
    title: "Reply rate of the step",
    pic:
      g(58, 56, box("%", BL, 40)) +
      n(5, i => g(110 + i * 30, 56, man(i < 2 ? BL : PL, 1.1), an("fade9", 200 + i * 140))),
    text: "Of the messages of this step that left, the share that got an answer."
  }
};

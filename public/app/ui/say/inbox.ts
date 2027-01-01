/* The words of the Inbox. Each text says what the code counts. */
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
  say9,
  tick,
  tx
} from "../../_kit/react/say/draw.ts";
import type { Words } from "./index.ts";
import { channels } from "./sequences.ts";

const frame = (w: number, h: number, stroke = "#dbe2f2") =>
  `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="${stroke}"/>`;
/* a person, what they wrote, and what stands for how it was read */
const said = (mark: string, delay = 700) =>
  g(60, 56, man(BL, 2)) + g(130, 50, say9(IN, 62), an("pop9", 150)) + g(206, 56, mark, an("pop9", delay));
const disc = (c: string, inner: string) => `<circle r="20" fill="${c}"/>${inner}`;
const line = (d: string) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
const READ = " The messaging service reads this from their last reply.";
const tabs = (mine: string, a = "") => g(134, 58, frame(204, 84) + mine, a);
const rowOf = (y: number, who: string, d: number) =>
  g(
    0,
    y,
    `${frame(170, 24)}<g transform="translate(-68 0)">${man(who, 0.8)}</g><rect x="-50" y="-2" width="70" height="4" rx="2" fill="#d5dceb"/>`,
    an("up9", d)
  );

/** one thing marked on a person's line or card: the line with the thing lit */
const marked = (title: string, mark: string, text: string) => ({
  title,
  pic:
    g(134, 56, `${frame(208, 60)}<g transform="translate(-76 0)">${man(PL, 1.4)}</g>`) +
    `<rect x="88" y="44" width="78" height="6" rx="3" fill="#d5dceb"/><rect x="88" y="62" width="52" height="6" rx="3" fill="#e6ebf6"/>` +
    g(204, 56, mark, an("pop9", 450)),
  text
});
const word = (s: string) => `<rect x="-26" y="-12" width="52" height="24" rx="12" fill="#e8eefc"/>${tx(s, 0, 4, "sl")}`;
const facet = (title: string, mark: string, text: string) => ({
  title,
  pic:
    g(134, 30, `${frame(196, 24)}<rect x="-84" y="-2.5" width="60" height="5" rx="2.5" fill="#d5dceb"/>`) +
    g(62, 30, `<g transform="scale(.7)">${mark}</g>`, an("pop9", 150)) +
    g(
      134,
      68,
      `${frame(170, 20)}<rect x="-70" y="-2.5" width="90" height="5" rx="2.5" fill="${BL}"/>`,
      an("up9", 350)
    ) +
    g(
      134,
      94,
      `${frame(170, 20)}<rect x="-70" y="-2.5" width="60" height="5" rx="2.5" fill="#d5dceb"/>`,
      an("up9", 480)
    ),
  text
});

export const words: Words = {
  day: marked("Day", word("Tue"), "Conversations are grouped by the day of their last message."),
  need: marked(
    "Need",
    box("N", BL, 26),
    "The job this person is in. A press on it in the open conversation shows the need."
  ),
  noneed: marked(
    "No need yet",
    box("+", GY, 26),
    "This person is in no job. Add them to one from the open conversation."
  ),
  holder: marked(
    "Held by",
    man(BL, 1.3),
    "The colleague who answers this conversation. Press to take it or hand it over."
  ),
  unread: marked("Unread", `<circle r="7" fill="${BL}"/>`, "They wrote since someone last opened it."),
  stamp: marked(
    "Last message",
    `<g transform="scale(1.6)">${clock(GY)}</g>`,
    "When the last message of this conversation was written."
  ),
  facts: marked("About them", word("10 y"), "Where they are and how long they have worked, as their profile says."),
  nextstep: marked("Next step", tick(BL), "What their place in the need asks for next."),
  sequence: marked("Sequence", box("S", IN, 26), "The sequence that wrote this message. Press to open it."),
  msgday: marked("Day", word("26 Dec"), "The messages under it were written that day."),
  sent: marked("Who and when", word("09:00"), "Who wrote this message, when, and by which way."),
  draftai: marked("Draft with AI", box("✦", BL, 26), "The AI writes a first answer. Nothing leaves until you send it."),
  "ch-all": marked("All channels", env, "Every conversation of this tab, whatever channel it came by."),
  "f-need": facet("Need", box("N", BL, 24), "Keeps the conversations of one job."),
  "f-mean": facet("Answer", disc("#0f7a4a", ""), "Keeps those whose last reply was read this way."),
  "f-own": facet("Held by", man(BL, 1.2), "Keeps the conversations one person holds."),
  "f-chan": facet("Channel", env, "Keeps one way of writing."),
  "f-seq": facet("Sequence", box("S", IN, 24), "Keeps the conversations one sequence started."),
  "f-is": facet("State", `<circle r="9" fill="${OR}"/>`, "Keeps those waiting, done, snoozed or unread."),
  interested: {
    title: "Interested",
    pic: said(disc("#0f7a4a", line("M-9 1-3 7 9-6"))),
    text: `They want to hear more.${READ}`
  },
  later: {
    title: "Open later",
    pic: said(`<g transform="scale(1.8)">${clock(OR)}</g>`),
    text: `Not now, but perhaps later.${READ}`
  },
  constraint: {
    title: "Has a condition",
    pic: said(disc(BL, tx("!", 0, 7, "nl").replace('class="nl"', 'class="wl" style="font-size:20px"'))),
    text: `Yes, if something is met: a place, a pay, a date.${READ}`
  },
  referral: {
    title: "Suggests someone else",
    pic:
      g(52, 56, man(BL, 2)) +
      g(124, 44, say9(IN, 44), an("pop9", 150)) +
      `<path d="M150 62H190m-7-6 7 6-7 6" fill="none" stroke="${BL}" stroke-width="2" class="q9 growx9" style="--d:450ms"/>` +
      g(216, 56, man(SK, 2), an("fly9", 750, -40, 0)),
    text: `They name another person for the job.${READ}`
  },
  elsewhere: {
    title: "Already in a process elsewhere",
    pic:
      g(60, 56, man(BL, 2)) +
      g(188, 34, box("A", GY, 30), an("fade9", 200)) +
      g(188, 80, box("B", IN, 30), an("pop9", 500)) +
      `<path d="M86 58C130 58 128 80 168 80" fill="none" stroke="${IN}" stroke-width="2" class="q9 growx9" style="--d:350ms"/>`,
    text: `They are going through hiring with another company.${READ}`
  },
  "wrong-person": {
    title: "Wrong person",
    pic: g(100, 56, man(GY, 2.4)) + g(176, 56, man(BL, 2.4), an("fade9", 500)) + g(120, 34, cross, an("pop9", 700)),
    text: `The message did not reach the person it was for.${READ}`
  },
  declined: {
    title: "Not interested",
    pic: said(disc("#c3cada", line("M-7-7 7 7M7-7-7 7"))),
    text: `A no to this job.${READ}`
  },
  "opt-out": {
    title: "Asked not to be contacted",
    pic:
      g(60, 56, man(BL, 2)) +
      g(140, 56, env.replace(BL, GY), an("fly9", 100, -30, 0)) +
      g(
        200,
        56,
        `<circle r="22" fill="none" stroke="#b3261e" stroke-width="4"/><path d="M-15-15 15 15" stroke="#b3261e" stroke-width="4"/>`,
        an("pop9", 600)
      ),
    text: `Never write to them again. Sequences and new messages stop for this person.`
  },
  automatic: {
    title: "Automatic reply",
    pic:
      g(
        62,
        56,
        `<rect x="-22" y="-20" width="44" height="40" rx="9" fill="${GY}"/><circle cx="-9" cy="-4" r="4" fill="${IN}"/><circle cx="9" cy="-4" r="4" fill="${IN}"/><rect x="-11" y="8" width="22" height="4" rx="2" fill="${IN}"/>`
      ) +
      g(150, 56, say9(PL, 70), an("fly9", 200, -50, 0)) +
      g(216, 56, `<g transform="scale(1.4)">${clock(SK)}</g>`, an("pop9", 800)),
    text: "Sent by their mailbox, not by them: an out-of-office or the like."
  },
  applied: {
    title: "Applied",
    pic:
      g(56, 56, man(BL, 2)) +
      g(
        134,
        56,
        frame(52, 64) +
          `<rect x="-17" y="-20" width="34" height="5" rx="2.5" fill="#d5dceb"/><rect x="-17" y="-8" width="26" height="5" rx="2.5" fill="#d5dceb"/>`,
        an("fly9", 200, -40, 0)
      ) +
      g(210, 56, box("job", BL, 40), an("pop9", 700)),
    text: "They wrote first, from a job post or the website form, and nobody has answered yet."
  },
  waiting: {
    title: "Waiting",
    pic:
      g(70, 56, say9(IN, 60), an("pop9", 100)) +
      g(152, 56, `<g transform="scale(3)">${clock(BL)}</g>`) +
      g(216, 40, `<circle r="12" fill="${OR}"/><text y="5" text-anchor="middle" class="wl">!</text>`, an("pop9", 900)),
    text: "How long this person has waited for an answer. It turns red after a day."
  },
  snoozed: {
    title: "Snoozed",
    pic:
      g(112, 56, say9(PL, 76), an("fade9", 100)) +
      g(182, 30, `<text class="nl" text-anchor="middle">z</text>`, an("up9", 300)) +
      g(204, 18, `<text class="sl" text-anchor="middle">z</text>`, an("up9", 550)) +
      g(196, 76, `<g transform="scale(1.6)">${clock(IN)}</g>`, an("pop9", 850)),
    text: "Put aside until a time you chose. A new message from them brings it back sooner."
  },
  mine: {
    title: "Mine",
    pic: tabs(rowOf(-22, BL, 100) + rowOf(10, SK, 250), "") + g(214, 26, box("you", BL, 30), an("pop9", 700)),
    text: "Conversations waiting for an answer that you hold, or that nobody holds."
  },
  team: {
    title: "Team",
    pic:
      g(66, 56, man(PL, 1.8), an("up9", 0)) +
      g(134, 56, man(BL, 1.8), an("up9", 150)) +
      g(202, 56, man(PL, 1.8), an("up9", 300)) +
      g(134, 90, say9(IN, 36), an("pop9", 700)),
    text: "Conversations waiting for an answer that a colleague holds."
  },
  theirs: {
    title: "Waiting on them",
    pic:
      g(56, 56, man(IN, 2)) +
      g(130, 56, say9(BL, 56), an("fly9", 100, -40, 0)) +
      g(214, 56, man(BL, 2)) +
      g(214, 20, clock(OR), an("pop9", 700)),
    text: "Nothing is waiting on your side: you wrote last, or it is put aside."
  },
  done: {
    title: "Done",
    pic: tabs(rowOf(-12, GY, 100), "") + g(196, 80, tick("#0f7a4a"), an("pop9", 600)),
    text: "Marked done, or “not now”. Nothing more is owed."
  },
  all: {
    title: "All",
    pic: tabs(rowOf(-12, GY, 100), "") + g(196, 80, tick("#0f7a4a"), an("pop9", 600)),
    text: "Every conversation, whatever its turn: yours, the team's, waiting and done."
  },
  "ch-li": channels["ch-msg"],
  "ch-rec": channels["ch-inm"],
  "ch-ol": channels["ch-out"],
  "ch-web": {
    title: "Website",
    pic:
      g(
        84,
        56,
        frame(104, 70) +
          `<rect x="-52" y="-35" width="104" height="16" rx="8" fill="${PL}"/><circle cx="-40" cy="-27" r="2.5" fill="#fff"/><circle cx="-31" cy="-27" r="2.5" fill="#fff"/><rect x="-34" y="-6" width="68" height="8" rx="4" fill="#e6ebf6"/><rect x="-34" y="10" width="40" height="11" rx="4" fill="${BL}"/>`
      ) + g(196, 56, `<g transform="scale(2.2)">${env}</g>`, an("fly9", 500, -80, 0)),
    text: "Written through the form on your website."
  },
  "ch-job": {
    title: "Job post",
    pic:
      g(
        72,
        56,
        frame(60, 76) +
          `<rect x="-20" y="-26" width="40" height="6" rx="3" fill="${IN}"/><rect x="-20" y="-12" width="32" height="4" rx="2" fill="#d5dceb"/><rect x="-20" y="14" width="40" height="12" rx="4" fill="${BL}"/>`
      ) +
      g(166, 56, man(BL, 2), an("fly9", 300, 60, 0)) +
      g(214, 34, tick(), an("pop9", 850)),
    text: "A person who applied to a job post of yours."
  }
};

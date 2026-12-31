/* The words of the page of a need. Each text says what the code counts. */
import { BL, GY, IN, OR, PL, SK, an, box, clock, cross, g, man, n, tick, tx } from "../../_kit/react/say/draw.ts";
import { SC } from "../home/pictures.ts";
import type { Words } from "./index.ts";

const row = (y: number, mark: string, a = "", words = 96) =>
  g(
    134,
    y,
    `<rect x="-96" y="-13" width="192" height="26" rx="8" fill="#fff" stroke="#e2e7f2"/><g transform="translate(-78 0)">${man(PL, 0.8)}</g><rect x="-60" y="-2" width="${words}" height="4" rx="2" fill="#d5dceb"/><g transform="translate(78 0)">${mark}</g>`,
    a
  );
const dot = (c: string, sign: string) =>
  `<circle r="9" fill="${c}"/><text y="4" text-anchor="middle" class="wl">${sign}</text>`;
const strip = (cells: [string, string][]) =>
  cells
    .map(([points, fill], i) =>
      g(
        58 + i * 51,
        56,
        `<rect x="-23" y="-30" width="46" height="60" rx="8" fill="${fill}"/>${tx(points, 0, -10, "sl")}<rect x="-15" y="4" width="30" height="4" rx="2" fill="#fff"/><rect x="-15" y="13" width="20" height="4" rx="2" fill="#fff"/>`,
        an("up9", i * 190)
      )
    )
    .join("");
const bar = (y: number, from: number, to: number, c: string, d = 300) =>
  `<rect x="70" y="${y}" width="150" height="9" rx="4.5" fill="#e6ebf6"/><rect x="70" y="${y}" width="${from}" height="9" rx="4.5" fill="${GY}"/><rect class="q9 growx9" style="--d:${d}ms" x="70" y="${y}" width="${to}" height="9" rx="4.5" fill="${c}"/>`;

/* a ring that fills to the score of the person pointed at */
const ring = (score: number) =>
  `<circle cx="134" cy="56" r="38" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle cx="134" cy="56" r="38" fill="none" stroke="${BL}" stroke-width="10" stroke-linecap="round" pathLength="1" transform="rotate(-90 134 56)" stroke-dasharray="${score / 100} 1" class="q9 fill9" style="--to:${score / 100};--d:100ms"/>` +
  g(134, 62, tx(score || "–", 0, 0, "nl"), an("fade9", 700));

export const words: Words = {
  s0: {
    title: "Sourced",
    pic: SC.s0,
    text: "People the searches or your CRM brought into this need. Nobody has decided on them yet. A press shows them all."
  },
  s1: {
    title: "Selected",
    pic: SC.s1,
    text: "People you said yes to. The percent is the share of the sourced who were selected. A press shows them and those further on."
  },
  s2: {
    title: "Contacted",
    pic: SC.s2,
    text: "People who were sent a first message. The percent is the share of the selected who were written to."
  },
  s3: {
    title: "Replied",
    pic: SC.s3,
    text: "People who wrote back, whatever they said. The percent is the share of the contacted who answered."
  },
  s4: {
    title: "Interviewed",
    pic: SC.s4,
    text: "People with an interview planned or done. The percent is the share of those who replied."
  },
  s5: {
    title: "Submitted",
    pic: SC.s5,
    text: "People whose profile went to the client. The percent is the share of those interviewed."
  },
  score: {
    title: "Score",
    pic: ring,
    text: "From 0 to 100: for each weighted criterion, its weight times what the profile shows, added up. Must-haves are not in it: they decide the order."
  },
  fails: {
    title: "Fails a must-have",
    pic:
      `<path d="M28 58H240" stroke="${OR}" stroke-width="2" stroke-dasharray="5 4"/>` +
      g(70, 34, man(BL, 1.2)) +
      g(198, 34, man(BL, 1.2)) +
      g(134, 86, man(GY, 1.2), an("fly9", 350, 0, -52)) +
      g(152, 76, cross, an("pop9", 950)),
    text: "The profile says this person does not have something the job cannot do without. They drop below everyone who has it, whatever their score."
  },
  check: {
    title: "To check",
    pic:
      g(92, 56, man(PL, 2.4)) +
      g(
        176,
        56,
        `<circle r="24" fill="#fff" stroke="${OR}" stroke-width="3" stroke-dasharray="5 5"/>${tx("?", 0, 8, "nl")}`,
        an("pop9", 450)
      ),
    text: "A must-have the profile does not speak of. Ask the person before counting on it. They come after those who show it."
  },
  likely: {
    title: "Likely",
    pic:
      row(56, dot(SK, "≈"), an("up9", 0)) +
      g(134, 92, tx("no job, date or diploma shows it", 0, 0, "sl"), an("fade9", 700)),
    text: "The profile points to a must-have, but no job, level or date shows it plainly. They come after those where it is shown."
  },
  "mk-y": {
    title: "Met",
    pic: row(56, `<g ${an("pop9", 450)}>${tick("#0f7a4a")}</g>`, an("up9", 0), 120),
    text: "A line of the profile shows it. It counts in full."
  },
  "mk-l": {
    title: "Probable",
    pic: row(56, `<g ${an("pop9", 450)}>${dot(SK, "≈")}</g>`, an("up9", 0), 72),
    text: "The profile suggests it without saying it. It counts for seven tenths."
  },
  "mk-u": {
    title: "Not stated",
    pic: row(56, `<g ${an("pop9", 450)}>${dot("#c3cada", "–")}</g>`, an("up9", 0), 26),
    text: "The profile says nothing on this point. It is not a no: it counts a little, and it is worth a question."
  },
  "mk-n": {
    title: "Not met",
    pic: row(56, `<g ${an("pop9", 450)}>${cross}</g>`, an("up9", 0)),
    text: "The profile says the opposite. It counts for nothing."
  },
  closes: {
    title: "Closes",
    pic: SC.left,
    text: "The day the client wants an answer by. It turns orange in the last two weeks. After that day the need stays open and shows as past."
  },
  next: {
    title: "Next run",
    pic:
      g(134, 56, `<g transform="scale(3)">${clock(BL)}</g>`) +
      [46, 222].map((x, i) => g(x, 56, man(PL, 1.2), an("fly9", 700 + i * 160, i ? -60 : 60, 0))).join(""),
    text: "When the searches of this need look again by themselves. New people join the list. “Run now” looks at once."
  },
  live: {
    title: "Live",
    pic:
      g(56, 56, box("N", BL, 40)) +
      g(72, 40, `<circle r="6" fill="#0f7a4a" stroke="#fff" stroke-width="2"/>`, an("pop9", 150)) +
      n(3, i => g(132 + i * 40, 56, man(BL, 1.2), an("fly9", 350 + i * 220, 90, 0))),
    text: "The need is open and its searches run on their schedule. People they find join by themselves."
  },
  run: {
    title: "Searching",
    pic: SC.s0,
    text: "A search of this need is running now. The people appear in the list as they come."
  },
  off: {
    title: "Stopped",
    pic: SC.state,
    text: "Nothing is searched and no message leaves while a need is paused, closed or filled. The people stay."
  },
  draft: {
    title: "Draft",
    pic: g(
      134,
      56,
      `<rect x="-52" y="-36" width="104" height="72" rx="10" fill="#fff" stroke="${BL}" stroke-dasharray="5 4"/>` +
        n(
          3,
          i =>
            `<rect x="-34" y="${-18 + i * 15}" width="${68 - i * 16}" height="5" rx="2.5" fill="#d5dceb" ${an("fade9", i * 260)}/>`
        )
    ),
    text: "Not searched yet: it has no search and no people. Set a search to start it."
  },
  calibrate: {
    title: "Calibrate",
    pic:
      g(
        62,
        46,
        `<rect x="-30" y="-34" width="60" height="68" rx="9" fill="#fff" stroke="#dbe2f2"/>${man(BL, 1.3)}`,
        an("up9", 0)
      ) +
      g(
        132,
        46,
        `<rect x="-30" y="-34" width="60" height="68" rx="9" fill="#fff" stroke="#dbe2f2"/>${man(PL, 1.3)}`,
        an("up9", 120)
      ) +
      g(82, 20, tick(), an("pop9", 550)) +
      `<g transform="translate(96 4)">${bar(40, 44, 92, BL, 800)
        .replace(/x="70"/g, 'x="74"')
        .replace(/width="150"/, 'width="92"')}${bar(58, 60, 26, IN, 800)
        .replace(/x="70"/g, 'x="74"')
        .replace(/width="150"/, 'width="92"')}</g>`,
    text: "Two real people side by side. Press the one who fits better: the weights move to agree with your choices. Nothing changes until you use them."
  },
  weight: {
    title: "Weight",
    pic:
      g(46, 34, box("", BL, 18)) +
      bar(30, 40, 108, BL) +
      g(46, 64, box("", SK, 18)) +
      bar(60, 60, 30, SK, 420) +
      g(46, 94, box("", IN, 18)) +
      bar(90, 50, 12, IN, 540),
    text: "How much of the score a criterion decides. The weights always add up to 100: when one grows, the others give way."
  },
  levels: {
    title: "Levels",
    pic: strip([
      ["10", "#c3d1ff"],
      ["7", "#d5defd"],
      ["3", "#e5ebfd"],
      ["1", "#f0f3fc"]
    ]),
    text: "What a profile must show for 10, 7 or 1 out of 10 on this criterion. The AI reads each person against these lines, and that figure counts by the weight."
  },
  must: {
    title: "Must have",
    pic:
      `<path d="M28 60H240" stroke="${OR}" stroke-width="2" stroke-dasharray="5 4"/>` +
      [64, 110].map((x, i) => g(x, 36, man(BL, 1.2), an("up9", i * 120))).join("") +
      g(172, 86, man(GY, 1.2), an("fly9", 500, 0, -48)) +
      g(216, 30, tick("#0f7a4a"), an("pop9", 300)),
    text: "What the job cannot do without. A yes or a no, never a figure: a person without it goes below everyone who has it."
  },
  meet: {
    title: "Meet every must",
    pic:
      n(10, i => g(26 + i * 24, 56, man(PL))) +
      [0, 1, 2, 4, 7].map((i, k) => g(26 + i * 24, 56, man(BL), an("fade9", 200 + k * 180))).join(""),
    text: "Of the people in this need, how many show every must-have or may still show it. The others are listed under them."
  }
};

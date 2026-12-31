/* The words of the page of a need. Each text says what the code counts. */
import { BL, GY, IN, OR, PL, SK, an, box, clock, cross, g, man, n, tick, tx } from "../../_kit/react/say/draw.ts";
import { SC } from "../home/pictures.ts";
import { APPWORDS } from "../words.ts";
import { C, bars, chip, columnPic, dot, line, person, said, time } from "./column.ts";
import type { Words } from "./index.ts";

const row = (y: number, mark: string, a = "", words = 96) =>
  g(
    134,
    y,
    `<rect x="-96" y="-13" width="192" height="26" rx="8" fill="#fff" stroke="#e2e7f2"/><g transform="translate(-78 0)">${man(PL, 0.8)}</g><rect x="-60" y="-2" width="${words}" height="4" rx="2" fill="#d5dceb"/><g transform="translate(78 0)">${mark}</g>`,
    a
  );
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

/* a fact of the brief: the list of facts with this one lifted, its own sign beside it */
const factPic = (mark: string) =>
  [26, 56, 86]
    .map(
      y =>
        `<rect x="44" y="${y - 12}" width="180" height="24" rx="7" fill="#fff" stroke="#e2e7f2"/><rect x="56" y="${y - 2}" width="40" height="4" rx="2" fill="#d5dceb"/>`
    )
    .join("") +
  g(
    134,
    56,
    `<rect x="-90" y="-15" width="180" height="30" rx="9" fill="#fff" stroke="${BL}" stroke-width="2"/><rect x="-78" y="-2" width="40" height="4" rx="2" fill="#aeb8d4"/><g transform="translate(34 0)">${mark}</g>`,
    an("fly9", 200, -24, 0)
  );

export const words: Words = {
  s0: {
    title: APPWORDS.stage(0),
    pic: SC.s0,
    text: "People the searches or your CRM brought into this need. Nobody has decided on them yet. A press shows them all."
  },
  s1: {
    title: APPWORDS.stage(1),
    pic: SC.s1,
    text: "People you said yes to. The percent is the share of the sourced who were selected. A press shows them and those further on."
  },
  s2: {
    title: APPWORDS.stage(2),
    pic: SC.s2,
    text: "People who were sent a first message. The percent is the share of the selected who were written to."
  },
  s3: {
    title: APPWORDS.stage(3),
    pic: SC.s3,
    text: "People who wrote back, whatever they said. The percent is the share of the contacted who answered."
  },
  s4: {
    title: APPWORDS.stage(4),
    pic: SC.s4,
    text: "People with an interview planned or done. The percent is the share of those who replied."
  },
  s5: {
    title: APPWORDS.stage(5),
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
  },
  marks: {
    title: "Criteria",
    pic:
      g(52, 56, man(IN, 2)) +
      ["#0f7a4a", SK, "#c3cada", OR]
        .map((c, i) =>
          g(
            114 + i * 36,
            56,
            `<rect x="-13" y="-13" width="26" height="26" rx="7" fill="${c}"/>${tx(["✓", "≈", "–", "✕"][i], 0, 4, "wl")}`,
            an("pop9", 150 + i * 220)
          )
        )
        .join(""),
    text: "One square for each criterion, in the order of the Assessment tab: met, probable, not stated or not met. Rest on one to read it."
  },
  found: {
    title: "Found",
    pic:
      g(70, 56, `<g transform="scale(2.4)">${clock(BL)}</g>`) +
      `<path class="q9 dash9" pathLength="1" style="--d:300ms" d="M104 56H170" stroke="#c9d3ee" stroke-width="2"/>` +
      g(196, 56, man(BL, 1.8), an("fly9", 600, -90, 0)),
    text: "The day and hour of the run that first brought this person in."
  },
  decision: {
    title: "Decision",
    pic:
      g(134, 44, man(BL, 2)) +
      g(
        72,
        76,
        `<rect x="-30" y="-14" width="60" height="28" rx="9" fill="#fff" stroke="#e2e7f2"/>${tx("No", 0, 4, "sl")}`,
        an("up9", 100)
      ) +
      g(
        196,
        76,
        `<rect x="-30" y="-14" width="60" height="28" rx="9" fill="${BL}"/>${tx("Yes", 0, 4, "wl")}`,
        an("pop9", 450)
      ) +
      g(222, 58, tick("#0f7a4a"), an("pop9", 850)),
    text: "Yes moves the person to Selected. No sets them aside, and you can bring them back."
  },
  looks: {
    title: "Looks for",
    pic:
      [62, 134, 206]
        .map((x, i) =>
          g(
            x,
            34,
            `<rect x="-32" y="-11" width="64" height="22" rx="11" fill="#e3eaff"/><rect x="-18" y="-2" width="36" height="4" rx="2" fill="${BL}"/>`,
            an("up9", i * 150)
          )
        )
        .join("") + [98, 134, 170].map((x, i) => g(x, 84, man(BL, 1.15), an("pop9", 600 + i * 160))).join(""),
    text: "The fields this search looks with. Press one to change it."
  },
  runs: {
    title: "Runs",
    pic:
      [58, 122, 186]
        .map((x, i) =>
          g(
            x,
            56,
            `<rect x="-27" y="-27" width="54" height="54" rx="9" fill="#fff" stroke="#e2e7f2"/>${tx(["+6", "+3", "+1"][i], 0, 6, "nl")}`,
            an("fly9", i * 230, -40, 0)
          )
        )
        .join("") + g(236, 56, `<g transform="scale(1.6)">${clock(GY)}</g>`, an("pop9", 800)),
    text: "Each time this search looked, with the new people it brought. Press one to see only those. The next run stands last."
  },
  review: {
    title: "To review",
    pic:
      [72, 134, 196]
        .map(
          (x, i) =>
            g(
              x,
              50,
              `<rect x="-24" y="-30" width="48" height="60" rx="8" fill="#fff" stroke="#e2e7f2"/>${man(BL, 1.2)}`,
              an("up9", i * 130)
            ) + g(x + 18, 24, `<circle r="7" fill="${BL}"/>`, an("pop9", 550 + i * 150))
        )
        .join("") + g(134, 100, tx("waiting for your yes or no", 0, 0, "sl"), an("fade9", 900)),
    text: "People this search found that nobody has said yes or no to yet."
  },
  fromclient: {
    title: "From the client",
    pic:
      g(56, 56, box("C", IN, 40)) +
      g(
        150,
        56,
        `<rect x="-52" y="-26" width="104" height="52" rx="12" fill="#fff" stroke="#e2e7f2"/><rect x="-38" y="-10" width="76" height="4" rx="2" fill="#d5dceb"/><rect x="-38" y="4" width="48" height="4" rx="2" fill="#d5dceb"/>`,
        an("fly9", 200, -70, 0)
      ) +
      g(204, 30, `<circle r="12" fill="${OR}"/>${tx("C", 0, 4, "wl")}`, an("pop9", 800)),
    text: "Tick it when the note repeats what the client said. It is then listed under Client, apart from the team's own notes."
  },
  "col-name": {
    title: "Name",
    pic: columnPic(() => person()),
    text: "Who the person is, with their town and years. A blue dot: new since the last run. Press to open their profile beside the list."
  },
  "col-rank": {
    title: "Rank",
    pic: columnPic(i => said(String(i + 1))),
    text: "The place by score among everyone of this need. Who fails a must-have comes after all who pass. A skipped person has none."
  },
  "col-status": {
    title: "Stage",
    pic: columnPic(i => chip([46, 40, 34][i], [C.BL, C.SK, "#c9d4f5"][i])),
    text: "How far the person is: from found to sent to the client. Press it in a line to change it or to skip them."
  },
  "col-title": {
    title: "Job",
    pic: columnPic(i => line([62, 48, 56][i])),
    text: "The job the profile shows as current. Under it, the company."
  },
  "col-company": {
    title: "Company",
    pic: columnPic(() => chip(52, "#fff") + line(30, C.IN)),
    text: "Where the person works now, from their profile. You can group the list by it."
  },
  "col-score": {
    title: "Score",
    pic: columnPic(
      i =>
        `<circle r="10" fill="none" stroke="#c9d4f5" stroke-width="4"/><circle r="10" fill="none" stroke="${C.BL}" stroke-width="4" pathLength="1" stroke-dasharray="${1 - i * 0.3} 1" transform="rotate(-90)"/>`
    ),
    text: "Out of 100, from the weighted criteria: each weight times what the profile shows. The list sorts by it."
  },
  "col-crit": {
    title: "Criterion",
    pic: columnPic(i => [dot("#0f7a4a", "✓"), dot(C.SK, "≈"), dot(C.OR, "✕")][i]),
    text: "One criterion of the assessment. A must-have says met or not; a weighted one gives a figure out of 10."
  },
  "col-fit": {
    title: "Search score",
    pic: columnPic(i =>
      bars(
        [
          [6, 10, 16],
          [6, 12, 9],
          [8, 6, 5]
        ][i]
      )
    ),
    text: "The mark the people search itself gave when it found the person. It is not your assessment score."
  },
  "col-exp": {
    title: "Experience",
    pic: columnPic(i => said(["14 years", "9 years", "4 years"][i])),
    text: "Years of work in total, added up from the profile."
  },
  "col-edu": {
    title: "Education",
    pic: columnPic(
      () =>
        `<path d="M0 -8L14 -2L0 4L-14 -2Z" fill="${C.IN}"/><path d="M-8 2V8H8V2" fill="none" stroke="${C.IN}" stroke-width="2"/>`
    ),
    text: "The last school and degree on the profile."
  },
  "col-lang": {
    title: "Languages",
    pic: columnPic(i => said(["NL FR", "EN", "FR EN"][i])),
    text: "The languages the profile names."
  },
  "col-skills": {
    title: "Skills",
    pic: columnPic(i =>
      [-22, 0, 22]
        .slice(0, 3 - i)
        .map(x => `<g transform="translate(${x} 0)">${chip(18, C.SK)}</g>`)
        .join("")
    ),
    text: "The skills the profile lists."
  },
  "col-seq": {
    title: "Sequence",
    pic: columnPic(
      i =>
        `<path d="M-24 0H24" stroke="${C.BL}" stroke-width="2"/>` +
        [-24, 0, 24]
          .slice(0, 3 - i)
          .map(x => `<circle cx="${x}" r="5" fill="${C.BL}"/>`)
          .join("")
    ),
    text: "The series of messages the person is in, if any."
  },
  "col-crm": {
    title: "In CRM",
    pic: columnPic(i => [dot(C.IN, "✓"), dot("#c3cada", "–"), dot(C.IN, "✓")][i]),
    text: "Whether your CRM already holds this person."
  },
  "col-owner": {
    title: "Owner",
    pic: columnPic(i => dot([C.IN, C.BL, C.SK][i], ["A", "M", "L"][i])),
    text: "The colleague who looks after this person, so two of you do not write to them."
  },
  "col-source": {
    title: "Source",
    pic: columnPic(i => said(["search", "CRM", "search"][i], C.BL)),
    text: "The search that first brought this person into the need."
  },
  "col-added": {
    title: "Added",
    pic: columnPic(i => said(["30 Dec", "23 Dec", "1 Dec"][i])),
    text: "The day the person joined this need."
  },
  "col-last": {
    title: "Last activity",
    pic: columnPic(i => time([C.BL, C.SK, C.GY][i])),
    text: "The latest thing that happened with the person: added, written to, replied."
  },
  "tab-people": {
    title: "People",
    pic: columnPic(() => person()),
    text: "Everyone of this need, one line each, with their step and score."
  },
  "tab-brief": {
    title: "Brief",
    pic: columnPic(i => line([70, 54, 62][i])),
    text: "The facts of the job and its description, as the client gave them."
  },
  "tab-searches": {
    title: "Searches",
    pic: SC.s0,
    text: "The saved searches that bring people in, what each looks for and what it found."
  },
  "tab-assessment": {
    title: "Assessment",
    pic: columnPic(i => dot("#0f7a4a", ["✓", "✓", "✓"][i])),
    text: "What a person is judged on: must-haves, then weighted criteria that make the score."
  },
  "tab-notes": {
    title: "Notes",
    pic: [28, 56, 84]
      .map((y, i) =>
        g(
          134,
          y,
          `<rect x="-80" y="-12" width="160" height="24" rx="7" fill="#fff" stroke="#e2e7f2"/><circle cx="-64" r="6" fill="${[BL, SK, IN][i]}"/><rect x="-50" y="-2" width="${110 - i * 22}" height="4" rx="2" fill="#d5dceb"/>`,
          an("fly9", i * 230, 0, -26)
        )
      )
      .join(""),
    text: "Notes, tasks and files of the team on this need."
  },
  pause: {
    title: "Pause",
    pic: SC.state,
    text: "Stops the searches and the messages of this need. Nothing is lost; Resume starts them again."
  },
  close: {
    title: "Close need",
    pic:
      g(114, 56, box("N", BL, 48)) +
      g(
        114,
        56,
        `<rect x="-24" y="-24" width="48" height="48" rx="11" fill="#f3f6ff" opacity=".72"/>`,
        an("fade9", 350)
      ) +
      g(
        176,
        56,
        `<rect x="-20" y="-8" width="40" height="30" rx="6" fill="${IN}"/><path d="M-11 -8V-17a11 11 0 0 1 22 0V-8" fill="none" stroke="${IN}" stroke-width="5"/>`,
        an("up9", 550)
      ),
    text: "Ends the need. You are asked why first, and it can be opened again."
  },
  runnow: {
    title: "Run now",
    pic: SC.s0,
    text: "Runs the first search of the need at once, without waiting for its schedule."
  },
  saved: {
    title: "Saved searches",
    pic: columnPic(i => time([C.BL, C.SK, C.GY][i])),
    text: "Each search keeps its own fields, schedule and people. Press one to see it."
  },
  newsearch: {
    title: "New search",
    pic:
      g(
        120,
        52,
        `<circle r="26" fill="#fff" stroke="${BL}" stroke-width="6"/><path d="M19 19L38 38" stroke="${BL}" stroke-width="8" stroke-linecap="round"/>`,
        an("fly9", 0, -50, 0)
      ) +
      g(
        180,
        40,
        `<circle r="15" fill="${IN}"/><path d="M-7 0H7M0 -7V7" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
        an("pop9", 500)
      ),
    text: "Another way to look for this need: by fields, a sentence, similar people or a Boolean."
  },
  edit: {
    title: "Edit",
    pic:
      g(
        116,
        56,
        `<rect x="-86" y="-18" width="172" height="36" rx="9" fill="#fff" stroke="${BL}"/><rect x="-72" y="-3" width="84" height="6" rx="3" fill="#d5dceb"/>`
      ) +
      g(148, 44, `<path d="M0 0L6 -2L26 -22L20 -28L0 -8L-2 2Z" fill="${IN}"/>`, an("fly9", 200, -60, 24)) +
      g(
        214,
        92,
        `<rect x="-26" y="-12" width="52" height="24" rx="12" fill="${BL}"/>${tx("Save", 0, 4, "wl")}`,
        an("pop9", 750)
      ),
    text: "Opens the criteria for changes. Nothing counts until you press Save."
  },
  addcrit: {
    title: "Add criteria",
    pic: columnPic(i => [dot("#0f7a4a", "✓"), dot(C.SK, "+"), dot(C.GY)][i]),
    text: "Adds what people are judged on. A new weighted criterion takes its share from the others."
  },
  criterion: {
    title: "Criterion",
    pic: columnPic(i => [dot("#0f7a4a", "✓"), dot(C.SK, "≈"), dot(C.OR, "✕")][i]),
    text: "Press it to read what a profile must show. The people at the right are read against it."
  },
  total: {
    title: "Total",
    pic: columnPic(i => line([74, 46, 20][i], [C.BL, C.SK, C.IN][i])),
    text: "The weights add up to 100. When one grows, the others give way."
  },
  "fact-client": {
    title: "Client",
    pic: factPic(`${box("C", IN, 22)}`),
    text: "The company that asked for the person. “Open” goes to its page."
  },
  "fact-place": {
    title: "Place",
    pic: factPic(
      `<path d="M0 10C-7 2-9-1-9-5a9 9 0 0 1 18 0c0 4-2 7-9 15Z" fill="${BL}"/><circle cy="-5" r="3.5" fill="#fff"/>`
    ),
    text: "Where the job is. A new search starts with this place."
  },
  "fact-team": {
    title: "Team",
    pic: factPic(`${man(IN, 1)}<g transform="translate(18 0)">${man(SK, 1)}</g>`),
    text: "The team at the client the person will join."
  },
  "fact-onsite": {
    title: "On site",
    pic: factPic(
      [-24, -12, 0, 12, 24]
        .map((x, i) => `<rect x="${x - 4}" y="-7" width="9" height="14" rx="2" fill="${i < 3 ? BL : GY}"/>`)
        .join("")
    ),
    text: "How many days a week are spent at the workplace."
  },
  "fact-contact": {
    title: "Asked by",
    pic: factPic(
      `${man(BL, 1.1)}<g transform="translate(20 -4)"><rect x="-9" y="-9" width="20" height="14" rx="6" fill="${SK}"/></g>`
    ),
    text: "The person at the client who asked for this hire, the one to report to."
  },
  "fact-start": {
    title: "Start",
    pic: factPic(`${tx("▶", -16, 4, "sl")}<rect x="-6" y="-3" width="34" height="6" rx="3" fill="${BL}"/>`),
    text: "The day the person is expected to begin."
  },
  "fact-contract": {
    title: "Contract",
    pic: factPic(
      `<rect x="-13" y="-13" width="26" height="28" rx="4" fill="#fff" stroke="${BL}" stroke-width="2"/><path d="M-7 -5H7M-7 1H7M-7 7H1" stroke="${BL}" stroke-width="2"/>`
    ),
    text: "The kind of contract: permanent, fixed term or freelance."
  },
  "fact-closes": {
    title: "Closes",
    pic: factPic(
      `<rect x="-12" y="-11" width="24" height="23" rx="4" fill="#fff" stroke="${OR}" stroke-width="2"/><path d="M-12 -4H12" stroke="${OR}" stroke-width="3"/>`
    ),
    text: "The day the client wants an answer by. The days left are counted to it."
  },
  "fact-salary": {
    title: "Salary",
    pic: factPic(`<circle r="12" fill="${IN}"/>${tx("€", 0, 4, "wl")}`),
    text: "What the client pays: a salary, or a day rate for a freelance."
  },
  "fact-hire": {
    title: "To hire",
    pic: factPic(
      `${man(BL, 1)}<g transform="translate(18 0)">${man(BL, 1)}</g><g transform="translate(36 0)">${man(PL, 1)}</g>`
    ),
    text: "How many people the client wants to take on."
  },
  "fact-owner": {
    title: "Recruiters",
    pic: factPic(
      `<circle r="10" fill="${IN}"/>${tx("A", 0, 4, "wl")}<g transform="translate(18 0)"><circle r="10" fill="${BL}"/>${tx("M", 0, 4, "wl")}</g>`
    ),
    text: "Who on your side works this need."
  },
  "fact-end": {
    title: "End",
    pic: factPic(
      `<rect x="-28" y="-3" width="34" height="6" rx="3" fill="${BL}"/><rect x="12" y="-9" width="4" height="18" rx="2" fill="${IN}"/>`
    ),
    text: "The day the contract or the mission ends, when it has an end."
  },
  "fact-due": {
    title: "Answer due",
    pic: factPic(`<g transform="scale(1.3)">${clock(OR)}</g>`),
    text: "The day your answer to the request has to reach the client."
  },
  "fact-expertise": {
    title: "Expertise",
    pic: factPic(
      `<path d="M0 -12L18 -4L0 4L-18 -4Z" fill="${IN}"/><path d="M-10 0V9H10V0" fill="none" stroke="${IN}" stroke-width="2"/>`
    ),
    text: "The field of knowledge the client asks for."
  },
  "fact-reference": {
    title: "Reference",
    pic: factPic(`${tx("# 4821", 0, 4, "sl")}`),
    text: "The number of the request in your CRM. It cannot be changed here."
  }
};

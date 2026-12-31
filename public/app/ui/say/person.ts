/* The words of a person, in the panel and on the full page. */
import {
  BL,
  GY,
  IN,
  OR,
  PL,
  SK,
  an,
  box,
  card,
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
import type { Words } from "./index.ts";

const sheet = (x: number, y: number, w: number, h: number, s = "#dbe2f2") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="${s}"/>`;
const bar = (x: number, y: number, w: number, c = "#d5dceb", h = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
const lines = (x: number, y: number, ws: number[], d = 200) =>
  ws.map((w, i) => g(x, y + i * 13, bar(0, 0, w), an("fade9", d + i * 180))).join("");
const word = (title: string, text: string, pic: string) => ({ title, text, pic });
/* a page of a person with its tab lit, and what that tab holds under it */
const tab = (k: number, inside: string) =>
  sheet(46, 8, 176, 96) +
  n(6, i => bar(58 + i * 26, 18, 20, i === k ? BL : "#e6ebf6", 6)) +
  g(134, 66, inside, an("up9", 150));
const row = (c: string, w: number) =>
  `${sheet(-70, -10, 140, 20)}<circle cx="-58" r="5" fill="${c}"/>${bar(-46, -2, w)}`;
const field = (icon: string) =>
  sheet(44, 34, 180, 44) + g(72, 56, icon, an("pop9", 200)) + lines(100, 49, [96, 64], 450);
const phone = `<path d="M-6-8c-2 1-2 4 0 8s5 7 9 8c2 0 4-1 4-3l-5-3-2 2c-3-1-5-4-6-6l2-2-1-5z" fill="${BL}"/>`;
const person = (c = BL) => `<g transform="scale(1.4)">${man(c)}</g>`;
const answer = (label: string, key: string, c: string, ink = "#fff") =>
  `<rect x="-34" y="-16" width="68" height="32" rx="10" fill="${c}"/><text x="-8" y="5" text-anchor="middle" style="fill:${ink};font:700 13px sans-serif">${label}</text><rect x="14" y="-8" width="14" height="16" rx="4" fill="#fff" opacity=".9"/><text x="21" y="4" text-anchor="middle" style="fill:#262b3a;font:700 9px sans-serif">${key}</text>`;

export const words: Words = {
  "tab-overview": word(
    "Overview",
    "The score, the last contact, how to reach them and what the profile says about them.",
    tab(
      0,
      `<g transform="translate(-44 0)">${box("", BL, 34)}</g><g transform="translate(20 -12)">${lines(0, 0, [72, 54, 64])}</g>`
    )
  ),
  "tab-match": word(
    "Match",
    "Each criterion of the need read against their profile. The figure is how many are met.",
    tab(
      1,
      `${g(0, -12, `${row(BL, 60)}<g transform="translate(56 0)"><g ${an("pop9", 700)}>${tick()}</g></g>`)}${g(0, 14, `${row(PL, 44)}<g transform="translate(56 0)"><g ${an("pop9", 1100)}>${cross}</g></g>`)}`
    )
  ),
  "tab-career": word(
    "Career",
    "Their jobs, schools, certificates, skills and languages. The figure counts the jobs.",
    tab(
      2,
      `<path d="M-52-20V22" stroke="${PL}" stroke-width="3"/>${n(3, i => `<g ${an("fade9", 500 + i * 300)}><g transform="translate(-52 ${-18 + i * 20})"><circle r="5" fill="${[BL, SK, PL][i]}"/></g><g transform="translate(-38 ${-20 + i * 20})">${bar(0, 0, [84, 66, 74][i])}</g></g>`)}`
    )
  ),
  "tab-activity": word(
    "Activity",
    "Messages, calls, visits and notes about them, newest first. The figure counts the entries.",
    tab(3, `${g(-34, -10, say9(PL, 50))}${g(28, 14, say9(BL, 58), an("fly9", 500, 40, 0))}`)
  ),
  "tab-notes": word(
    "Notes",
    "What the team wrote about this person, on any need.",
    tab(4, `${sheet(-52, -24, 104, 48, "#e8d9a0")}${lines(-40, -12, [78, 60, 70])}`)
  ),
  "tab-files": word(
    "Files",
    "The CV and the other files kept for this person.",
    tab(
      5,
      `<g transform="translate(-22 0)">${sheet(-16, -22, 32, 44)}${lines(-10, -10, [20, 16, 20])}</g><g transform="translate(22 0)">${sheet(-16, -22, 32, 44, BL)}${lines(-10, -10, [20, 20, 14], 500)}</g>`
    )
  ),
  "sec-needs": word(
    "Needs",
    "Every need this person has stood in, the newest first. Press a line to look at that need.",
    n(3, i =>
      g(
        134,
        24 + i * 32,
        `${sheet(-96, -13, 192, 26, i ? "#dbe2f2" : BL)}<g transform="translate(-78 0)">${box(["N", "F", "H"][i], [BL, IN, SK][i], 18)}</g>${bar(-62, -2, 72)}<g transform="translate(78 0)"><circle r="9" fill="none" stroke="${[BL, SK, GY][i]}" stroke-width="3"/></g>`,
        an("up9", i * 160)
      )
    )
  ),
  "sec-about": word(
    "About",
    "The summary written on their profile, as it stands there.",
    sheet(56, 12, 156, 90) +
      g(86, 36, person(), an("pop9", 100)) +
      lines(112, 28, [84, 66], 300) +
      lines(72, 62, [124, 110, 92], 700)
  ),
  "sec-experience": word(
    "Experience",
    "Their positions, the newest first, with the company and the dates.",
    `<path d="M62 20V94" stroke="${PL}" stroke-width="3"/>${n(3, i => g(62, 26 + i * 32, `<circle r="7" fill="${[BL, SK, PL][i]}"/>`, an("pop9", i * 250)) + g(82, 22 + i * 32, `${bar(0, 0, [120, 96, 80][i], "#aab6d6", 5)}${bar(0, 9, 70)}`, an("fly9", i * 250, 30, 0)))}`
  ),
  "sec-education": word(
    "Education",
    "Their schools and diplomas, as the profile lists them.",
    g(
      134,
      46,
      `<path d="M-44 0 0-22 44 0 0 22z" fill="${IN}"/><path d="M-22 12v16c10 9 34 9 44 0V12L0 24z" fill="${BL}"/><path d="M44 0v22" stroke="${IN}" stroke-width="3"/>`,
      an("up9", 100)
    ) + g(178, 74, `<circle r="5" fill="${OR}"/>`, an("pop9", 700))
  ),
  "sec-certificates": word(
    "Certificates",
    "The certificates their profile lists.",
    g(
      134,
      46,
      `<circle r="30" fill="#fff" stroke="${BL}" stroke-width="5"/><path d="M-14 26 -20 56 0 46 20 56 14 26z" fill="${SK}"/>`,
      an("pop9", 100)
    ) + g(134, 46, tick(), an("pop9", 700))
  ),
  "sec-skills": word(
    "Skills",
    "The skills their profile or their CRM record lists. Those the need asks for are marked.",
    n(9, i =>
      g(
        62 + (i % 3) * 72,
        26 + Math.floor(i / 3) * 30,
        `<rect x="-30" y="-11" width="60" height="22" rx="11" fill="${[1, 5, 6].includes(i) ? BL : "#eaf0ff"}"/>${bar(-16, -2, 32, [1, 5, 6].includes(i) ? "#fff" : "#aab6d6")}`,
        an("pop9", i * 110)
      )
    )
  ),
  "sec-last": word(
    "Last message",
    "The newest message with them, in either direction.",
    g(86, 40, say9(PL, 76), an("fade9", 0)) + g(176, 74, say9(BL, 96), an("fly9", 500, 60, 0))
  ),
  "sec-ask": word(
    "To check with the person",
    "Points the profile does not settle. Keep one as a note to ask it.",
    n(3, i =>
      g(
        134,
        24 + i * 32,
        `${sheet(-92, -13, 184, 26)}<g transform="translate(-74 0)"><circle r="9" fill="${OR}"/>${tx("?", 0, 4, "wl")}</g>${bar(-56, -2, [110, 86, 98][i])}`,
        an("up9", i * 220)
      )
    )
  ),
  "sec-must": word(
    "Must have",
    "What the job cannot do without. A yes or a no: a person without it goes below everyone who has it.",
    `<path d="M28 60H240" stroke="${OR}" stroke-width="2" stroke-dasharray="5 4"/>${g(90, 36, person(), an("up9", 0))}${g(176, 86, person(GY), an("fly9", 500, 0, -48))}${g(118, 24, tick("#0f7a4a"), an("pop9", 300))}`
  ),
  "sec-nice": word(
    "Nice to have",
    "Wishes of the job. Each has a weight; what the profile shows adds to the score.",
    n(
      3,
      i =>
        g(56, 28 + i * 28, `${bar(0, -4, 150, "#e6ebf6", 9)}`) +
        g(56, 28 + i * 28, bar(0, -4, [110, 68, 36][i], [BL, SK, IN][i], 9), an("growx9", 250 + i * 220))
    )
  ),
  "f-owner": word(
    "Owner",
    "Who looks after this person: the owner your CRM names, or the one the need gives them.",
    field(person())
  ),
  "f-email": word(
    "Email",
    "The address the messages go to. Press it to change it; it is saved on the person.",
    field(`<g transform="scale(1.4)">${env}</g>`)
  ),
  "f-phone": word(
    "Phone",
    "Their number. Press it to change it; Call copies it and opens your phone app.",
    field(`<g transform="scale(1.6)">${phone}</g>`)
  ),
  "f-place": word(
    "Place",
    "The city they are in, from their profile or typed by you.",
    field(
      `<path d="M0 14C-10 3-13-1-13-6a13 13 0 0 1 26 0c0 5-3 9-13 20z" fill="${BL}"/><circle cy="-6" r="4.5" fill="#fff"/>`
    )
  ),
  "f-languages": word(
    "Languages",
    "The languages they speak. The ones the need asks for are marked.",
    field(`<g transform="translate(-6 -6)">${say9(BL, 30)}</g><g transform="translate(9 9)">${say9(SK, 30)}</g>`)
  ),
  "f-available": word(
    "Available",
    "From which month they can start. A CRM date is said as free on or free since.",
    field(
      `<rect x="-15" y="-13" width="30" height="28" rx="6" fill="#fff" stroke="${BL}" stroke-width="2.4"/><path d="M-15-4H15M-7-18v10M7-18v10" stroke="${BL}" stroke-width="2.4" stroke-linecap="round"/><circle cx="4" cy="6" r="4" fill="${OR}"/>`
    )
  ),
  "f-profile": word("Profile", "The address of their public profile. It opens in a new tab.", field(box("in", IN, 32))),
  "f-source": word(
    "Source",
    "Where this person came from: a search, the CRM, a file, a CV or typed by hand.",
    field(
      `<circle r="10" fill="none" stroke="${BL}" stroke-width="3"/><path d="M7 7 15 15" stroke="${BL}" stroke-width="3" stroke-linecap="round"/>`
    )
  ),
  "tile-score": word(
    "Score",
    "Their score in the need shown, from 0 to 100, and how many criteria are met. Press for the match.",
    g(
      134,
      56,
      `<circle r="36" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle r="36" fill="none" stroke="${BL}" stroke-width="10" stroke-linecap="round" pathLength="1" transform="rotate(-90)" stroke-dasharray=".72 1" class="q9 fill9" style="--to:.72;--d:100ms"/>${tx("72", 0, 7, "nl")}`
    )
  ),
  "tile-contact": word(
    "Last contact",
    "The day of the last message with them, and what it was. Press for the activity.",
    g(92, 56, `<g transform="scale(3)">${clock(BL)}</g>`) + g(178, 56, say9(PL, 70), an("fly9", 600, 50, 0))
  ),
  "d-n": word(
    "No",
    "Skips this person in this need only, with a reason. They stay in your people.",
    g(
      92,
      56,
      answer("No", "N", "#fff", "#262b3a").replace('fill="#fff"/>', `fill="#fff" stroke="${GY}"/>`),
      an("up9", 0)
    ) +
      g(184, 56, card(GY), an("fly9", 500, -50, 0)) +
      g(206, 30, cross, an("pop9", 1100))
  ),
  "d-m": word(
    "Maybe",
    "Keeps them as they are and marks them to review again. Press it once more to take the mark off.",
    g(92, 56, answer("Maybe", "M", OR), an("up9", 0)) +
      g(184, 56, card(PL), an("fade9", 300)) +
      g(206, 30, `<circle r="11" fill="${OR}"/>${tx("?", 0, 5, "wl")}`, an("pop9", 800))
  ),
  "d-y": word(
    "Yes",
    "Selects them: they move one step on in this need and the next person opens.",
    g(70, 56, answer("Yes", "Y", IN), an("up9", 0)) +
      g(150, 56, card(BL), an("fly9", 500, -40, 0)) +
      g(172, 30, tick(), an("pop9", 900)) +
      g(226, 56, card(PL), an("fly9", 1100, 40, 0))
  ),
  step: word(
    "Step",
    "Where this person stands in this need. Press to move them; a step changes with a reason.",
    n(6, i => g(38 + i * 38, 56, `<circle r="13" fill="${i < 3 ? BL : "#e6ebf6"}"/>`, an("pop9", i * 170))) +
      `<path d="M51 56H215" stroke="${PL}" stroke-width="3" stroke-dasharray="4 8"/>`
  ),
  score: word(
    "Score",
    "From 0 to 100: for each weighted criterion, its weight times what the profile shows, added up.",
    g(
      134,
      56,
      `<circle r="36" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle r="36" fill="none" stroke="${BL}" stroke-width="10" stroke-linecap="round" pathLength="1" transform="rotate(-90)" stroke-dasharray=".82 1" class="q9 fill9" style="--to:.82;--d:100ms"/>${tx("82", 0, 7, "nl")}`
    )
  ),
  rank: word(
    "Rank",
    "Their place by score among the people of this need.",
    n(5, i =>
      g(
        62 + i * 36,
        70 - (4 - i) * 8,
        `<rect x="-13" y="0" width="26" height="${20 + (4 - i) * 8}" rx="6" fill="${i === 1 ? BL : "#dfe6f8"}"/><g transform="translate(0 -12)">${man(i === 1 ? BL : PL)}</g>`,
        an("up9", i * 140)
      )
    )
  ),
  points: word(
    "Points",
    "What this criterion adds to the score, out of its weight.",
    g(68, 56, box("", BL, 30)) +
      `<rect x="100" y="50" width="120" height="12" rx="6" fill="#e6ebf6"/>` +
      g(100, 50, `<rect width="78" height="12" rx="6" fill="${BL}"/>`, an("growx9", 300)) +
      g(236, 56, tx("+9", 0, 5, "nl"), an("pop9", 1000))
  ),
  sequence: word(
    "Sequence",
    "Adds this person to a set of messages that go out in order, with waits between them.",
    g(56, 56, person(), an("fade9", 0)) +
      n(3, i => g(112 + i * 56, 56, `<g transform="scale(1.3)">${env}</g>`, an("fly9", 300 + i * 320, -40, 0))) +
      `<path d="M76 56H214" stroke="${PL}" stroke-width="2" stroke-dasharray="3 5"/>`
  ),
  open: word(
    "Open to work",
    "Their profile says they are open to a new job.",
    g(120, 56, `<circle r="30" fill="#e5f4ef"/><g transform="scale(2)">${man("#0f7a4a")}</g>`, an("pop9", 100)) +
      g(154, 34, tick("#0f7a4a"), an("pop9", 700))
  ),
  marked: word(
    "Asked by the need",
    "A word the need asks for.",
    sheet(44, 30, 180, 52) +
      lines(60, 46, [148], 0) +
      g(
        134,
        62,
        `<rect x="-28" y="-8" width="56" height="16" rx="5" fill="#dfe8ff"/>${bar(-20, -2, 40, BL)}`,
        an("pop9", 500)
      )
  )
};

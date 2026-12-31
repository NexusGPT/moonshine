/* The words of the People page: its figure, its marks, each column and each view. Each text says what the code counts. */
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
/* three people of the table, and what the column says of each one, appearing line after line */
const col = (cell: (i: number) => string) =>
  [0, 1, 2]
    .map(i =>
      g(
        134,
        24 + i * 32,
        `${sheet(-108, -14, 216, 28)}<g transform="translate(-90 0)">${man(PL, 0.8)}</g>${bar(-74, -2, 52)}<g transform="translate(20 0)"><g ${an("pop9", 250 + i * 260)}>${cell(i)}</g></g>`,
        an("up9", i * 90)
      )
    )
    .join("");
const chip = (label: string, fill: string, w = 58, ink = "sl") =>
  `<rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="9" fill="${fill}"/>${tx(label, 0, 4, ink)}`;
const dot = (c: string, x = 0) => `<circle cx="${x}" r="6" fill="${c}"/>`;
const ringSmall = (v: number) =>
  `<circle r="11" fill="none" stroke="#e3e9f7" stroke-width="4"/><circle r="11" fill="none" stroke="${BL}" stroke-width="4" pathLength="1" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="${v} 1"/>`;
const flag = (c: string) =>
  `<path d="M-6 10V-10M-6-9H8l-4 5 4 5H-6" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const pin = (c: string) =>
  `<path d="M0 10C-7 2-9-1-9-4a9 9 0 0 1 18 0c0 3-2 6-9 14z" fill="${c}"/><circle cy="-4" r="3" fill="#fff"/>`;
const who = (c: string, s = 1) =>
  `<circle r="${11 * s}" fill="${c}" opacity=".2"/><g transform="scale(${0.9 * s})">${man(c)}</g>`;
const mail = `<g transform="scale(.8)">${env}</g>`;
const phone = `<path d="M-6-8c-2 1-2 4 0 8s5 7 9 8c2 0 4-1 4-3l-5-3-2 2c-3-1-5-4-6-6l2-2-1-5z" fill="${SK}"/>`;
const net = box("in", IN, 17);
const stepBar = (k: number) => n(6, i => bar(-36 + i * 13, -3, 11, i <= k ? BL : "#e6ebf6", 7));
const all = (match: number[]) =>
  n(12, i =>
    g(
      62 + (i % 6) * 29,
      40 + Math.floor(i / 6) * 34,
      man(match.includes(i) ? BL : PL, 1.1),
      an(match.includes(i) ? "pop9" : "fade9", 120 + i * 70)
    )
  );
const view = (match: number[], head: string) => all(match) + g(134, 98, head, an("up9", 1100));
const column = (title: string, text: string, pic: string) => ({ title, text, pic });

export const words: Words = {
  total: {
    title: "People",
    pic: n(21, i =>
      g(38 + (i % 7) * 32, 24 + Math.floor(i / 7) * 32, man(i % 5 === 0 ? BL : PL), an("fade9", 80 + i * 55))
    ),
    text: "Everyone the searches, your CRM, your files and you have added. Removed people are not counted."
  },
  duplicates: {
    title: "Duplicates",
    pic:
      g(84, 56, card(BL), an("fly9", 100, -20, 0)) +
      g(184, 56, card(BL), an("fly9", 100, 20, 0)) +
      g(134, 56, `<circle r="14" fill="${OR}"/>${tx("=", 0, 5, "wl")}`, an("pop9", 800)),
    text: "Two lines that look like the same person. Open it to compare them and merge the two."
  },
  "col-name": column(
    "Name",
    "The person, with the city and the years of work under the name. Press it to open them.",
    col(() => `<g transform="translate(-4 0)">${man(BL, 1.1)}</g>${bar(12, -5, 52, "#aab6d6", 5)}${bar(12, 4, 30)}`)
  ),
  "col-title": column(
    "Job",
    "The job title of the latest position on their profile, with the company under it.",
    col(i => chip(["Designer", "Engineer", "Buyer"][i], "#eaf0ff", 66))
  ),
  "col-needs": column(
    "Need",
    "The open need this person stands in, the newest first. +1 means one more. Empty: press to add them.",
    col(i => `${box(["N", "F", "H"][i], [BL, IN, SK][i], 18)}${bar(16, -2, 40)}`)
  ),
  "col-status": column(
    "Step",
    "The furthest step this person has reached in an open need. A skipped person says Skipped.",
    col(i => stepBar([0, 2, 4][i]))
  ),
  "col-best": column(
    "Fit",
    "The best score of this person over their open needs, from 0 to 100. Empty: not scored or criteria not confirmed.",
    col(i => ringSmall([0.82, 0.55, 0.3][i]))
  ),
  "col-decision": column(
    "Decision",
    "Maybe marks people to review again. The mark is yours; no step changes.",
    col(i => (i === 1 ? chip("Maybe", "#ffe9cf", 52) : dot("#e6ebf6")))
  ),
  "col-reach": column(
    "Reach",
    "The ways the app holds to write to or call them: e-mail, phone, profile. A grey sign is missing.",
    col(
      i =>
        `<g transform="translate(-26 0)">${mail}</g>${i < 2 ? phone : `<g opacity=".25">${phone}</g>`}<g transform="translate(26 0)">${i > 0 ? net : `<g opacity=".25">${net}</g>`}</g>`
    )
  ),
  "col-last": column(
    "Last activity",
    "The last message sent or received with this person, and when.",
    col(
      i =>
        `<g transform="translate(-18 0)">${say9(i === 1 ? BL : PL, 36)}</g><g transform="translate(34 0)"><g transform="scale(.8)">${clock(GY)}</g></g>`
    )
  ),
  "col-owner": column(
    "Owner",
    "Who looks after this person: the owner your CRM names, or the one the need gives them.",
    col(i => who([BL, IN, SK][i]))
  ),
  "col-count": column(
    "Number of needs",
    "How many open needs this person stands in.",
    col(i => tx([2, 1, 0][i], 0, 5, "nl"))
  ),
  "col-client": column(
    "Client",
    "The clients of the open needs this person stands in.",
    col(i => `${box(["M", "K", "R"][i], [IN, BL, SK][i], 18)}${bar(16, -2, 34)}`)
  ),
  "col-cteam": column(
    "Client team",
    "The team, at the client, of the open needs this person stands in.",
    col(
      i =>
        `<g transform="translate(-14 0)">${man(BL, 0.8)}</g>${man(SK, 0.8)}<g transform="translate(14 0)">${man([PL, IN, PL][i], 0.8)}</g>`
    )
  ),
  "col-company": column(
    "Company",
    "The company of the latest position on their profile.",
    col(
      i =>
        `<path d="M-9 9V-6l8-4v19M-1-2h10v11" fill="none" stroke="${[BL, IN, SK][i]}" stroke-width="2.4" stroke-linejoin="round"/>`
    )
  ),
  "col-loc": column(
    "Location",
    "The city on their profile.",
    col(i => pin([BL, SK, IN][i]))
  ),
  "col-exp": column(
    "Experience",
    "Years of work: from the CRM a band, from a profile a number of years.",
    col(i => bar(-32, -5, [62, 40, 20][i], BL, 10))
  ),
  "col-lang": column(
    "Languages",
    "The languages their profile or the CRM lists.",
    col(
      i =>
        `<g transform="translate(-18 0)">${chip("EN", "#eaf0ff", 32)}</g>${i < 2 ? `<g transform="translate(18 0)">${chip("FR", "#e5f4ef", 32)}</g>` : ""}`
    )
  ),
  "col-skills": column(
    "Skills",
    "The skills their profile or the CRM lists. Searching marks the letters found.",
    col(
      i =>
        `<g transform="translate(-22 0)">${chip("Java", "#eaf0ff", 40)}</g><g transform="translate(22 0)">${chip(["SQL", "UX", "Go"][i], "#e5f4ef", 34)}</g>`
    )
  ),
  "col-source": column(
    "Source",
    "Where the person came from: a search, the CRM, a file, a CV or typed by hand.",
    col(
      i =>
        `${[`<circle r="7" fill="none" stroke="${BL}" stroke-width="2.4"/><path d="M5 5 10 10" stroke="${BL}" stroke-width="2.4" stroke-linecap="round"/>`, box("", SK, 15), `<path d="M-6-9h8l4 4v14h-12z" fill="none" stroke="${IN}" stroke-width="2.2" stroke-linejoin="round"/>`][i]}`
    )
  ),
  "col-src": column(
    "Source",
    "Where the person came from: a search, the CRM, a file, a CV or typed by hand.",
    col(
      i =>
        `<g transform="translate(-6 0)">${[box("", BL, 16), box("", SK, 16), box("", IN, 16)][i]}</g>${bar(10, -2, 34)}`
    )
  ),
  "col-seq": column(
    "Sequence",
    "Whether this person is in a sequence of messages, and its name.",
    col(i =>
      i === 2
        ? dot("#e6ebf6")
        : `${dot(BL, -26)}<path d="M-20 0h12M-2 0h12" stroke="${PL}" stroke-width="2"/>${dot(BL, -5)}${dot(SK, 16)}`
    )
  ),
  "col-crm": column(
    "CRM record",
    "Whether your CRM holds this person, with its record number and the year they entered.",
    col(i =>
      i === 2
        ? `<g transform="scale(.9)">${cross}</g>`
        : `${box("", BL, 15)}<g transform="translate(14 0)"><g transform="scale(.8)">${tick()}</g></g>`
    )
  ),
  "col-state": column(
    "CRM state",
    "The state your CRM gives them, such as On the bench. Do not contact and gone from the CRM are said too.",
    col(i => chip(["Free", "Mission", "Bench"][i], ["#e5f4ef", "#eaf0ff", "#ffe9cf"][i], 56))
  ),
  "col-avail": column(
    "Availability",
    "When your CRM says this person is free.",
    col(
      i => `<g transform="translate(-14 0)"><g transform="scale(.9)">${clock([BL, OR, SK][i])}</g></g>${bar(4, -2, 30)}`
    )
  ),
  "col-kind": column(
    "Type",
    "Whether your CRM calls them a consultant or a candidate.",
    col(i => chip(i === 1 ? "Consultant" : "Candidate", i === 1 ? "#e5f4ef" : "#eaf0ff", 78))
  ),
  "col-bnum": column(
    "CRM record",
    "The number of this record in your CRM.",
    col(i => tx(["#4821", "#4822", "#4830"][i], 0, 5, "nl"))
  ),
  "col-since": column(
    "In the CRM since",
    "The date this person entered your CRM.",
    col(i => `${box("", PL, 15)}<g transform="translate(30 0)">${tx(["2022", "2024", "2025"][i], 0, 4, "sl")}</g>`)
  ),
  "col-upd": column(
    "Updated in the CRM",
    "The date your CRM last changed this record.",
    col(
      i =>
        `<g transform="scale(.9)">${clock([BL, SK, PL][i])}</g><g transform="translate(20 0)">${dot(i ? "#e6ebf6" : BL)}</g>`
    )
  ),
  "col-country": column(
    "Country",
    "The country your CRM holds for them.",
    col(i => flag([BL, IN, SK][i]))
  ),
  "view-all": column(
    "All",
    "Everyone, whatever their step.",
    view([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], chip("Everyone", "#eaf0ff", 70))
  ),
  "view-inneed": column(
    "In a need",
    "People who stand in at least one open need.",
    view([1, 2, 4, 7, 8, 11], box("N", BL, 22))
  ),
  "view-answer": column("To answer", "People whose furthest step is that they replied.", view([3, 8], say9(BL, 44))),
  "view-todo": column(
    "Not contacted",
    "People in the sourced or selected step: no first message yet.",
    view([0, 1, 6, 9], env)
  ),
  "view-notcontacted": column(
    "Not contacted",
    "People your CRM holds that have had no message from here.",
    view([0, 1, 6, 9, 10], env)
  ),
  "view-best": column(
    "Best fits",
    "People whose best score over open needs is 70 or more.",
    view([2, 5, 11], ringSmall(0.75))
  ),
  "view-free": column(
    "In no need",
    "People who stand in no open need.",
    view([0, 3, 5, 6, 9, 10], chip("No need", "#eef1f7", 62))
  ),
  "view-two": column(
    "In two needs or more",
    "People who stand in two open needs or more.",
    view(
      [4, 8],
      `<g transform="translate(-14 0)">${box("N", BL, 20)}</g><g transform="translate(14 0)">${box("F", IN, 20)}</g>`
    )
  ),
  "view-nocrm": column(
    "Not in the CRM",
    "People held here that have no record in your CRM.",
    view([1, 7], `<g>${cross}</g>`)
  ),
  "view-consultants": column(
    "Consultants",
    "The people your CRM lists as consultants.",
    view([0, 2, 5, 8], chip("Consultant", "#e5f4ef", 84))
  ),
  "view-bench": column(
    "Bench",
    "Consultants your CRM holds on the bench: free for a new mission.",
    view([2, 7], chip("Bench", "#ffe9cf", 56))
  ),
  "view-free60": column("Free soon", "Consultants your CRM counts as free within 60 days.", view([4, 6, 9], clock(OR))),
  "view-crm": column(
    "A list of your CRM",
    "A view your CRM keeps. It holds the people the CRM puts in it.",
    view([1, 3, 5, 10], box("", IN, 20))
  ),
  "mark-stop": {
    title: "Do not contact",
    pic:
      g(92, 56, card(PL)) +
      g(
        176,
        56,
        `<circle r="22" fill="#fff" stroke="${OR}" stroke-width="4"/><path d="M-15 15 15-15" stroke="${OR}" stroke-width="4"/>`,
        an("pop9", 400)
      ),
    text: "No message and no sequence goes to this person. If they asked, their own words are kept with the mark."
  },
  "mark-noemail": {
    title: "No e-mail",
    pic:
      g(92, 56, `<g transform="scale(2.2)">${env}</g>`, an("fade9", 0)) +
      g(122, 72, cross, an("pop9", 500)) +
      g(196, 56, net, an("fade9", 800)),
    text: "They opted out of e-mail. The profile network is still possible."
  },
  "mark-nocalls": {
    title: "No calls",
    pic: g(120, 56, `<g transform="scale(3)">${phone}</g>`) + g(158, 76, cross, an("pop9", 500)),
    text: "They asked not to be called. Written messages are still possible."
  },
  "mark-gone": {
    title: "No longer in the CRM",
    pic:
      g(80, 56, box("", SK, 38)) +
      g(188, 56, card(GY), an("fly9", 200, -80, 0)) +
      g(134, 56, `<path d="M-14 0h28" stroke="${OR}" stroke-width="2.4" stroke-dasharray="4 4"/>`, an("fade9", 700)),
    text: "Your CRM no longer lists this person. They stay here while the agency works with them or wrote about them."
  }
};

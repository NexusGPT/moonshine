/* The words of the list of needs: its views, columns, cards and the requests of the CRM. Each text says what the code counts. */
import { APPWORDS } from "../words.ts";
import type { Words } from "./index.ts";
import {
  an,
  BL,
  bars,
  card,
  cards,
  cross,
  env,
  faces,
  g,
  GY,
  IN,
  man,
  month,
  n,
  OR,
  PL,
  pill,
  row,
  SK,
  say9,
  tick
} from "./parts.ts";

const stage = (i: number) => APPWORDS.stage(i);
const low = (i: number) => stage(i).toLowerCase();
const list = (marks: string[], delay = 0) =>
  marks.map((m, i) => row(30 + i * 26, m, an("up9", delay + i * 130))).join("");
const dot = (c: string) => `<circle r="5" fill="${c}"/>`;
const tile = (x: number, y: number, a = "") =>
  g(
    x,
    y,
    `<rect x="-36" y="-22" width="72" height="44" rx="8" fill="#fff" stroke="#dbe2f2"/><rect x="-26" y="-12" width="34" height="5" rx="2.5" fill="${PL}"/><rect x="-26" y="2" width="52" height="4" rx="2" fill="#e6ebf6"/>`,
    a
  );
const stepBars = (at: number) => bars([66, 50, 38, 30, 20, 12], at, 74);
const search = g(
  196,
  30,
  `<circle r="14" fill="#fff" stroke="${BL}" stroke-width="3"/><path d="M10 10l11 11" stroke="${BL}" stroke-width="4" stroke-linecap="round"/>`,
  an("pop9", 200)
);

export const words: Words = {
  "col-name": {
    title: "Need",
    pic: list([tick(), "", ""]),
    text: "The role a client asks you to fill, with its client team under it. A press opens its page."
  },
  "col-co": {
    title: "Client",
    pic:
      g(70, 56, card(SK), an("up9")) +
      n(3, i =>
        g(
          172,
          30 + i * 26,
          `<rect x="-46" y="-10" width="92" height="20" rx="6" fill="${i ? "#f1f3f8" : "#e8eeff"}"/>`,
          an("fly9", 200 + i * 130, -50, 0)
        )
      ),
    text: "The company the need is for. It is chosen when the need is made."
  },
  "col-tm": {
    title: "Team",
    pic: faces(4, 4, 46) + pill(134, 88, "Grid team", BL, an("up9", 600)),
    text: "The team of the client that asked. You can change it in the cell."
  },
  "col-fun": {
    title: "Steps",
    pic: stepBars(0),
    text: `Six bars, one per step from the first to ${low(5)}. Each counts the people who reached that step. A taller bar is more people.`
  },
  "col-rev": {
    title: "To review",
    pic: list([dot(OR), dot(OR), tick()]),
    text: "People of this need who still wait for your yes or no."
  },
  "col-rep": {
    title: stage(3),
    pic:
      g(80, 46, man(BL, 1.6), an("up9")) +
      g(168, 56, say9(BL, 80), an("pop9", 450)) +
      g(206, 82, say9(GY, 56), an("pop9", 850)),
    text: `How many people of this need reached ${low(3)}. The replies come from the Inbox.`
  },
  "col-sub": {
    title: stage(5),
    pic:
      g(70, 56, card(BL), an("up9")) +
      g(136, 56, env, an("fly9", 350, -52, 0)) +
      g(206, 56, `<rect x="-24" y="-28" width="48" height="56" rx="8" fill="#e8eeff"/>${tick()}`, an("fade9", 800)),
    text: "A person counts here when the client has their profile."
  },
  "col-sel": {
    title: stage(1),
    pic: cards([true, false, true]),
    text: "The people you said yes to, with those who went on to later steps."
  },
  "col-con": {
    title: stage(2),
    pic:
      g(64, 56, man(BL, 1.7), an("up9")) +
      g(130, 56, env, an("fly9", 300, -40, 0)) +
      g(206, 56, man(PL, 1.7), an("up9", 500)),
    text: "The people who got a first message, with those who went on to later steps."
  },
  "col-wks": {
    title: "Last 8 weeks",
    pic: bars([18, 30, 22, 46, 34, 58, 40, 74], 7, 56, 20),
    text: "New people found for this need in each of the last 8 weeks. The last bar is the week ending today."
  },
  "col-own": {
    title: "Owners",
    pic: faces(3, 2, 56),
    text: "The recruiters this need belongs to. Change them in the cell."
  },
  "col-end": {
    title: "Closes",
    pic:
      month(17, 12) +
      g(214, 24, `<path d="M-6 14V-14L12-7-6 0" fill="${OR}" stroke="${OR}" stroke-width="2"/>`, an("pop9", 900)),
    text: "The day the client needs the role filled. Under it, the days that are left, in orange from 10 days on."
  },
  "col-days": {
    title: "Days left",
    pic: month(18, 9),
    text: "Days from today to the closing day. Below zero means the day has passed. A closed need or one with no day shows nothing."
  },
  "col-st": {
    title: "State",
    pic:
      pill(70, 40, "Open", BL, an("pop9")) +
      pill(146, 62, "Paused", GY, an("pop9", 300)) +
      pill(208, 86, "Closed", IN, an("pop9", 600)),
    text: "Open, paused, filled or the reason it was closed. Change it from the menu of the line."
  },
  "col-on": {
    title: "Open or closed",
    pic: tile(80, 56, an("up9")) + tile(188, 56, an("up9", 250)) + g(188, 56, cross, an("pop9", 700)),
    text: "Whether the need is still worked on. A paused need counts as open."
  },
  "col-mine": {
    title: "Mine",
    pic: g(134, 40, man(BL, 2), an("up9")) + faces(3, 1, 90, 300),
    text: "Mine when the need is yours to work on."
  },
  "col-team": {
    title: "My team",
    pic: faces(5, 3, 56),
    text: "My team when one of its owners is in your team, or when it has no owner."
  },
  "col-srch": {
    title: "Searches",
    pic: list(["", "", ""]) + search,
    text: "The number of searches that look for people for this need."
  },
  "col-ran": {
    title: "Last search",
    pic: g(
      134,
      56,
      `<circle r="32" fill="#fff" stroke="#dbe2f2" stroke-width="3"/><path d="M0 0V-20" stroke="${BL}" stroke-width="4" stroke-linecap="round" class="q9 turn9"/><path d="M0 0H14" stroke="${IN}" stroke-width="4" stroke-linecap="round"/>`,
      an("fade9")
    ),
    text: "When a search of this need last ran."
  },
  "col-crm": {
    title: "CRM request",
    pic:
      tile(72, 56, an("up9")) +
      g(
        132,
        56,
        `<path d="M-16 0H14M7-7l8 7-8 7" stroke="${BL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
        an("fade9", 350)
      ) +
      g(200, 56, card(BL), an("up9", 600)),
    text: "The reference and start day of the CRM request this need came from. Empty when you made it by hand."
  },
  "view-all": {
    title: "Open",
    pic: list([tick(), tick(), cross]),
    text: "Every need that is not closed, the paused ones too."
  },
  "view-mine": {
    title: "Mine",
    pic: faces(3, 1, 36) + list([tick()], 500).replace(/translate\(134 30\)/, "translate(134 86)"),
    text: "The open needs that are yours."
  },
  "view-team": {
    title: "My team",
    pic: faces(4, 3, 38, 0) + tile(134, 86, an("up9", 600)),
    text: "The open needs of your team, and those with no owner."
  },
  "view-soon": {
    title: "Close this month",
    pic: month(20, 14, OR),
    text: "Open needs whose closing day is today or in the next 31 days. A late need stands under Late."
  },
  "view-late": {
    title: "Late",
    pic:
      month(5) +
      g(206, 34, `<circle r="12" fill="${OR}"/><text y="4" text-anchor="middle" class="wl">!</text>`, an("pop9", 700)),
    text: "Open needs whose closing day has passed."
  },
  "view-ans": {
    title: stage(3),
    pic: list([say9(BL, 30), say9(BL, 30), ""]),
    text: `Open needs where at least one person reached ${low(3)}.`
  },
  "view-pau": {
    title: "Paused",
    pic: g(
      134,
      56,
      `<circle r="34" fill="#f1f3f8"/><rect x="-12" y="-15" width="8" height="30" rx="3" fill="${IN}"/><rect x="4" y="-15" width="8" height="30" rx="3" fill="${IN}"/>`,
      an("pop9")
    ),
    text: "Needs whose searches are stopped until you start them again."
  },
  "view-done": {
    title: "Closed",
    pic: cards([false, false, false]) + g(134, 56, cross, an("pop9", 700)),
    text: "Needs that are filled or closed. Each keeps its people and its history."
  },
  "fig-rev": {
    title: "To review",
    pic: cards([false, false, false]),
    text: "People of this need who wait for your yes or no. Open the need to decide."
  },
  "fig-rep": {
    title: stage(3),
    pic: g(100, 50, say9(BL, 90), an("pop9")) + g(178, 80, say9(GY, 62), an("pop9", 450)),
    text: `People of this need who reached ${low(3)}.`
  },
  "fig-sub": {
    title: stage(5),
    pic:
      g(76, 56, card(BL), an("up9")) +
      g(188, 56, `<rect x="-26" y="-30" width="52" height="60" rx="8" fill="#e8eeff"/>`, an("fade9", 350)) +
      g(188, 56, tick(), an("pop9", 800)),
    text: "People whose profile the client has."
  },
  weeks: {
    title: "Added by week",
    pic: bars([22, 14, 34, 26, 52, 38, 60, 72], 7, 56, 20),
    text: "One bar per week for the last 8 weeks: the people added to this need. The blue bar is the week ending today."
  },
  added: {
    title: "This week",
    pic:
      list(["", "", ""], 0) +
      g(214, 30, `<circle r="11" fill="${BL}"/><text y="4" text-anchor="middle" class="wl">+</text>`, an("pop9", 600)),
    text: "People added to this need in the last seven days."
  },
  days: {
    title: "Time left",
    pic: month(19, 12),
    text: "Days until the closing day of the need. Orange from 10 days on. A need past its day says how late it is."
  },
  state: {
    title: "State",
    pic:
      g(
        100,
        56,
        `<rect x="-8" y="-14" width="6" height="28" rx="2.5" fill="${IN}"/><rect x="4" y="-14" width="6" height="28" rx="2.5" fill="${IN}"/>`,
        an("pop9")
      ) + tile(190, 56, an("up9", 350)),
    text: "A paused need has no searches running. A closed need says why it was closed."
  },
  crm: {
    title: "Requests in the CRM",
    pic: list(["", "", ""]) + search,
    text: "Open requests in your CRM that are not a need here yet. The first few show, and you can read more."
  },
  create: {
    title: "Create the need",
    pic:
      tile(68, 56, an("up9")) +
      g(
        132,
        56,
        `<circle r="15" fill="${BL}"/><path d="M-7 0H7M0-7V7" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
        an("pop9", 350)
      ) +
      g(200, 56, card(BL), an("up9", 700)),
    text: "Makes a need from this request. The title, client, team and dates come with it, and you set the searches."
  },
  "tool-requests": {
    title: "Requests",
    pic: tile(80, 56, an("up9")) + g(184, 56, env, an("fly9", 350, -60, 0)),
    text: "The open requests of the CRM that are no need yet, with their number."
  }
};

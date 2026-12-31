/* The words of the list of clients and of a client's page. Each text says what the code counts. */
import { APPWORDS } from "../words.ts";
import type { Words } from "./index.ts";
import {
  an,
  BL,
  bars,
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

const list = (marks: string[], delay = 0) =>
  marks.map((m, i) => row(30 + i * 26, m, an("up9", delay + i * 130))).join("");
const level = (lit: number, x = 134, y = 56) =>
  [0, 1, 2]
    .map(i =>
      g(
        x - 30 + i * 30,
        y + 26,
        `<rect x="-9" y="${-20 - i * 18}" width="18" height="${20 + i * 18}" rx="5" fill="${i < lit ? BL : GY}"/>`,
        an("grow9", i * 160)
      )
    )
    .join("");
const firm = (x: number, y: number, c = SK, a = "") =>
  g(
    x,
    y,
    `<rect x="-24" y="-30" width="48" height="60" rx="7" fill="${c}"/>${n(6, i => `<rect x="${-15 + (i % 2) * 18}" y="${-20 + Math.floor(i / 2) * 15}" width="12" height="8" rx="2" fill="#fff"/>`)}`,
    a
  );
const sheet = (x: number, y: number, a = "") =>
  g(
    x,
    y,
    `<rect x="-26" y="-32" width="52" height="64" rx="7" fill="#fff" stroke="#dbe2f2"/><rect x="-16" y="-20" width="32" height="5" rx="2.5" fill="${PL}"/><rect x="-16" y="-7" width="26" height="4" rx="2" fill="#e6ebf6"/><rect x="-16" y="4" width="30" height="4" rx="2" fill="#e6ebf6"/>`,
    a
  );
const phone = g(
  200,
  56,
  `<path d="M-14-16c-2 16 12 34 30 30l3-9-10-6-6 6c-7-3-11-7-14-14l6-6-6-10z" fill="${BL}"/>`,
  an("pop9", 600)
);
const count = (x: number, y: number, v: string | number, a = "") =>
  g(x, y, `<circle r="16" fill="${BL}"/><text y="5" text-anchor="middle" class="wl">${v}</text>`, a);

export const words: Words = {
  "col-name": {
    title: "Client",
    pic: firm(80, 56, SK, an("up9")) + list([""], 300).replace(/translate\(134 30\)/, "translate(176 56)"),
    text: "The company that asks you for people, with its sector and town. A press opens it beside the list."
  },
  "col-rel": {
    title: "Relation",
    pic: level(3),
    text: "From the requests of the last 365 days and how many were filled, against your other active clients: Top, Strong, Average or Low."
  },
  "col-openreq": {
    title: "Open needs",
    pic: list([tick(), tick(), ""]),
    text: "The open needs of the client. Those the CRM has and you have not made here are counted apart."
  },
  "col-needs": {
    title: "Needs",
    pic: sheet(72, 56, an("up9")) + sheet(134, 56, an("up9", 150)) + sheet(196, 56, an("up9", 300)),
    text: "The names of the client's open needs. A client with only CRM requests says CRM only."
  },
  "col-with": {
    title: "With the client",
    pic: cards([false, false]) + firm(214, 56, IN, an("up9", 300)),
    text: `People of the client's open needs who reached ${APPWORDS.stage(4).toLowerCase()} or went further.`
  },
  "col-placed": {
    title: "Placed",
    pic:
      g(90, 56, man(BL, 2), an("up9")) +
      g(
        134,
        56,
        `<path d="M-16 0H14M7-7l8 7-8 7" stroke="${BL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
        an("fade9", 300)
      ) +
      firm(188, 56, SK, an("up9", 500)) +
      g(204, 28, tick(), an("pop9", 900)),
    text: "People placed with this client who are there now, as the CRM says."
  },
  "col-contacts": {
    title: "Contacts",
    pic: faces(4, 4, 46) + pill(134, 90, "Client", BL, an("up9", 700)),
    text: "The people at the client that the CRM knows."
  },
  "col-last": {
    title: "Last contact",
    pic: g(80, 56, env, an("fly9", 0, -40, 0)) + phone + g(134, 56, `<circle r="4" fill="${GY}"/>`, an("fade9", 300)),
    text: "How long ago the CRM last noted a contact with the client."
  },
  "col-owner": {
    title: "Owner",
    pic: g(100, 50, man(BL, 2.2), an("up9")) + firm(180, 56, PL, an("up9", 300)),
    text: "The person who looks after the client: the one written on its page, else the one the CRM names."
  },
  "col-size": {
    title: "Size",
    pic: faces(2, 2, 36) + faces(5, 5, 84, 300),
    text: "How big the company is, as written on its page."
  },
  "col-since": {
    title: "Client since",
    pic: month(3) + count(214, 82, "1st", an("pop9", 600)),
    text: "Since when the company is your client, as written on its page."
  },
  "col-crm": {
    title: "CRM number",
    pic: sheet(100, 56, an("up9")) + pill(186, 56, "C-204", IN, an("pop9", 400)),
    text: "The number the CRM gives this client. Use it to find the same client there."
  },
  "col-sector": {
    title: "Sector",
    pic: firm(72, 56, SK, an("up9")) + firm(134, 56, PL, an("up9", 180)) + firm(196, 56, GY, an("up9", 360)),
    text: "The line of business of the client, from the CRM."
  },
  "col-town": {
    title: "Town",
    pic:
      g(
        134,
        56,
        `<path d="M0 30c-14-18-22-27-22-40a22 22 0 1 1 44 0c0 13-8 22-22 40z" fill="${BL}"/><circle cy="-10" r="8" fill="#fff"/>`,
        an("fly9", 0, 0, -30)
      ) + g(134, 96, `<ellipse rx="24" ry="5" fill="${PL}"/>`, an("fade9", 500)),
    text: "Where the client is, from the CRM."
  },
  "col-proposals": {
    title: "Proposals",
    pic: cards([false, false, false]),
    text: "The profiles you sent to this client, as the CRM counts them."
  },
  "col-req12": {
    title: "Requests in 12 months",
    pic: bars([30, 46, 22, 56, 40, 64], 5, 74),
    text: "The requests the client made in the last 12 months."
  },
  "col-fil12": {
    title: "Filled in 12 months",
    pic: bars([30, 46, 22, 56, 40, 64], 5, 74) + g(214, 24, tick(), an("pop9", 700)),
    text: "Of the requests of the last 12 months, how many were filled."
  },
  "col-acc": {
    title: "Accepted",
    pic:
      `<circle cx="134" cy="56" r="36" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle cx="134" cy="56" r="36" fill="none" stroke="${BL}" stroke-width="10" pathLength="1" transform="rotate(-90 134 56)" stroke-dasharray=".6 1" class="q9 fill9" style="--to:.6;--d:100ms"/>` +
      g(134, 56, tick(), an("pop9", 700)),
    text: "The share of the profiles sent that the client accepted."
  },
  "col-lastdays": {
    title: "Days since last contact",
    pic: month(17, 8, OR),
    text: "Days from the last contact the CRM noted until today."
  },
  "col-mine": {
    title: "Mine",
    pic: g(134, 40, man(BL, 2), an("up9")) + faces(3, 1, 90, 300),
    text: "Mine when you are the person who looks after the client."
  },
  "view-all": {
    title: "Clients",
    pic: firm(70, 56, SK, an("up9")) + firm(134, 56, PL, an("up9", 150)) + firm(198, 56, GY, an("up9", 300)),
    text: "Every client the copy of your CRM holds, or every client your needs name."
  },
  "view-mine": {
    title: "Mine",
    pic: firm(100, 56, BL, an("up9")) + g(188, 56, man(BL, 2), an("up9", 300)),
    text: "The clients you look after."
  },
  "view-open": {
    title: "With an open need",
    pic: firm(84, 56, BL, an("up9")) + sheet(166, 56, an("up9", 250)) + g(188, 26, tick(), an("pop9", 700)),
    text: "Clients with at least one open need."
  },
  "view-none": {
    title: "No open need",
    pic: firm(100, 56, GY, an("up9")) + g(176, 56, cross, an("pop9", 500)),
    text: "Clients with no open need."
  },
  "view-cold": {
    title: "No contact for 60 days",
    pic: month(18, 2, OR),
    text: "Clients the CRM noted no contact with for more than 60 days, the longest first."
  },
  "view-placed": {
    title: "With people placed",
    pic:
      faces(3, 3, 44) + firm(134, 88, SK, an("up9", 500)).replace("translate(134 88)", "translate(134 90) scale(.6)"),
    text: "Clients where at least one person you placed works now."
  },
  "fig-open": {
    title: "Open needs",
    pic: sheet(100, 56, an("up9")) + sheet(168, 56, an("up9", 250)),
    text: "The client's open needs, the ones the CRM has and you have not made here included."
  },
  "fig-with": {
    title: "With the client",
    pic: cards([false]) + firm(202, 56, IN, an("up9", 300)) + g(80, 40, say9(BL, 56), an("pop9", 700)),
    text: `People of the open needs who reached ${APPWORDS.stage(4).toLowerCase()} or went further.`
  },
  "fig-placed": {
    title: "Placed",
    pic: faces(3, 3, 48) + g(214, 30, tick(), an("pop9", 600)),
    text: "People you placed with this client who work there now."
  },
  "card-last": {
    title: "Last contact",
    pic: g(100, 56, env, an("fly9", 0, -40, 0)) + g(176, 56, say9(GY, 56), an("pop9", 450)),
    text: "When the CRM last noted a contact. With no CRM, how many people stand in the client's needs."
  },
  "tab-overview": {
    title: "Overview",
    pic: sheet(72, 56, an("up9")) + sheet(134, 56, an("up9", 150)) + bars([20, 34, 28, 50], 3, 172, 18, 92),
    text: "What matters now about the client: open needs, next steps, teams and people."
  },
  "tab-needs": {
    title: "Needs",
    pic: list([tick(), tick()]) + list([""], 400).replace("translate(134 30)", "translate(134 86)"),
    text: "Every need of the client, the open ones first, then what was asked before."
  },
  "tab-teams": {
    title: "Teams",
    pic:
      g(134, 26, `<rect x="-30" y="-11" width="60" height="22" rx="8" fill="${BL}"/>`, an("pop9")) +
      `<path d="M134 38V56M76 56H192M76 56V68M134 56V68M192 56V68" stroke="${GY}" stroke-width="2" fill="none"/>` +
      [76, 134, 192]
        .map((x, i) =>
          g(
            x,
            82,
            `<rect x="-24" y="-12" width="48" height="24" rx="8" fill="#e8eeff"/>${man(BL, 0.8)}`,
            an("up9", 200 + i * 150)
          )
        )
        .join(""),
    text: "The client's map: its teams and who sits in each one."
  },
  "tab-contacts": {
    title: "Contacts",
    pic: faces(5, 5, 44) + phone.replace("translate(200 56)", "translate(134 88)"),
    text: "The people at the client, with a way to write or call each one."
  },
  "tab-activity": {
    title: "Activity",
    pic:
      `<path d="M62 18V98" stroke="${GY}" stroke-width="2"/>` +
      n(3, i =>
        g(
          62,
          28 + i * 30,
          `<circle r="6" fill="${i ? PL : BL}"/><rect x="18" y="-9" width="110" height="18" rx="6" fill="#f1f3f8"/>`,
          an("fly9", i * 160, 40, 0)
        )
      ),
    text: "What happened with the client, what is planned first, then by month."
  },
  "tab-conversations": {
    title: "Conversations",
    pic: g(90, 40, say9(GY, 86), an("pop9")) + g(178, 74, say9(BL, 86), an("pop9", 450)),
    text: "Messages with the client's people and candidates, the ones waiting for you first."
  },
  "tab-candidates": {
    title: "Candidates",
    pic: cards([true, false, false]),
    text: "Everyone proposed to this client, and how far each one came."
  },
  "tab-notes": {
    title: "Notes",
    pic:
      sheet(108, 56, an("up9")) +
      g(166, 56, `<path d="M-18 18l4-14L12-22l10 10L-4 14z" fill="${BL}"/>`, an("fly9", 400, 24, -18)),
    text: "Notes on the client, yours and those of the CRM."
  },
  "tab-files": {
    title: "Files",
    pic:
      sheet(96, 56, an("up9")) +
      sheet(128, 52, an("up9", 150)) +
      g(190, 56, `<path d="M-26-14h18l6 7h26v28h-50z" fill="${SK}"/>`, an("pop9", 450)),
    text: "Documents kept for this client."
  },
  "fact-globe": {
    title: "Domain",
    pic: g(
      134,
      56,
      `<circle r="34" fill="#fff" stroke="${BL}" stroke-width="3"/><ellipse rx="14" ry="34" fill="none" stroke="${BL}" stroke-width="2"/><path d="M-34 0H34M-29-18H29M-29 18H29" stroke="${BL}" stroke-width="2"/>`,
      an("pop9")
    ),
    text: "The client's web address. Its logo is read from there. A press opens the site."
  },
  "fact-layers": {
    title: "Sector",
    pic: firm(100, 56, SK, an("up9")) + firm(168, 56, PL, an("up9", 200)),
    text: "The line of business, from the CRM."
  },
  "fact-users-round": {
    title: "Size",
    pic: faces(3, 3, 38) + faces(5, 5, 82, 300),
    text: "How many people work there: yours from this page, else the CRM's."
  },
  "fact-map-pin": {
    title: "Town",
    pic: g(
      134,
      56,
      `<path d="M0 30c-14-18-22-27-22-40a22 22 0 1 1 44 0c0 13-8 22-22 40z" fill="${BL}"/><circle cy="-10" r="8" fill="#fff"/>`,
      an("fly9", 0, 0, -30)
    ),
    text: "Town and country, from the CRM."
  },
  "fact-building-2": {
    title: "Parent",
    pic:
      firm(134, 34, IN, an("fade9")) +
      `<path d="M134 66V80M92 80H176M92 80V86M176 80V86" stroke="${GY}" stroke-width="2"/>` +
      pill(92, 96, "Unit", PL, an("up9", 300)) +
      pill(176, 96, "Unit", PL, an("up9", 450)),
    text: "The group this company belongs to, from the CRM."
  },
  "fact-user-check": {
    title: "Owner",
    pic: g(134, 48, man(BL, 2.4), an("up9")) + g(166, 76, tick(), an("pop9", 500)),
    text: "Who looks after the client: written here, else the CRM's."
  },
  "fact-calendar": {
    title: "Client since",
    pic: month(4) + g(214, 30, tick(), an("pop9", 700)),
    text: "The year the company became your client. You can set it here."
  },
  "fact-heart-handshake": {
    title: "Relation",
    pic: level(2),
    text: "From the requests of the last 365 days and how many were filled, against your other active clients."
  },
  "fact-clock": {
    title: "Last contact",
    pic: g(100, 56, env, an("fly9", 0, -40, 0)) + phone,
    text: "The date and kind of the last contact the CRM noted."
  },
  "fact-database": {
    title: "CRM number",
    pic: sheet(100, 56, an("up9")) + pill(186, 56, "C-204", IN, an("pop9", 400)),
    text: "The number of this client in the CRM."
  },
  "card-needs": {
    title: "Open needs",
    pic:
      list(["", ""]) +
      g(214, 30, `<circle r="11" fill="${BL}"/><text y="4" text-anchor="middle" class="wl">+</text>`, an("pop9", 500)),
    text: "The open needs, with how far each one is. New need starts one for this client."
  },
  "card-next": {
    title: "Next steps",
    pic: month(12, 8),
    text: "What is planned with this client, the next ones first."
  },
  "card-talks": {
    title: "Conversations",
    pic: g(134, 56, say9(BL, 90), an("pop9")) + g(196, 30, `<circle r="10" fill="${OR}"/>`, an("pop9", 500)),
    text: "The talks that wait for your answer."
  },
  "card-latest": {
    title: "Latest activity",
    pic: n(4, i =>
      g(
        134,
        24 + i * 22,
        `<circle cx="-70" r="5" fill="${BL}"/><rect x="-56" y="-5" width="${120 - i * 14}" height="10" rx="5" fill="#e8ecf5"/>`,
        an("fly9", i * 140, 40, 0)
      )
    ),
    text: "The last few things that happened. All shows the whole list."
  },
  "card-teams": {
    title: "Teams",
    pic: faces(3, 3, 40) + pill(98, 90, "Team A", BL, an("up9", 500)) + pill(174, 90, "Team B", PL, an("up9", 650)),
    text: "The teams of the client. A press shows the team on the map."
  },
  "card-now": {
    title: "With the client now",
    pic:
      g(90, 56, man(BL, 2), an("fly9", 0, -40, 0)) +
      firm(176, 56, SK, an("up9", 200)) +
      g(196, 28, tick(), an("pop9", 800)),
    text: "People placed there now, then those you submitted from here."
  },
  "card-contacts": {
    title: "Contacts",
    pic: faces(3, 3, 56) + g(196, 30, tick(), an("pop9", 600)),
    text: "The first contacts. The mark says who decides."
  },
  "card-crm": {
    title: "Requests in the CRM",
    pic: list(["", ""]) + g(214, 56, env, an("fly9", 500, 40, 0)),
    text: "Open requests of this client in the CRM that are not a need here yet."
  },
  "card-proposed": {
    title: "Everyone proposed",
    pic: cards([true, false, true]),
    text: "Every profile sent to this client, with the need, the outcome and the reason."
  },
  "card-here": {
    title: "Submitted here",
    pic: cards([false, false]) + g(214, 56, env, an("fly9", 400, -40, 0)),
    text: "People you submitted from here. The CRM does not have their outcome yet."
  },
  "card-why": {
    title: "Why",
    pic: n(
      3,
      i =>
        `<rect x="62" y="${24 + i * 26}" width="${140 - i * 40}" height="14" rx="7" fill="${i ? PL : BL}" class="q9 growx9" style="--d:${i * 180}ms"/>`
    ),
    text: "The reasons written for these answers, the most frequent first."
  },
  map: {
    title: "Company map",
    pic:
      g(134, 28, `<rect x="-38" y="-13" width="76" height="26" rx="9" fill="${IN}"/>`, an("pop9")) +
      `<path d="M134 41V60M84 60H184M84 60V72M184 60V72" stroke="${GY}" stroke-width="2" fill="none"/>` +
      g(84, 86, `<rect x="-30" y="-14" width="60" height="28" rx="9" fill="#e8eeff"/>`, an("up9", 300)) +
      g(184, 86, `<rect x="-30" y="-14" width="60" height="28" rx="9" fill="#e8eeff"/>`, an("up9", 450)),
    text: "The client with its teams and sub-teams. A press on a team shows it."
  },
  "team-people": {
    title: "People of the team",
    pic: faces(4, 4, 56) + g(214, 30, tick(), an("pop9", 600)),
    text: "The contacts in this team and the part each one plays."
  },
  "contact-team": {
    title: "Team",
    pic: g(90, 56, man(BL, 2), an("up9")) + pill(174, 56, "Team A", BL, an("fly9", 300, -40, 0)),
    text: "The team this contact belongs to, from their department."
  },
  decides: {
    title: "Decides",
    pic: faces(3, 1, 56) + g(100, 26, tick(), an("pop9", 500)),
    text: "The person who decides for the client. You set this mark."
  },
  "past-need": { title: "Asked before", pic: list([tick(), cross]), text: "Needs the client asked for in the past." },
  "past-team": { title: "Team", pic: faces(3, 3, 56), text: "The team that asked." },
  "past-when": { title: "When", pic: month(10), text: "The month the request ended." },
  "past-result": {
    title: "Result",
    pic: pill(88, 56, "Filled", BL, an("pop9")) + pill(178, 56, "Closed", GY, an("pop9", 350)),
    text: "How the request ended, as the CRM says."
  },
  "past-time": { title: "Time", pic: month(16, 2), text: "How long the request took." },
  "prop-person": {
    title: "Person",
    pic: list([""], 0) + g(214, 30, tick(), an("pop9", 500)),
    text: "The person proposed. A press opens their panel."
  },
  "prop-need": {
    title: "Need",
    pic: sheet(134, 56, an("up9")) + pill(134, 98, "Need", BL, an("up9", 300)),
    text: "The request they were proposed for."
  },
  "prop-outcome": {
    title: "Outcome",
    pic: pill(84, 44, "Accepted", BL, an("pop9")) + pill(180, 74, "Declined", GY, an("pop9", 350)),
    text: "How the proposal ended: sent, met, accepted or declined."
  },
  "prop-reason": {
    title: "Reason",
    pic: g(134, 56, say9(GY, 110), an("pop9")),
    text: "Why, as the CRM says it, then what you wrote here."
  },
  "prop-date": { title: "Proposed", pic: month(6), text: "The day the profile was sent." },
  "step-0": { title: "Proposed", pic: cards([true, true, true]), text: "Every profile proposed to the client." },
  "step-1": {
    title: "CF Sent",
    pic: sheet(96, 56, an("up9")) + g(176, 56, env, an("fly9", 300, -50, 0)),
    text: "Of those, the candidate file went to the client."
  },
  "step-2": {
    title: "QM",
    pic: faces(2, 2, 40) + month(8).replace('x="62" y="10"', 'x="62" y="68"').replace('height="94"', 'height="0"'),
    text: "Of those, a meeting took place."
  },
  "step-3": {
    title: "GO",
    pic: g(
      134,
      56,
      `<circle r="34" fill="${BL}"/><path d="M-13 1-3 11 15-9" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
      an("pop9")
    ),
    text: "Of those, the client accepted."
  },
  "num-accepted": {
    title: "Accepted",
    pic: `<circle cx="134" cy="56" r="36" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle cx="134" cy="56" r="36" fill="none" stroke="${BL}" stroke-width="10" pathLength="1" transform="rotate(-90 134 56)" stroke-dasharray=".55 1" class="q9 fill9" style="--to:.55;--d:100ms"/>`,
    text: "Proposals the client accepted, out of those sent to the client."
  },
  "num-declined": {
    title: "Declined by client",
    pic: cards([false, false]) + g(134, 56, cross, an("pop9", 600)),
    text: "Proposals the client said no to."
  },
  "num-left": {
    title: "Declined by candidate",
    pic:
      g(100, 56, man(BL, 2.2), an("up9")) +
      g(
        176,
        56,
        `<path d="M-18 0H18M6-10l12 10L6 10" stroke="${GY}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        an("fly9", 400, -30, 0)
      ),
    text: "People who said no before the client saw them."
  }
};

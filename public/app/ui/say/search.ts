/* The words of the search window. Each text says what the code does. */
import { BL, GY, IN, OR, PL, SK, an, box, cross, g, man, tx } from "../../_kit/react/say/draw.ts";
import type { Words } from "./index.ts";

/* a white slip with a line on it: a field, a row, a rule */
const slip = (x: number, y: number, w: number, a = "", inner = "") =>
  g(x, y, `<rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="7" fill="#fff" stroke="#e2e7f2"/>${inner}`, a);
const bar = (x: number, y: number, w: number, c = "#d5dceb") =>
  `<rect x="${x}" y="${y - 2}" width="${w}" height="4" rx="2" fill="${c}"/>`;
const people = (xs: number[], y: number, c: string, d = 0, step = 90, anim = "up9") =>
  xs.map((x, i) => g(x, y, man(c, 1.15), an(anim, d + i * step))).join("");
const no = (x: number, y: number, d: number) => g(x, y, cross, an("pop9", d));
const label = (x: number, y: number, s: string, d = 0, cls = "sl") => g(x, y, tx(s, 0, 0, cls), an("fade9", d));

export const words: Words = {
  manual: {
    title: "Criteria",
    pic: [28, 56, 84]
      .map((y, i) => slip(134, y, 150, an("up9", i * 170), `${bar(-62, 0, 34, BL)}${bar(-12, 0, 66 - i * 14)}`))
      .join(""),
    text: "Fill the fields one by one: titles, places, skills, companies. A person must answer every field you fill."
  },
  say: {
    title: "Describe",
    pic:
      slip(134, 30, 190, "", bar(-82, 0, 164)) +
      [78, 134, 190]
        .map((x, i) =>
          g(
            x,
            80,
            `<rect x="-23" y="-10" width="46" height="20" rx="10" fill="#e3eaff"/>${bar(-13, 0, 26, BL)}`,
            an("fly9", 400 + i * 170, 0, -42)
          )
        )
        .join(""),
    text: "Write who you want in one sentence, or drop a job text. The fields are read from your words and you check them."
  },
  similar: {
    title: "Similar people",
    pic:
      g(60, 56, man(IN, 2)) +
      `<path d="M84 56H122" stroke="${BL}" stroke-width="2" stroke-dasharray="4 4"/>` +
      people([144, 172, 200, 228], 56, BL, 300, 150),
    text: "Name one or more people who fit. The search looks for profiles close to theirs."
  },
  boolean: {
    title: "Boolean",
    pic: ["engineer", "AND", "SQL", "NOT", "intern"]
      .map((s, i) =>
        g(
          44 + i * 45,
          56,
          i % 2
            ? tx(s, 0, 4, "sl")
            : `<rect x="-24" y="-13" width="48" height="26" rx="7" fill="#fff" stroke="#e2e7f2"/>${tx(s, 0, 4, "sl")}`,
          an("up9", i * 160)
        )
      )
      .join(""),
    text: "Write the search as words joined by AND, OR and NOT, when you already know the expression."
  },
  sources: {
    title: "Sources",
    pic:
      g(56, 30, box("C", IN, 30)) +
      g(56, 82, box("in", BL, 30)) +
      `<path d="M76 30C130 30 130 56 176 56M76 82C130 82 130 56 176 56" fill="none" stroke="#c9d3ee" stroke-width="2"/>` +
      people([192, 214], 56, BL, 500, 150, "fade9"),
    text: "Where people are looked for: your CRM and the people search you connected. Press one to leave it out."
  },
  who: {
    title: "Who this finds",
    pic:
      people([44, 70, 96, 122, 148, 174, 200, 226], 40, PL) +
      people([96, 148, 200], 40, BL, 500, 130, "pop9") +
      label(134, 92, "counted as you fill the fields", 900),
    text: "How many people answer the fields as they stand. It is counted again after each change, before anything runs."
  },
  left: {
    title: "Always left out",
    pic:
      `<path d="M28 58H240" stroke="${OR}" stroke-width="2" stroke-dasharray="5 4"/>` +
      people([60, 96], 34, BL) +
      g(150, 86, man(GY, 1.15), an("fly9", 400, 0, -52)) +
      g(196, 86, man(GY, 1.15), an("fly9", 600, 0, -52)) +
      no(212, 74, 1000),
    text: "The firm's rules of contact. These people are never brought in by any search: change the rules under Team."
  },
  preset: {
    title: "Keep as preset",
    pic:
      [34, 56].map((y, i) => slip(88, y, 90, an("up9", i * 90), bar(-32, 0, 56))).join("") +
      g(196, 56, `<path d="M-14 -24H14V26L0 14L-14 26Z" fill="${BL}"/>`, an("fly9", 350, -90, 0)),
    text: "Keeps these fields under a name, to start another search from them later."
  },
  yrspos: {
    title: "Years in position",
    pic:
      `<path d="M40 64H228" stroke="#e2e7f2" stroke-width="8" stroke-linecap="round"/>` +
      `<path class="q9 dash9" pathLength="1" style="--d:200ms" d="M118 64H228" stroke="${BL}" stroke-width="8" stroke-linecap="round"/>` +
      g(118, 36, man(BL, 1.15), an("fly9", 500, -70, 0)) +
      label(118, 90, "in this job since then", 800),
    text: "How long the person has held the job they have now. A long time often means they are ready to move."
  },
  spot: {
    title: "Spotlights",
    pic:
      g(134, 56, man(BL, 2.2)) +
      g(168, 30, `<circle r="13" fill="${OR}"/><path d="M2 -8L-5 2H0L-2 8L5 -2H0Z" fill="#fff"/>`, an("pop9", 350)) +
      label(134, 98, "open to work", 700),
    text: "Signals that a person may answer: they say they are open to work, were active lately, or applied to you before."
  },
  net: {
    title: "Network relationships",
    pic:
      `<path d="M50 56H218" stroke="#c9d3ee" stroke-width="2"/>` +
      g(50, 56, box("You", IN, 30)) +
      [110, 164, 218]
        .map(
          (x, i) =>
            g(x, 56, man([BL, SK, PL][i], 1.3), an("pop9", 200 + i * 260)) +
            label(x, 92, ["1st", "2nd", "3rd"][i], 300 + i * 260)
        )
        .join(""),
    text: "How close the person is to you in the people search: a direct contact, a contact of a contact, or neither."
  },
  ract: {
    title: "Recruiting activity",
    pic:
      g(70, 56, man(BL, 2)) +
      ["message", "note", "file"]
        .map((s, i) => slip(174, 28 + i * 28, 84, an("fly9", 200 + i * 220, 60, 0), `${label(0, 4, s)}`))
        .join(""),
    text: "What your team already holds on a person there: messages, notes, tags, a CV. Keep only those with it, or without."
  },
  seen: {
    title: "Viewed before",
    pic:
      people([70, 118, 166, 214], 50, BL) +
      [118, 214]
        .map((x, i) =>
          g(
            x,
            50,
            `<circle r="20" fill="#f3f6ff" opacity=".85"/><path d="M-11 0Q0 -10 11 0Q0 10 -11 0Z" fill="none" stroke="#8b94ad" stroke-width="1.8"/><path d="M-9 9L9 -9" stroke="#8b94ad" stroke-width="1.8"/>`,
            an("fade9", 600 + i * 200)
          )
        )
        .join(""),
    text: "Hides people whose profile was already opened in the last days, so you see new faces first."
  },
  rules: {
    title: "Rules of contact",
    pic:
      g(
        70,
        56,
        `<path d="M0 -30L26 -18V4Q22 24 0 32Q-22 24 -26 4V-18Z" fill="${BL}"/>${tx("!", 0, 8, "wl")}`,
        an("pop9", 0)
      ) +
      people([140, 172, 204], 56, BL, 300, 120) +
      no(216, 44, 900),
    text: "Who your firm does not write to, such as people at the client or contacted lately. Set under Team, applied to every search."
  }
};

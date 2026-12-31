/* The words of the New need page. Each text says what the code does. */
import { BL, GY, IN, OR, SK, an, box, clock, g, man, tick } from "../../_kit/react/say/draw.ts";
import type { Words } from "./index.ts";

/* a white slip with a line on it: a field, a row, a rule */
const slip = (x: number, y: number, w: number, a = "", inner = "") =>
  g(x, y, `<rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="7" fill="#fff" stroke="#e2e7f2"/>${inner}`, a);
const bar = (x: number, y: number, w: number, c = "#d5dceb") =>
  `<rect x="${x}" y="${y - 2}" width="${w}" height="4" rx="2" fill="${c}"/>`;
const people = (xs: number[], y: number, c: string, d = 0, step = 90, anim = "up9") =>
  xs.map((x, i) => g(x, y, man(c, 1.15), an(anim, d + i * step))).join("");
const yes = (x: number, y: number, d: number, c: string = BL) => g(x, y, tick(c), an("pop9", d));

export const words: Words = {
  missing: {
    title: "Missing",
    pic: [22, 45, 68, 91]
      .map(
        (y, i) =>
          slip(134, y, 140, "", `${bar(-56, 0, 70)}`) +
          (i < 2
            ? yes(186, y, 150 + i * 180)
            : g(
                186,
                y,
                `<circle r="8" fill="#fff" stroke="${OR}" stroke-width="2" stroke-dasharray="3 3"/>`,
                an("pop9", 500 + i * 180)
              ))
      )
      .join(""),
    text: "What a need cannot start without: a client, a job title, search criteria and assessment criteria. Press to jump to each."
  },
  schedule: {
    title: "Schedule",
    pic:
      [44, 89, 134, 179, 224]
        .map((x, i) =>
          g(
            x,
            50,
            `<rect x="-19" y="-24" width="38" height="48" rx="7" fill="#fff" stroke="#e2e7f2"/><rect x="-19" y="-24" width="38" height="11" rx="5" fill="${i < 4 ? BL : GY}"/>`,
            an("up9", i * 110)
          )
        )
        .join("") +
      [44, 89, 134, 179]
        .map((x, i) => g(x, 54, `<g transform="scale(1.1)">${clock(BL)}</g>`, an("pop9", 500 + i * 140)))
        .join(""),
    text: "When the searches look: once, or again every hour, day or week. Each new run adds only people not seen yet."
  },
  launch: {
    title: "Launch",
    pic:
      g(54, 56, box("N", BL, 40)) +
      g(72, 38, `<circle r="6" fill="#0f7a4a" stroke="#fff" stroke-width="2"/>`, an("pop9", 300)) +
      `<path class="q9 dash9" pathLength="1" style="--d:450ms" d="M82 56H140" fill="none" stroke="${BL}" stroke-width="2"/>` +
      people([160, 192, 224], 56, BL, 800, 130, "pop9"),
    text: "Creates the need, saves it and starts its searches. The people found appear on the need."
  },
  search: {
    title: "Search criteria",
    pic:
      [30, 56, 82].map((y, i) => slip(92, y, 104, an("up9", i * 130), bar(-40, 0, 74 - i * 12))).join("") +
      g(
        196,
        56,
        `<circle r="22" fill="#fff" stroke="${BL}" stroke-width="5"/><path d="M16 16L30 30" stroke="${BL}" stroke-width="7" stroke-linecap="round"/>`,
        an("fly9", 450, -50, 0)
      ),
    text: "Who to look for: titles, place, skills, years. They decide who is brought in, not how well each fits."
  },
  assess: {
    title: "Assessment criteria",
    pic:
      g(64, 56, man(IN, 2.2)) +
      [28, 56, 84]
        .map((y, i) => slip(168, y, 130, "", bar(-50, 0, 66 - i * 10)) + yes(218, y, 300 + i * 260, i === 2 ? SK : BL))
        .join(""),
    text: "How each person found is judged: the must-haves, then the weighted criteria that make the score."
  },
  calibrate: {
    title: "Calibration",
    pic:
      g(110, 60, man(IN, 2.2)) +
      g(210, 60, man(IN, 2.2)) +
      yes(210, 26, 500) +
      slip(160, 104, 150, "", bar(-60, 0, 78, BL)),
    text: "Two people side by side: you say who fits better, and the weights follow your answers. A need can start without it."
  },
  read: {
    title: "Read the text",
    pic:
      g(
        70,
        56,
        `<rect x="-36" y="-40" width="72" height="80" rx="8" fill="#fff" stroke="#e2e7f2"/>${[-24, -10, 4, 18].map((y, i) => bar(-26, y, 52 - i * 7)).join("")}`
      ) +
      [28, 56, 84].map((y, i) => slip(196, y, 90, an("fly9", 250 + i * 230, -110, 0), bar(-32, 0, 58, BL))).join(""),
    text: "Reads the job text, fills the facts of the need and drafts its criteria. You check them before they count."
  }
};

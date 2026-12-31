/* The words of "Searches of every need": its figure, its buttons and each column. Each text says what the code counts. */
import { BL, GY, IN, OR, PL, SK, an, box, clock, g, man, n, tx } from "../../_kit/react/say/draw.ts";
import type { Words } from "./index.ts";

const sheet = (x: number, y: number, w: number, h: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="#dbe2f2"/>`;
const bar = (x: number, y: number, w: number, c = "#d5dceb", h = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
const glass = (c = BL) =>
  `<circle r="9" fill="none" stroke="${c}" stroke-width="3"/><path d="M7 7 14 14" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
const word = (title: string, text: string, pic: string) => ({ title, text, pic });
/* three searches of the list, and what one column says of each */
const column = (cell: (i: number) => string) =>
  n(3, i =>
    g(
      134,
      24 + i * 32,
      `${sheet(-108, -14, 216, 28)}<g transform="translate(-88 0) scale(.7)">${glass([BL, IN, SK][i])}</g>${bar(-68, -2, 54)}<g transform="translate(46 0)"><g ${an("pop9", 300 + i * 280)}>${cell(i)}</g></g>`,
      an("up9", i * 90)
    )
  );
const people = (k: number, c: string) =>
  n(k, i => `<g transform="translate(${(i - (k - 1) / 2) * 14} 0) scale(.8)">${man(c)}</g>`);
const chip = (label: string, fill: string, w: number) =>
  `<rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="9" fill="${fill}"/>${tx(label, 0, 4, "sl")}`;

export const words: Words = {
  total: word(
    "Searches",
    "Every search of every need that is not archived and has been set up, the newest first.",
    n(5, i =>
      g(54 + i * 40, 56, `<g transform="scale(1.3)">${glass([BL, IN, SK, BL, PL][i])}</g>`, an("pop9", i * 170))
    )
  ),
  new: word(
    "New search",
    "Starts a search for people. Say who you want, or fill the fields.",
    g(92, 56, box("+", BL, 40), an("pop9", 100)) +
      g(176, 56, `<g transform="scale(2.2)">${glass(IN)}</g>`, an("fly9", 500, -50, 0))
  ),
  restore: word(
    "Restore archived",
    "Puts every archived search back in the list.",
    n(3, i => g(70 + i * 38, 76, sheet(-15, -13, 30, 26), an("fly9", 300 + i * 220, 0, 30))) +
      g(
        206,
        46,
        `<path d="M-14 4a14 14 0 1 1 6 10" fill="none" stroke="${BL}" stroke-width="3" stroke-linecap="round"/><path d="M-20 2l6 9 8-7" fill="none" stroke="${BL}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
        an("pop9", 1100)
      )
  ),
  "col-name": word(
    "Search",
    "What the search looks for. Press it to open it inside its need.",
    column(() => bar(-30, -3, 62, "#aab6d6", 6))
  ),
  "col-need": word(
    "Need",
    "The need the search was made for.",
    column(i => box(["N", "F", "H"][i], [BL, IN, SK][i], 20))
  ),
  "col-client": word(
    "Client",
    "The client of that need.",
    column(i => `${box(["M", "K", "R"][i], [IN, BL, SK][i], 18)}${bar(16, -2, 26)}`)
  ),
  "col-found": word(
    "Found",
    "How many people the search has found.",
    column(i => `${people(3 - i, BL)}<g transform="translate(40 0)">${tx([41, 18, 6][i], 0, 5, "nl")}</g>`)
  ),
  "col-fresh": word(
    "New",
    "How many of them are new since the list was last looked at.",
    column(i => (i === 2 ? tx(0, 0, 5, "nl") : `<circle r="11" fill="${OR}"/>${tx([4, 2][i], 0, 5, "wl")}`))
  ),
  "col-sched": word(
    "Schedule",
    "When the search runs again by itself, or once only.",
    column(
      i => `<g transform="translate(-22 0) scale(.9)">${clock([BL, SK, GY][i])}</g>${bar(-4, -2, [46, 34, 20][i])}`
    )
  ),
  "col-state": word(
    "State",
    "Running, scheduled, paused, done, failed or not run yet. A need that is stopped stops its searches.",
    column(i => chip(["Running", "Paused", "Done"][i], ["#e5f4ef", "#eef1f7", "#eaf0ff"][i], 68))
  ),
  "col-last": word(
    "Last run",
    "When it last ran.",
    column(i => `<g transform="scale(.9)">${clock([PL, BL, IN][i])}</g>`)
  ),
  "col-next": word(
    "Next run",
    "When it runs next. None: it does not run by itself. Paused: it waits for you to resume it.",
    column(i =>
      i === 2
        ? chip("None", "#eef1f7", 46)
        : `<g transform="translate(-12 0) scale(.9)">${clock(BL)}</g>${bar(4, -2, 26, BL)}`
    )
  ),
  "view-all": word(
    "All",
    "Every search in the list.",
    n(9, i =>
      g(
        54 + (i % 3) * 80,
        26 + Math.floor(i / 3) * 30,
        `${sheet(-32, -11, 64, 22)}<g transform="translate(-20 0) scale(.6)">${glass()}</g>${bar(-6, -2, 28)}`,
        an("pop9", i * 100)
      )
    )
  ),
  pause: word(
    "Pause",
    "Stops the ticked searches from running by themselves. Searches that run once are left as they are.",
    g(100, 56, `<g transform="scale(2.2)">${clock(GY)}</g>`, an("fade9", 0)) +
      g(
        176,
        56,
        `<circle r="20" fill="${BL}"/><path d="M-6-9V9M6-9V9" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
        an("pop9", 600)
      )
  )
};

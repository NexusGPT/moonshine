/* Small scenes the pictures of the list pages are built from: a row, a list of rows, bars, a calendar, a ring of names. */
import { an, BL, card, cross, env, GY, g, IN, man, n, OR, PL, SK, say9, tick, tx } from "../../_kit/react/say/draw.ts";

/** a line of a list at height `y`: a figure, a text line and a mark at its end */
export const row = (y: number, mark = "", a = "", words = 104, who = PL) =>
  g(
    134,
    y,
    `<rect x="-98" y="-12" width="196" height="24" rx="8" fill="#fff" stroke="#e2e7f2"/><g transform="translate(-82 0)">${man(who, 0.75)}</g><rect x="-64" y="-2" width="${words}" height="4" rx="2" fill="#d5dceb"/><g transform="translate(80 0)">${mark}</g>`,
    a
  );
/** bars standing on a base line, each growing in turn; `lit` is drawn in the accent */
export const bars = (heights: number[], lit: number, x = 62, step = 20, base = 96) =>
  `<path d="M${x - 10} ${base}H${x + step * heights.length}" stroke="#dbe2f2"/>` +
  heights
    .map(
      (h, i) =>
        `<rect ${an("grow9", i * 90)} x="${x + i * step}" y="${base - h}" width="12" height="${h}" rx="3.5" fill="${i === lit ? BL : PL}"/>`
    )
    .join("");
/** a month, with one day ringed and, from `from`, the days counted up to it */
export const month = (ring: number, from = -1, c = BL) => {
  const at = (i: number) => [76 + (i % 7) * 19, 34 + Math.floor(i / 7) * 19];
  return (
    `<rect x="62" y="10" width="146" height="94" rx="10" fill="#fff" stroke="#dbe2f2"/><rect x="76" y="18" width="44" height="5" rx="2.5" fill="${IN}" opacity=".75"/>` +
    n(21, i => `<circle cx="${at(i)[0]}" cy="${at(i)[1] + 8}" r="3" fill="${GY}"/>`) +
    (from < 0
      ? ""
      : n(
          ring - from,
          i =>
            `<circle ${an("fade9", 120 + i * 70)} cx="${at(from + i)[0]}" cy="${at(from + i)[1] + 8}" r="4.5" fill="${PL}"/>`
        )) +
    g(
      at(ring)[0],
      at(ring)[1] + 8,
      `<circle r="9" fill="none" stroke="${c}" stroke-width="2.4"/><circle r="4.5" fill="${c}"/>`,
      an("pop9", from < 0 ? 200 : 800)
    )
  );
};
/** faces in a row; those after `on` stay pale */
export const faces = (count: number, on: number, y = 56, delay = 0) =>
  n(count, i =>
    g(
      134 + (i - (count - 1) / 2) * 34,
      y,
      `<circle r="15" fill="${i < on ? "#e8eeff" : "#f1f3f8"}" stroke="#fff" stroke-width="2"/>${man(i < on ? BL : GY)}`,
      an("pop9", delay + i * 120)
    )
  );
/** cards side by side, the chosen ones ticked */
export const cards = (ticked: boolean[], delay = 0) =>
  ticked
    .map((on, i) =>
      g(
        134 + (i - (ticked.length - 1) / 2) * 58,
        56,
        card(on ? BL : GY) + (on ? g(20, -26, tick(), an("pop9", delay + 500 + i * 120)) : ""),
        an("up9", delay + i * 140)
      )
    )
    .join("");
/** a plain pill with a word of the page */
export const pill = (x: number, y: number, word: string, c = BL, a = "") =>
  g(x, y, `<rect x="-34" y="-12" width="68" height="24" rx="12" fill="${c}"/>${tx(word, 0, 4, "wl")}`, a);

export { an, BL, card, cross, env, GY, g, IN, man, n, OR, PL, SK, say9, tick, tx };

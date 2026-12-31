/* The parts the small pictures are drawn from: people, cards, marks and clocks of the app, in SVG made of fixed words only.
   an(a, d, x, y): the movement, when it starts in ms, and where it comes from. */
export const BL = "#2f5cf2",
  SK = "#7db4f5",
  IN = "#262b3a",
  PL = "#cdd8f8",
  GY = "#d9dee9",
  OR = "#dd7f16",
  W = 268,
  H = 112,
  n = (k: number, f: (i: number) => string) => Array.from({ length: k }, (_, i) => f(i)).join("");
/* parts of the pictures. a: the movement, d: when it starts (ms), x y: where it comes from */
export const an = (a: string, d = 0, x = 0, y = 0) => `class="q9 ${a}" style="--d:${d}ms;--x:${x}px;--y:${y}px"`;
export const g = (x: number, y: number, s: string, a = "") =>
  `<g transform="translate(${x} ${y})"><g ${a}>${s}</g></g>`;
export const man = (c = PL, s = 1) =>
  `<g transform="scale(${s})"><circle cy="-4.5" r="4.6" fill="${c}"/><path d="M-8.5 10.5c0-6 3.8-9 8.5-9s8.5 3 8.5 9z" fill="${c}"/></g>`;
export const card = (c = PL, w = 46, h = 56) =>
  `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" fill="#fff" stroke="#dbe2f2"/><g transform="translate(0 ${-h / 2 + 18})">${man(c)}</g><rect x="${-w / 2 + 9}" y="${h / 2 - 19}" width="${w - 18}" height="4" rx="2" fill="#dfe5f1"/><rect x="${-w / 2 + 9}" y="${h / 2 - 11}" width="${w - 28}" height="4" rx="2" fill="#e8ecf5"/>`;
export const tick = (c = BL) =>
    `<circle r="8.5" fill="${c}" stroke="#fff" stroke-width="2"/><path d="M-3.6.2 -1 2.8 3.8-2.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  cross = `<circle r="8.5" fill="#c3cada" stroke="#fff" stroke-width="2"/><path d="M-2.8-2.8 2.8 2.8M2.8-2.8-2.8 2.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>`;
export const env = `<rect x="-11" y="-8" width="22" height="16" rx="3.5" fill="${BL}"/><path d="M-9-5.5 0 1.5 9-5.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;
export const say9 = (c = BL, w = 44) =>
  `<path d="M${-w / 2 + 7}-13H${w / 2 - 7}a7 7 0 0 1 7 7V4a7 7 0 0 1-7 7H${-w / 2 + 13}l-7 6v-6a7 7 0 0 1-6-7V-6a7 7 0 0 1 7-7z" fill="${c}"/><rect x="${-w / 2 + 9}" y="-6" width="${w - 18}" height="3.4" rx="1.7" fill="#fff" opacity=".9"/><rect x="${-w / 2 + 9}" y="1" width="${w - 28}" height="3.4" rx="1.7" fill="#fff" opacity=".65"/>`;
export const clock = (c = BL) =>
  `<circle r="11" fill="#fff" stroke="${c}" stroke-width="2"/><path d="M0 0V-6.5" stroke="${c}" stroke-width="2" stroke-linecap="round" class="q9 turn9"/><circle r="1.6" fill="${c}"/>`;
export const box = (l: string, c: string, r = 26) =>
    `<rect x="${-r / 2}" y="${-r / 2}" width="${r}" height="${r}" rx="8" fill="${c}"/><text y="4.5" text-anchor="middle" class="wl">${l}</text>`,
  tx = (s: string | number, x: number, y: number, c = "", a = "middle") =>
    `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;

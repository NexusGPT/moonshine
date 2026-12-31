/* The picture of a column: a small table whose middle column holds what that column shows, one line after the other. */
import { BL, GY, IN, OR, SK, an, clock, g, man, tx } from "../../_kit/react/say/draw.ts";
import type { Col } from "../table/model.ts";

const ROWS = [30, 58, 86];
const grey = (x: number, y: number, w: number) =>
  `<rect x="${x}" y="${y - 3}" width="${w}" height="5" rx="2.5" fill="#dde3f0"/>`;
/** `mark(i)` is drawn around 0,0 in each of the three cells */
export const columnPic = (mark: (i: number) => string) =>
  `<rect x="22" y="10" width="224" height="92" rx="10" fill="#fff" stroke="#e2e7f2"/><rect x="88" y="10" width="92" height="92" fill="#e8eeff"/>` +
  ROWS.map(
    (y, i) => grey(36, y, 34 - i * 5) + grey(196, y, 36 - i * 4) + g(134, y, mark(i), an("fly9", 160 + i * 230, 0, -14))
  ).join("");

export const said = (s: string, c = IN) => tx(s, 0, 4, "sl").replace("<text", `<text style="fill:${c}"`);
export const chip = (w: number, fill: string) =>
  `<rect x="${-w / 2}" y="-8" width="${w}" height="16" rx="8" fill="${fill}"/>`;
export const dot = (fill: string, s = "") => `<circle r="10" fill="${fill}"/>${s ? tx(s, 0, 4, "wl") : ""}`;
export const person = (c = BL) => `<g transform="translate(0 1)">${man(c, 0.95)}</g>`;
export const time = (c = BL) => clock(c);
export const bars = (n: number[], c = BL) =>
  n
    .map((h, i) => `<rect x="${-n.length * 4 + i * 8}" y="${9 - h}" width="5" height="${h}" rx="1.5" fill="${c}"/>`)
    .join("");
export const line = (w: number, c = BL) => `<rect x="${-w / 2}" y="-3" width="${w}" height="6" rx="3" fill="${c}"/>`;
export const C = { BL, GY, IN, OR, SK };

/** every column of a list explains its head with "<page>:col-<id>" and, unless its cells explain themselves, each cell its own value */
export const explained = <R>(page: string, cols: Col<R>[], own: string[] = []): Col<R>[] =>
  cols.map(c => {
    const id = `${page}:col-${c.id.startsWith("c-") ? "crit" : c.id}`;
    if (c.id.startsWith("c-")) return { ...c, say: id, sayLine: c.l };
    if (own.includes(c.id)) return { ...c, say: id };
    return {
      ...c,
      say: id,
      sayCell: (r: R) => ({
        say: id,
        line:
          [c.v(r)]
            .flat()
            .filter(x => x !== null && x !== "")
            .join(", ") || "Nothing yet"
      })
    };
  });

/* The left half of a connector's window: its logo, its name and what it does. The window itself stays the kit's
   (public/app/_kit/connect-kit.js), so connecting and repairing work as they did. */

import type { Option } from "../connector-pick.ts";
import { type Card, partName } from "../connector-row.ts";
import { APPSERVICE } from "../words.ts";
import { aboutOf, kindWord } from "./catalog.ts";

const SVG = "http://www.w3.org/2000/svg";
const el = (tag: string, cls: string, text = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
};

export function asideOf(card: Card, o?: Option) {
  if (typeof HTMLElement !== "function") return; /* no page to draw on: a test of the window's logic */
  const box = document.querySelector("[data-ck-veil] .ck-card");
  if (!(box instanceof HTMLElement) || box.querySelector(".st-aside")) return;
  /* a window with steps beside its boxes is wide already: nothing is put beside it */
  if (box.classList.contains("ck-wide")) return;
  const name = o?.name ?? card.name,
    logo = o?.logo ?? card.logo,
    side = el("aside", "st-aside"),
    mark = el("span", "st-lg");
  mark.setAttribute("aria-hidden", "true");
  if (logo?.paths?.length) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", logo.box);
    for (const [fill, d] of logo.paths) {
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("fill", fill);
      path.setAttribute("d", d);
      svg.append(path);
    }
    mark.append(svg);
  } else mark.textContent = (o?.label ?? card.label ?? card.kind).slice(0, 1);
  const about = aboutOf(`${card.kind}/${name}`, "");
  side.append(
    mark,
    el("b", "", o?.label ?? card.label ?? partName(card.kind, APPSERVICE.networkHead)),
    el("small", "", kindWord(card.kind))
  );
  if (about.says) side.append(el("p", "", about.says));
  box.classList.add("st-dw");
  /* over the kit's own inline sizes; on a phone the kit's stand */
  if (matchMedia("(min-width: 761px)").matches) Object.assign(box.style, { maxWidth: "720px", padding: "0 24px 0 0" });
  box.prepend(side);
}

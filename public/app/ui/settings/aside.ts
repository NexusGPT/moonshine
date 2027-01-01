/* The right half of a connector's window: what flows where. The service, then this app, then the pages that use it. The steps
   stay the connector's own (its connect-window.js, drawn by the kit), so connecting and repairing work as they did. */
import { partName, type Card } from "../connector-row.ts";
import type { Option } from "../connector-pick.ts";
import { aboutService } from "../connections/about.ts";
import { APPBRAND, APPSERVICE } from "../words.ts";

const SVG = "http://www.w3.org/2000/svg";
/* which pages a part feeds */
const USED: { [kind: string]: string[] } = {
  "crm": ["Clients", "Needs", "People"],
  "people-search": ["Needs", "People"],
  "messaging": ["Sequences", "Inbox"],
  "email": ["Invitations", "Password links"],
  "ai-steps": ["Needs", "People", "Sequences"],
  "typing-suggestions": ["Notes", "Messages"],
  "file-reading": ["Needs", "People"],
  "company-logos": ["Clients", "Needs"]
};
const el = (tag: string, cls: string, text = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
};
const mark = (logo: Card["logo"], letter: string) => {
  const box = el("span", "st-lg");
  box.setAttribute("aria-hidden", "true");
  if (!logo?.paths?.length) {
    box.textContent = letter;
    return box;
  }
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "o01cx-logo"); /* as every logo of a service: its own colour and size */
  svg.setAttribute("viewBox", logo.box);
  for (const [fill, d] of logo.paths) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("fill", fill);
    path.setAttribute("d", d);
    svg.append(path);
  }
  box.append(svg);
  return box;
};

/** This app as its own settings name it: their logo, else the product's mark (brand.ts draws it into an empty [data-brand-mark]). */
const appMark = () => {
  const box = el("span", "st-lg");
  box.setAttribute("aria-hidden", "true");
  if (APPBRAND.logo) {
    const img = document.createElement("img");
    img.src = APPBRAND.logo;
    img.alt = "";
    box.append(img);
  } else {
    const place = el("span", "st-app");
    place.setAttribute("data-brand-mark", "24");
    box.append(place);
  }
  return box;
};

export function asideOf(card: Card, o?: Option) {
  if (typeof HTMLElement !== "function") return; /* no page to draw on: a test of the window's logic */
  const box = document.querySelector("[data-ck-veil] .ck-card");
  if (!(box instanceof HTMLElement) || box.querySelector(".st-aside")) return;
  /* a narrow or low screen keeps the kit's own size: every step and box must show at once there */
  if (!matchMedia("(min-width: 1100px) and (min-height: 800px)").matches) return;
  const name = o?.name ?? card.name,
    about = aboutService(card.kind, name),
    label = about?.label || o?.label || card.label || partName(card.kind, APPSERVICE.networkHead),
    side = el("aside", "st-aside"),
    flow = el("div", "st-flow");
  if (about?.placeholder) return;
  const node = (picture: HTMLElement, words: string) => {
    const n = el("div", "st-node");
    n.append(picture, el("b", "", words));
    return n;
  };
  const used = el("div", "st-used");
  for (const page of USED[card.kind] ?? []) used.append(el("i", "", page));
  flow.append(
    node(mark(o?.logo ?? about?.logo ?? card.logo, label.slice(0, 1)), label),
    el("span", "st-arrow"),
    node(appMark(), APPBRAND.name),
    el("span", "st-arrow"),
    used
  );
  side.append(el("h4", "", "What flows where"), flow);
  if (about?.brings) side.append(el("p", "", about.brings));
  /* the kit's own width, and the drawing's beside it: the steps and boxes keep their room */
  const width = box.classList.contains("ck-wide") ? 1040 : 740;
  box.classList.add("st-dw");
  box.style.setProperty("--st-dw", `${width}px`);
  Object.assign(box.style, { maxWidth: `${width}px`, width: `min(${width}px, calc(100vw - 28px))` });
  box.append(side);
}

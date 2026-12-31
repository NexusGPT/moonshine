/* Every word explained: rest the pointer on a marked word (data-x) and a card says what it is, with a small picture that
   plays once and, where the page has one, today's figure. In the composer the card has its own place. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { APPWORDS } from "../words.ts";
import { Chart } from "./chart.tsx";
import type { Facts } from "./facts.ts";
import { calm } from "./paint.ts";
import { SC } from "./pictures.ts";
import { DIM, fits, KIND_IDS, KINDS, type Kind, MS, type Page, run, type Spec, set } from "./query.ts";
import { Svg } from "./tile.tsx";

type Card = { title: string; text: string; line?: string; warn?: boolean; pic?: string; chart?: Spec };
/** the chart a kind is shown with, where the chart at hand cannot take that shape */
const SAMPLE: { [k: string]: Spec } = {
  flow: { m: "reach", by: "stage", c: "client", k: "flow" },
  steps: { m: "reach", by: "stage", k: "steps" },
  dots: { m: "score", by: "person", k: "dots" },
  figure: { m: "rev", k: "figure" }
};
const chartOf = (spec: Spec | undefined, k: Kind): Spec | undefined => {
  if (!spec) return SAMPLE[k];
  return fits(spec, k).no ? SAMPLE[k] : set(spec, { k });
};

const STAGE_SAYS = [
  "People found for a need by the people search or in the CRM. No one has looked at them yet.",
  "People someone looked at and said yes to. The next act is a first message.",
  "People who got a first message.",
  "People who wrote back, whatever they answered.",
  "People with an interview planned or done.",
  "People whose profile went to the client. The client decides next."
];
const SAID: { [k: string]: [string, string, string] } = {
  rate: [
    "Share moved on",
    "Of the people at the stage before, how many reached this one. A low share shows where people stop.",
    "rate"
  ],
  funnel: [
    "Funnel",
    `The way of a person from ${APPWORDS.stage(0)} to ${APPWORDS.stage(5)}. The band gets thinner where people stop. Its colours are the clients.`,
    "funnel"
  ],
  turn: [
    "Waiting for you",
    "Everything that stops until you act: replies to answer and tasks to do. Press a reply to answer here.",
    "turn"
  ],
  needs: [
    "Open needs",
    "Your needs by closing date. Press one and the whole page shows only that need. Press again to open it.",
    "need"
  ],
  "m-need": [
    "Open needs",
    "A need is one job a client asks you to fill. It stays open until someone starts or you close it. Paused ones count too.",
    "need"
  ],
  "m-rev": [
    "To review",
    `People found for a need who wait for your yes or no. Yes moves them to ${APPWORDS.stage(1)}.`,
    "rev"
  ],
  "m-rep": ["Replies waiting", "Messages from people that no one has answered yet. Oldest first.", "rep"],
  "m-late": ["Late reply", "A message that waits for one day or more. It turns orange until someone answers.", "late"],
  "m-int": ["Interviews", "People who reached an interview in the needs shown.", "int"],
  "m-reach": ["People reached", "Everyone who got to a stage, also those who moved further since.", "reach"],
  "m-now": ["People now", "Where each person stands today. Each person counts once.", "now"],
  "m-team": [
    "Team",
    `Each member's needs and their week: messages, replies and interviews against the weekly target. The ${APPWORDS.role("lead")} counts every need.`,
    "who"
  ],
  "m-sel": [APPWORDS.stage(1), "How many people you said yes to, week by week. One square is one person.", "sel"],
  "m-rate": ["Share moved on", "Of the people at the stage before, how many reached this one.", "rate"],
  "m-score": ["Score", "How well a person fits what the need asks for, from 0 to 100.", "score"],
  "m-years": ["Experience", "Years of work read from the person's profile.", "years"],
  "m-task": ["Tasks", "Things to do that no message triggers: a review, a profile to send, a reminder.", "task"],
  "m-left": [
    "Days left",
    "Days to the day the client wants an answer. A need past its day stays open and shows as late.",
    "left"
  ],
  "m-crm": ["CRM requests", "Requests a client logged in your CRM that have no need here yet.", "crm"],
  state: ["Active and paused", "An active need still looks for people. A paused one waits and sends nothing.", "state"],
  now: ["Here now", "People who stand at this stage today and have not moved on.", "here"],
  here: ["Here now", "People who stand at this stage today and have not moved on.", "here"],
  late: ["Late reply", "A message that waits for one day or more.", "late"],
  diff: ["Change", "The last weeks against the same number of weeks just before.", "diff"],
  before: ["Weeks before", "The pale squares: the same number of weeks, just before the ones you look at.", "diff"],
  age: ["Waiting time", "How long ago the person wrote. After one day it turns orange.", "age"],
  s5: [APPWORDS.stage(5), "People whose profile went to the client. The client decides next.", "s5"],
  mini: ["Way of the need", "The same six stages as the funnel, for this need alone.", "mini"],
  crm: ["CRM requests", "Requests a client logged in your CRM that have no need here yet. Press to start one.", "crm"],
  client: ["Clients", "Press a client: every chart and list shows that client only. Press again to see all.", "client"],
  who: ["All needs, my needs", "Every need of the team, only yours, or one colleague's.", "who"],
  edit: [
    "Edit Home",
    "Move, resize, add or remove tiles, and choose the chart of each one. Only your Home changes.",
    "edit"
  ],
  new: ["Create", "Start a need or a sequence.", "fresh"],
  chart: ["Chart", "Choose the figure, the split and the kind of chart.", "edit"],
  opts: ["List settings", "Choose the order, what each line shows and which lines appear.", "who"],
  copy: ["Duplicate", "Makes a second tile with the same chart, ready to change.", "copy"],
  kill: ["Remove", "Takes the tile off your Home. The tiles beside it fill the space.", "kill"],
  undo: ["Undo", "Goes back one change. Redo brings it forward again.", "undo"],
  reset: ["Reset", "Puts the first Home back. You can still undo it.", "undo"],
  "o-cols": ["Columns", "Which columns come first. A narrow tile shows as many as fit; a wider one shows more.", "who"],
  "o-per": ["Weeks", "How many weeks the chart counts.", "sel"],
  "o-cmp": ["Weeks before", "Shows the same number of weeks just before, in a paler tone.", "diff"],
  "o-ord": ["Order", "Largest first, smallest first, or by name.", "client"],
  "o-top": ["Lines shown", "Keeps the first lines and adds up the rest as Other.", "client"],
  "o-val": ["Numbers", "Writes the number on each mark. Without them, the scale appears at the side.", "score"],
  "o-goal": ["Target", "Draws a line at the number you want to reach.", "years"],
  "o-sm": ["Smooth", "Rounds the line between two points. The numbers stay the same.", "rate"],
  "o-run": ["Running total", "Each week adds to the weeks before it.", "reach"],
  "o-col": ["Colour", "The colour of the chart. With a colour split, each value keeps its own colour.", "who"],
  "o-size": ["Width on Home", "How much of the page's width the tile takes.", "home"],
  "o-c": ["Colour split", "Gives each value its own colour inside each part.", "client"],
  "o-f": ["Filter", "Keeps only the values you choose, for this chart alone.", "who"]
};
const KIND_SAYS: { [k: string]: string } = {
  flow: "One band through the stages. It narrows where people stop.",
  steps: "One column per stage. The pale part shows who did not go on.",
  figure: "One number, large. Best for a total to watch.",
  cols: "One column per value, side by side. Best to compare a few values or weeks.",
  bars: "One line per value, longest first. Best when names are long.",
  tiles: "One square is one person. Best for small numbers.",
  line: "A line through the weeks or stages. Best to see a direction.",
  area: "A line filled down to zero. Best to see volume over time.",
  ring: "The parts of one total, around it.",
  share: "One bar cut into its parts, with the share of each.",
  dots: "One circle per person: experience to the right, score upwards.",
  table: "Every number, no drawing."
};
const DIM_SAYS: { [k: string]: string } = {
  stage: "The six steps from the first to the last.",
  client: "One value per client.",
  need: "One value per job to fill.",
  team: "The client's team that asked for the need.",
  owner: "Your needs against the needs of your colleagues.",
  state: "Active needs against paused needs.",
  week: "One value per week, the last 8 weeks.",
  source: "Where the person came from: the people search or the CRM.",
  added: "Added to the need in the last seven days, or earlier.",
  channel: "Where the person wrote.",
  wait: "Messages of today against messages that wait for a day or more.",
  place: "The city where the person lives.",
  band: "The score in four ranges.",
  person: "One value per person.",
  day: "The day the task is due."
};

export function cardOf(F: Facts, page: Page, id: string, el?: Element, spec?: Spec): Card | null {
  const count = (m: string) => run(F, { m, k: "figure" }, page).tot;
  if (/^s[0-4]$/.test(id)) {
    const k = +id[1];
    return {
      title: APPWORDS.stage(k),
      text: STAGE_SAYS[k],
      pic: id,
      line: `${run(F, { m: "reach", k: "cols", by: "stage" }, page).W[k]} people reached it`
    };
  }
  if (id.startsWith("m-")) {
    const s = SAID[id];
    const m = id.slice(2);
    return s
      ? {
          title: s[0],
          text: s[1],
          pic: s[2],
          line: m === "rate" || m === "score" || m === "years" ? undefined : `${count(m)} now`
        }
      : null;
  }
  if (id.startsWith("d-")) {
    const d = id.slice(2);
    if (!DIM[d]) return null;
    const m = spec && MS[spec.m].d.includes(d) ? spec.m : Object.keys(MS).find(x => MS[x].d.includes(d) && !MS[x].must);
    const k: Kind = d === "week" || d === "stage" ? "cols" : "bars";
    return { title: DIM[d].n, text: DIM_SAYS[d], chart: m ? { m, by: d, k, top: 4 } : undefined };
  }
  if (id === "k") {
    const k = el?.getAttribute("data-k") ?? "",
      why = el?.getAttribute("data-why") ?? "";
    const kind = KIND_IDS.find(x => x === k);
    return kind
      ? {
          title: KINDS[kind][0],
          text: KIND_SAYS[kind],
          line: why,
          warn: why.startsWith("Needs"),
          chart: kind === "table" || kind === "figure" ? undefined : chartOf(spec, kind)
        }
      : null;
  }
  const s = SAID[id];
  return s ? { title: s[0], text: s[1], pic: s[2] } : null;
}

export function Body({ card, F, page }: { card: Card; F: Facts; page: Page }) {
  return (
    <>
      {card.chart ? (
        <div className="pc9">
          <div className="cc9">
            <Chart F={F} page={page} spec={card.chart} name="card" still />
          </div>
        </div>
      ) : null}
      {card.pic && SC[card.pic] ? (
        <div className="pc9">
          <Svg className="pic9" html={`<svg viewBox="0 0 268 112" aria-hidden="true">${SC[card.pic]}</svg>`} />
        </div>
      ) : null}
      <div className="tw9">
        <b>{card.title}</b>
        <p>{card.text}</p>
        {card.line ? <small className={card.warn ? "w" : ""}>{card.line}</small> : null}
      </div>
    </>
  );
}

/** The card that follows the marked words of the page. `off` while the composer holds its own. */
export function Explain({ F, page, off }: { F: Facts; page: Page; off: boolean }) {
  const [at, setAt] = useState<{ card: Card; key: string; rect: DOMRect } | null>(null),
    box = useRef<HTMLDivElement>(null),
    live = useRef({ F, page });
  live.current = { F, page };
  useEffect(() => {
    if (off) return setAt(null);
    let timer = 0,
      anchor: Element | null = null,
      down: { x: number; y: number } | null = null;
    const hide = () => {
      clearTimeout(timer);
      anchor = null;
      setAt(null);
    };
    const show = (a: Element) => {
      const id = a.getAttribute("data-x") ?? (a.hasAttribute("data-k") ? "k" : ""),
        card = cardOf(live.current.F, live.current.page, id, a);
      if (card && a.isConnected) setAt({ card, key: id + card.title, rect: a.getBoundingClientRect() });
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !(e.target instanceof Element)) return;
      const a = e.target.closest(".o01hm-all [data-x]");
      if (a && a === anchor) return;
      clearTimeout(timer);
      /* a press asks for the result, so no card opens on the same spot after it */
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 44) return;
      down = null;
      anchor = a;
      if (!a) timer = window.setTimeout(() => setAt(null), 120);
      else if (!document.querySelector(".lift")) timer = window.setTimeout(() => show(a), 480);
    };
    const press = (e: Event) => {
      if (e instanceof PointerEvent) down = { x: e.clientX, y: e.clientY };
      hide();
    };
    const focus = (e: FocusEvent) => {
      if (!(e.target instanceof Element) || !e.target.matches(":focus-visible")) return;
      const a = e.target.closest("[data-x]") ?? e.target.querySelector("[data-x]");
      if (a) timer = window.setTimeout(() => show(a), 700);
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", focus);
    for (const n of ["pointerdown", "keydown", "wheel"] as const)
      addEventListener(n, n === "pointerdown" ? press : hide, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", focus);
      for (const n of ["pointerdown", "keydown", "wheel"] as const)
        removeEventListener(n, n === "pointerdown" ? press : hide, true);
    };
  }, [off]);
  useEffect(() => {
    const el = box.current;
    if (!el || !at) return;
    const r = at.rect,
      w = el.offsetWidth,
      h = el.offsetHeight;
    let y = r.bottom + 9;
    if (y + h > innerHeight - 8) y = r.top - h - 9;
    el.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left - 14))}px`;
    el.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, y))}px`;
    if (!calm())
      el.animate(
        [
          { opacity: 0, transform: "translateY(5px) scale(.97)" },
          { opacity: 1, transform: "none" }
        ],
        { duration: 240, easing: "cubic-bezier(.2,.9,.2,1)" }
      );
  }, [at]);
  return at
    ? createPortal(
        <div ref={box} className="o01hm-all tp9" role="tooltip">
          <Body key={at.key} card={at.card} F={F} page={page} />
        </div>,
        document.body
      )
    : null;
}

/** In the composer the explanation has its own place, so nothing covers the chart. */
export function About({ F, page, spec }: { F: Facts; page: Page; spec: Spec }) {
  const [id, setId] = useState<{ id: string; el?: Element } | null>(null);
  useEffect(() => {
    let timer = 0;
    const over = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      const a = e.target.closest(".cx9 [data-x], .cx9 [data-k]");
      clearTimeout(timer);
      timer = window.setTimeout(() => setId(a ? { id: a.getAttribute("data-x") ?? "k", el: a } : null), a ? 140 : 600);
    };
    document.addEventListener("pointerover", over);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
    };
  }, []);
  const card = (id && cardOf(F, page, id.id, id.el, spec)) ?? {
    title: KINDS[spec.k][0],
    text: KIND_SAYS[spec.k],
    chart: spec.k === "table" || spec.k === "figure" ? undefined : spec
  };
  return (
    <div className="ab9">
      <Body key={card.title} card={card} F={F} page={page} />
    </div>
  );
}

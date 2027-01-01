/* The demo: the app with invented data that lives in the browser alone (?nostore=1, store.ts OFF). Nothing of it reaches the
   database. The demo of a website (vite.config.ts, mode "demo") has no server of the app behind it: what a screen asks is answered here,
   and what only a server can do says so, with the way to a copy of one's own. */
import { ON_SITE } from "./on-site.ts";
import { AppStore } from "./store.ts";

const APP_URL = ON_SITE ? import.meta.env.BASE_URL : "/app/ui/index.html",
  OWN_COPY = "https://github.com/NexusGPT/moonshine#run-it";
export const DEMO_URL = `${APP_URL}?nostore=1`;
export const inDemo = () => AppStore?.off === true;

/** Whether a request of the demo may leave: reads of the page's own settings, and the sign-out. */
export const demoSends = (method: string, url: string) =>
  /^(get|head)$/i.test(method) || new URL(url, "http://demo.invalid").pathname === "/api/auth/sign-out";
/** Whether an address is the app's server's, which a website does not have. */
export const asksServer = (url: string) => {
  const u = new URL(url, location.href);
  return u.origin === location.origin && /^\/(api|connectors)\//.test(u.pathname);
};
/** One gate for every screen: in the demo no request writes, asks an AI or a paid service, whatever connector this installation has. */
export function keepDemoLocal() {
  if (!inDemo()) return;
  const send = window.fetch;
  const fetch: typeof send = (to, init) => {
    const url = to instanceof Request ? to.url : String(to),
      method = init?.method ?? (to instanceof Request ? to.method : "GET");
    if (!demoSends(method, url)) {
      if (ON_SITE && Date.now() - pressed < 2000) askedFor(url);
      return Promise.reject(new Error("the demo sends nothing"));
    }
    return ON_SITE && asksServer(url) ? Promise.resolve(Response.json({}, { status: 404 })) : send(to, init);
  };
  Object.assign(window, { fetch });
  if (ON_SITE) watchPresses();
}
/* when the person last pressed something: what a screen asks by itself, such as a count, says nothing */
let pressed = 0;
function watchPresses() {
  const press = () => {
    pressed = Date.now();
  };
  addEventListener("keydown", e => void (e.key === "Enter" && press()), true);
  addEventListener(
    "click",
    e => {
      press();
      const to = e.target instanceof Element ? e.target.closest("a")?.href : undefined;
      /* an invented person has no page on a network: the address could be somebody's */
      if (!to || !/^https?:/.test(to) || to.startsWith(location.origin) || to === OWN_COPY) return;
      e.preventDefault();
      e.stopPropagation();
      inYourCopy("Links to other sites open");
    },
    true
  );
}
function askedFor(url: string) {
  const { pathname } = new URL(url, location.href);
  if (pathname.startsWith("/api/v3/ai/")) inYourCopy("The AI works");
  else if (/\/(run|import|actions|connections)\b/.test(pathname)) inYourCopy("This works");
}
const link = (words: string) => {
  const a = document.createElement("a");
  a.textContent = words;
  a.href = OWN_COPY;
  return a;
};
let note: ReturnType<typeof setTimeout> | undefined;
/** What only a server does was asked for in the demo of a website: one line says where it works. It waits for the window the same press
    may open, and stands inside it: what is outside an open window cannot be pressed. */
export function inYourCopy(what: string) {
  clearTimeout(note);
  note = setTimeout(() => {
    document.querySelector(".demo-note")?.remove();
    const line = document.createElement("p");
    line.className = "demo-note";
    line.setAttribute("role", "status");
    line.popover = "manual";
    line.append(`${what} in your own copy of Moonshine.`, link("See how to run it"));
    ([...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body).append(line);
    line.showPopover();
    note = setTimeout(() => line.remove(), 9000);
  }, 400);
}
/** The line above every screen of the demo, with the way out. */
export function demoLine() {
  if (!inDemo()) return;
  const line = document.createElement("p"),
    says = document.createElement("span"),
    leave = ON_SITE ? link("Get your own copy") : document.createElement("a");
  line.className = "demo-line";
  line.dataset.demo = "";
  says.textContent = "Demo: invented data, nothing is saved.";
  if (!ON_SITE) {
    leave.textContent = "Leave the demo";
    leave.href = APP_URL;
  }
  line.append(says, leave);
  document.querySelector(".main")?.prepend(line);
}

/* One letter acts on a page (M keeps a person, N asks why not) only when a person meant it as a key: no cell, field or menu
   holds the focus, and it does not stand in typed words. Words are known by a character that is no key on any page (the F of
   "From"): what follows it without a pause belongs to it. Two keys in a row (J then K, G then H) both act, however fast. Words
   typed on a cell that cannot be changed hold the letters that judge until Escape or a press elsewhere. */

type Key = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "timeStamp">;
const printable = (e: Key) => e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey;

/* the characters that are a key on some page */
const KEYS = "abcdeghijkmnprstuxyz123456789/?[";
const PAUSE = 500;

/* the last printable key pressed, and whether it stands in typed words */
const NONE = { key: "", at: -1e9, words: false };
let last = NONE,
  held = false;

/** words typed went nowhere: the letters that judge stay still */
export const hold = () => {
  held = true;
};
export const isHeld = () => held;

export function pressed(e: Key) {
  if (e.key === "Escape") held = false;
  if (!printable(e)) return;
  const follows = !!last.key && e.timeStamp - last.at < PAUSE;
  last = { key: e.key.toLowerCase(), at: e.timeStamp, words: follows && (last.words || !KEYS.includes(last.key)) };
}
export function elsewhere() {
  held = false;
  last = NONE;
}

/** what holds the focus and takes letters for itself */
const TAKES = "input,textarea,select,[contenteditable=true],[role=menu],.ms-pop,.mt-edit,dialog[open],[data-mt-grid]";

/** whether this key may act as a key; `focus` is what holds the focus */
export function mayAct(e: Key, focus: Element | null = document.activeElement) {
  if (!printable(e)) return true;
  const k = e.key.toLowerCase();
  if (held && "ymnjksx".includes(k)) return false;
  if (last.words) return false;
  const holder = focus?.closest(TAKES);
  if (!holder) return true;
  /* a table holds the letters while one of its cells is chosen */
  return holder.matches("[data-mt-grid]") && !holder.querySelector("td[data-act]");
}

/* before every other listener of the page: this file is read at its start */
if (typeof addEventListener === "function") {
  addEventListener("keydown", pressed, true);
  addEventListener("pointerdown", elsewhere, true);
}

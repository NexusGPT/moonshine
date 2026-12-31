/* The mark of the keyboard: <html data-keys> while a person moves with Tab or the arrows. The first press of a pointer or a typed
   letter takes it away. rings.css shows a ring only under it. */
const MOVES = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export function markKeys(root: HTMLElement = document.documentElement) {
  document.addEventListener(
    "keydown",
    e => {
      if (MOVES.has(e.key)) root.dataset.keys = "";
      else if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey) delete root.dataset.keys;
    },
    true
  );
  document.addEventListener("pointerdown", () => delete root.dataset.keys, true);
}

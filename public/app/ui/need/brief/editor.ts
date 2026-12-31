/* The job text as lines of an editable box, one element each, so that an empty line stands as a small gap. The browser keeps the typing,
   the undo and the selection; here is only how the lines are written in and read back. */

export function writeLines(box: HTMLElement, text: string) {
  box.replaceChildren(
    ...(text ? text.split("\n") : []).map(line => {
      const el = document.createElement("div");
      el.append(line || document.createElement("br"));
      return el;
    })
  );
}

/* a line break inside an element is one; the break that only holds an empty line open is none */
function inside(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node.nodeName === "BR") return node.nextSibling ? "\n" : "";
  return [...node.childNodes].map(inside).join("");
}

export function readLines(box: HTMLElement) {
  const lines: string[] = [];
  let loose = false;
  for (const node of box.childNodes) {
    const block = node.nodeName === "DIV" || node.nodeName === "P";
    if (block || !loose) lines.push(inside(node));
    else lines[lines.length - 1] += inside(node);
    loose = !block;
  }
  return lines.join("\n");
}

/** the range of the characters from..to of the text readLines gives, or null when the box does not hold them on one line */
export function rangeOf(box: HTMLElement, from: number, to: number): Range | null {
  let at = 0;
  for (const line of box.childNodes) {
    const length = inside(line).length;
    if (from >= at && to <= at + length) {
      const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT),
        range = document.createRange();
      let seen = at,
        started = false;
      for (let t: Node | null = line.nodeType === Node.TEXT_NODE ? line : walk.nextNode(); t; t = walk.nextNode()) {
        const end = seen + (t.textContent?.length ?? 0);
        if (!started && from < end) {
          range.setStart(t, from - seen);
          started = true;
        }
        if (started && to <= end) {
          range.setEnd(t, to - seen);
          return range;
        }
        seen = end;
      }
      return null;
    }
    at += length + 1;
  }
  return null;
}

/* Typing in the document: Enter, Backspace and the arrows between blocks, the marks that turn a line into a list or a title, paste, and
   a place to write under the last block. */
import type { DocBlock } from "../types.ts";
import { ancestor, caretOf, caretRect, closest, hold, MDS, mdLine, setCaret, uid } from "./helpers.ts";
import { type Ed, FIXED, TEXTT } from "./types.ts";

export function typing(E: Ed) {
  const {
    d,
    list,
    card,
    rows,
    ro,
    on,
    touch,
    byId,
    idx,
    build,
    renumber,
    sync,
    reveal,
    focusBlock,
    textRows,
    insertAt,
    after,
    turn,
    del,
    ensureTextAfter,
    plainOf
  } = E;
  /* ----- typing, keys, paste ----- */
  on(list, "input", e => {
    const t = closest(e, ".ned-t");
    if (!t || !list.contains(t)) return;
    const row = ancestor(t, ".ned-b"),
      b = byId(row.dataset.id);
    if (!b) return;
    const x = b.t === "job" ? plainOf(t) : t.textContent;
    b.x = x;
    t.classList.toggle("ned-empty", !x);
    touch();
    if (b.t === "p") {
      if (x === "---") {
        b.t = "div";
        b.x = "";
        replaceRow(b);
        const nx = ensureTextAfter(b.id);
        focusBlock(nx.id);
        return;
      }
      for (const [re, tt] of MDS)
        if (re.test(x)) {
          t.textContent = "";
          b.x = "";
          t.classList.add("ned-empty");
          turn(b, tt);
          setCaret(t, 0);
          return;
        }
    }
    E.slashCheck(t, b);
  });
  function replaceRow(b: DocBlock) {
    const old = rows.get(b.id),
      r = build(b);
    rows.set(b.id, r);
    if (old) old.replaceWith(r);
    r.classList.add("ned-in");
    r.addEventListener("animationend", () => r.classList.remove("ned-in"), { once: true });
    renumber();
    touch();
  }
  on(list, "keydown", e => {
    const t = closest(e, ".ned-t");
    if (!t) return;
    const row = ancestor(t, ".ned-b"),
      b = byId(row.dataset.id);
    if (!b) return;
    if (E.menuKey(e, t, b)) return;
    const mod = e.metaKey || e.ctrlKey || e.altKey;
    if ((e.key === "End" || e.key === "Home") && !mod && !e.isComposing) {
      e.preventDefault();
      const sel = getSelection(),
        dir = e.key === "End" ? "forward" : "backward";
      try {
        sel?.modify(e.shiftKey ? "extend" : "move", dir, "lineboundary");
      } catch (_er) {
        if (!e.shiftKey) setCaret(t, e.key === "Home" ? 0 : null);
      }
      reveal(t);
      return;
    }
    if (b.t === "job") {
      if (e.key === "ArrowDown" && !mod && atEdge(t, 1)) {
        e.preventDefault();
        nextText(b, 1);
      }
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !mod && !e.isComposing) {
      e.preventDefault();
      split(b, t);
    } else if (e.key === "Backspace" && !mod && collapsed() && caretOf(t) === 0) {
      e.preventDefault();
      back(b, t);
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !mod && !e.shiftKey && collapsed()) {
      const dir = e.key === "ArrowUp" ? -1 : 1;
      if (atEdge(t, dir)) {
        e.preventDefault();
        nextText(b, dir);
      }
    }
  });
  const collapsed = () => {
    const s = getSelection();
    return !s?.rangeCount || s.isCollapsed;
  };
  function atEdge(t: HTMLElement, dir: number) {
    const off = caretOf(t),
      len = t.textContent.length;
    if (off == null) return false;
    if (dir < 0 && off === 0) return true;
    if (dir > 0 && off === len) return true;
    const cr = caretRect(t),
      tr = t.getBoundingClientRect();
    return dir < 0 ? cr.top - tr.top < 6 : tr.bottom - cr.bottom < 6;
  }
  function nextText(b: DocBlock, dir: number) {
    const tl = textRows(),
      i = tl.indexOf(b) + dir,
      n = tl[i];
    if (n) focusBlock(n.id, dir < 0 ? "end" : "start");
  }
  function split(b: DocBlock, t: HTMLElement) {
    if (!collapsed()) document.execCommand("delete");
    const off = caretOf(t) ?? (t.textContent || "").length,
      x = t.textContent,
      head = x.slice(0, off),
      tail = x.slice(off);
    if ((b.t === "ul" || b.t === "ol" || b.t === "todo") && !x) {
      t.textContent = "";
      turn(b, "p");
      return;
    }
    const same = b.t === "ul" || b.t === "ol" || b.t === "todo" ? b.t : "p",
      nb: DocBlock = { id: uid(), t: same, x: tail };
    if (same === "todo") nb.c = false;
    t.textContent = head;
    b.x = head;
    t.classList.toggle("ned-empty", !head);
    after(b.id, nb, { focus: true, pos: "start" });
  }
  function back(b: DocBlock, _t: HTMLElement) {
    if (b.t !== "p") {
      turn(b, "p");
      return;
    }
    const tl = d.blocks,
      i = idx(b.id),
      pv = tl[i - 1];
    if (!pv) return;
    if (TEXTT[pv.t] || pv.t === "job") {
      const pvRow = rows.get(pv.id);
      if (!pvRow) return;
      const pr = hold(pvRow, ".ned-t"),
        len = (pr.textContent || "").length;
      pr.textContent += b.x;
      pv.x = pr.textContent;
      pr.classList.toggle("ned-empty", !pv.x);
      del(b.id);
      pr.focus();
      setCaret(pr, len);
    } else if (!b.x && pv.t === "div") {
      del(pv.id);
    }
  }
  on(list, "click", e => {
    const ck = closest(e, "[data-ned-ck]");
    if (!ck || ro) return;
    const b = byId(ancestor(ck, ".ned-b").dataset.id);
    if (!b) return;
    b.c = !b.c;
    ck.classList.toggle("on", b.c);
    ck.setAttribute("aria-checked", String(b.c));
    ancestor(ck, ".ned-b").classList.toggle("done", b.c);
    touch();
  });
  on(list, "keydown", e => {
    const ck = closest(e, "[data-ned-ck]");
    if (ck && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      ck.click();
    }
  });
  on(list, "focusin", e => {
    const t = closest(e, ".ned-t");
    if (t) ancestor(t, ".ned-b").classList.add("focus");
  });
  on(list, "focusout", e => {
    const t = closest(e, ".ned-t");
    if (t) ancestor(t, ".ned-b").classList.remove("focus");
  });
  on(list, "paste", e => {
    const t = closest(e, ".ned-t");
    if (!t) return;
    const cd = e.clipboardData;
    if (!cd) return;
    if (cd.files?.length) {
      e.preventDefault();
      const row = ancestor(t, ".ned-b");
      E.addFiles([...cd.files], row.dataset.id);
      return;
    }
    const text = cd.getData("text/plain");
    if (text == null) return;
    e.preventDefault();
    const row = ancestor(t, ".ned-b"),
      b = byId(row.dataset.id),
      lines = text.replace(/\r/g, "").split("\n");
    if (!b) return;
    if (lines.length === 1 || b.t === "job") {
      document.execCommand("insertText", false, text);
      return;
    }
    const off = caretOf(t) ?? (t.textContent || "").length,
      x = t.textContent,
      head = x.slice(0, off),
      tail = x.slice(off),
      first = lines.shift() ?? "";
    let f0 = first;
    if (b.t === "p" && !head) {
      const m0 = mdLine(first);
      if (m0.t !== "p") {
        turn(b, m0.t);
        f0 = m0.x;
      }
    }
    t.textContent = head + f0;
    b.x = t.textContent;
    t.classList.toggle("ned-empty", !b.x);
    let ref = b.id;
    const last = lines.length - 1;
    lines
      .filter((l, i) => l !== "" || i === last)
      .forEach((l, i, arr) => {
        const m = mdLine(l),
          nb: DocBlock = { id: uid(), t: m.t, x: m.x + (i === arr.length - 1 ? tail : "") };
        if (nb.t === "todo") nb.c = false;
        d.blocks.splice(idx(ref) + 1, 0, nb);
        ref = nb.id;
      });
    sync(true);
    touch();
    focusBlock(ref, "end");
  });
  /* the empty space under the last block gives a place to write */
  on(card, "click", e => {
    if (
      ro ||
      !(
        e.target === card ||
        e.target === list ||
        (e.target instanceof Element && e.target.classList.contains("ned-tail"))
      )
    )
      return;
    /* the line for free writing sits where the drawing puts the writing: under the job text (after the free blocks that already follow it), before Criteria and Notes */
    let at = d.blocks.findIndex(x => x.t === "job") + 1;
    while (at < d.blocks.length && !FIXED[d.blocks[at].t]) at++;
    const run = d.blocks.slice(Math.max(0, d.blocks.findIndex(x => x.t === "job") + 1), at),
      empty = run.find(x => x.t === "p" && !x.x);
    if (empty) return focusBlock(empty.id);
    const b = { id: uid(), t: "p", x: "" };
    insertAt(at, b, { focus: true });
  });
}

/* The lines of the document on the page: one element for each block, built, placed, moved in and taken out. */
import { AppStore } from "../../store.ts";
import { bytesC } from "../bytes.ts";
import { chunkKey } from "../keys.ts";
import type { DocBlock } from "../types.ts";
import { hold, ic, REDUCED, setCaret, uid } from "./helpers.ts";
import { FIXED, type Frame, type Later, type Lines, TEXTT } from "./types.ts";

export function lines(E: Frame & Later): Lines {
  const { d, list, rows, ro, id, touch } = E;
  const byId = (i: string | undefined) => d.blocks.find(b => b.id === i);
  const fileOf = (fid: string | undefined) => d.files.find(f => f.id === fid);
  const bRows = () => [...list.querySelectorAll(":scope > .ned-b:not(.ned-out)")].filter(n => n instanceof HTMLElement);
  /* ----- the blocks ----- */
  const editable = (t: HTMLElement) => {
    t.setAttribute("contenteditable", ro ? "false" : "plaintext-only");
    if (!ro && t.contentEditable !== "plaintext-only") t.setAttribute("contenteditable", "true");
    t.setAttribute("spellcheck", "true");
    t.setAttribute("role", "textbox");
    t.setAttribute("aria-multiline", "true");
  };
  /* Chrome puts a pasted or typed line break of a contenteditable in a div (an empty line
       is <div><br></div>) or a br; textContent drops them, so "Profil ideal" and the next line ran together. Each div starts a new line, a br is a line break
       unless it only holds an empty div open. */
  function plainOf(el: Element) {
    const lines: string[] = [];
    let cur: string | null = null;
    const divLines: (dv: Node) => string[] = (dv: Node) => {
      if (dv.childNodes.length === 1 && dv.firstChild?.nodeName === "BR") return [""];
      const ls = [""];
      dv.childNodes.forEach(c => {
        if (c.nodeName === "BR") ls.push("");
        else if (c.nodeName === "DIV" || c.nodeName === "P") {
          const sub = divLines(c);
          if (ls[ls.length - 1] === "") ls.pop();
          ls.push(...sub, "");
        } else ls[ls.length - 1] += c.textContent ?? "";
      });
      if (ls.length > 1 && ls[ls.length - 1] === "") ls.pop();
      return ls;
    };
    for (const c of el.childNodes) {
      if (c.nodeName === "BR") {
        lines.push(cur || "");
        cur = "";
      } else if (c.nodeName === "DIV" || c.nodeName === "P") {
        if (cur !== null) lines.push(cur);
        cur = null;
        lines.push(...divLines(c));
      } else cur = (cur || "") + (c.textContent ?? "");
    }
    if (cur !== null && (cur !== "" || !lines.length)) lines.push(cur);
    return lines.join("\n");
  }
  function mkText(b: DocBlock) {
    const t = document.createElement("div");
    t.className = "ned-t";
    t.dataset.nedT = "";
    editable(t);
    t.textContent = b.x || "";
    if (!b.x) t.classList.add("ned-empty");
    return t;
  }
  function setMarker(row: Element, b: DocBlock) {
    let m = row.querySelector(".ned-mk");
    const need = b.t === "ul" || b.t === "ol" || b.t === "todo" || b.t === "quote";
    if (!need) {
      if (m) m.remove();
      return;
    }
    if (!m) {
      m = document.createElement("span");
      m.className = "ned-mk";
      hold(row, ".ned-bc").insertBefore(m, row.querySelector(".ned-t"));
    }
    if (b.t === "todo") {
      m.innerHTML = `<button class="ned-ck${b.c ? " on" : ""}" data-ned-ck role="checkbox" aria-checked="${!!b.c}" aria-label="Done" tabindex="0">${ic("check")}</button>`;
    } else {
      m.innerHTML = "";
      m.textContent = b.t === "ul" ? "•" : b.t === "quote" ? "“" : "";
    }
  }
  function build(b: DocBlock) {
    const r = document.createElement("div");
    r.className = "ned-b";
    r.dataset.id = b.id;
    r.dataset.t = b.t;
    r.innerHTML = `${ro ? "" : `<button class="ned-grip" data-ned-grip tabindex="-1" aria-label="Drag to move, click for the menu">${ic("grip")}</button>`}<div class="ned-bc"></div>`;
    const c = hold(r, ".ned-bc");
    if (b.t === "job") {
      const t = mkText(b);
      t.classList.add("ned-job");
      t.dataset.sJd = "";
      t.setAttribute("aria-label", "Job description");
      t.dataset.ph = ro ? "No job description" : "Describe the job, or type / for blocks";
      c.appendChild(t);
    } else if (TEXTT[b.t]) {
      c.appendChild(mkText(b));
      setMarker(r, b);
      if (b.t === "todo" && b.c) r.classList.add("done");
    } else if (b.t === "div") c.innerHTML = `<hr class="ned-hr">`;
    else if (b.t === "file") E.fillFile(r, b);
    else if (b.t === "rec") E.fillRec(r, b);
    return r;
  }
  function renumber() {
    let n = 0;
    bRows().forEach(r => {
      const b = byId(r.dataset.id);
      if (b && b.t === "ol") {
        n++;
        const m = r.querySelector(".ned-mk");
        if (m && m.textContent !== `${n}.`) m.textContent = `${n}.`;
      } else n = 0;
    });
  }
  function sync(animate?: boolean) {
    let prev: HTMLElement | null = null;
    for (const b of d.blocks) {
      if (b.t === "crit" || b.t === "notes") continue; /* their own tabs show them */
      let r = rows.get(b.id),
        fresh = false;
      if (!r) {
        r = build(b);
        rows.set(b.id, r);
        fresh = true;
      }
      let want: ChildNode | null = prev ? prev.nextSibling : list.firstChild;
      while (want instanceof Element && want.classList.contains("ned-out")) want = want.nextSibling;
      if (r !== want) list.insertBefore(r, want);
      if (fresh && animate) {
        r.classList.add("ned-in");
        r.addEventListener("animationend", () => r.classList.remove("ned-in"), { once: true });
      }
      prev = r;
    }
    renumber();
  }
  function removeRow(bid: string) {
    const r = rows.get(bid);
    rows.delete(bid);
    if (!r) return;
    if (REDUCED()) return r.remove();
    r.classList.add("ned-out");
    r.addEventListener("animationend", () => r.remove(), { once: true });
    setTimeout(() => r.remove(), 220);
  }
  const idx = (bid: string) => d.blocks.findIndex(b => b.id === bid);
  /* A focus does not scroll by itself; when the line would leave the view, or sit under a top bar
       that stays in place, the scroll box moves by the smallest amount that brings it back (8 px clear of the bar and of the bottom edge). */
  function reveal(el: HTMLElement | null) {
    if (!el?.getBoundingClientRect) return;
    let sc: Element | null = el.parentElement;
    while (
      sc &&
      sc !== document.body &&
      !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight + 1)
    )
      sc = sc.parentElement;
    if (!sc || sc === document.body) sc = document.scrollingElement;
    if (!sc) return;
    const box = sc === document.scrollingElement ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect();
    const bar = [...document.querySelectorAll("header, #top")]
      .filter(h => {
        const s = getComputedStyle(h),
          b = h.getBoundingClientRect();
        return (
          (s.position === "sticky" || s.position === "fixed") &&
          b.top <= box.top + 1 &&
          b.bottom > box.top &&
          b.height < 140 &&
          b.width > 300
        );
      })
      .reduce((a, h) => Math.max(a, h.getBoundingClientRect().bottom), box.top);
    const sel = getSelection(),
      cr = sel?.rangeCount && el.contains(sel.anchorNode) ? sel.getRangeAt(0).getBoundingClientRect() : null,
      r = cr?.height ? cr : el.getBoundingClientRect(),
      lo = bar + 8,
      hi = box.bottom - 8;
    if (r.top < lo) sc.scrollTop -= Math.ceil(lo - r.top);
    else if (r.bottom > hi) sc.scrollTop += Math.ceil(r.bottom - hi);
  }
  function focusBlock(bid: string, pos?: "start" | "end" | number | null) {
    const r = rows.get(bid);
    if (!r) return;
    const t: HTMLElement | null = r.querySelector(".ned-t,[data-ned-first]");
    if (!t) return;
    t.focus({ preventScroll: true });
    requestAnimationFrame(() => reveal(t));
    if (t.isContentEditable) setCaret(t, pos === "start" ? 0 : pos === "end" || pos == null ? null : pos);
  }
  const textRows = () => d.blocks.filter(b => TEXTT[b.t] || b.t === "job");
  function insertAt(i: number, b: DocBlock, o?: { focus?: boolean; pos?: "start" | "end" | number | null }) {
    d.blocks.splice(i, 0, b);
    sync(true);
    touch();
    if (o?.focus) focusBlock(b.id, o.pos || "start");
    return b;
  }
  const after = (bid: string, b: DocBlock, o?: { focus?: boolean; pos?: "start" | "end" | number | null }) =>
    insertAt(idx(bid) + 1, b, o);
  function turn(b: DocBlock, t: string) {
    b.t = t;
    if (t === "todo") b.c = !!b.c;
    const r = rows.get(b.id);
    if (!r) return;
    r.dataset.t = t;
    r.classList.toggle("done", t === "todo" && !!b.c);
    setMarker(r, b);
    renumber();
    touch();
  }
  function del(bid: string) {
    const b = byId(bid);
    if (!b || FIXED[b.t]) return;
    const i = idx(bid);
    d.blocks.splice(i, 1);
    if (b.t === "file" && b.fid) dropFile(b.fid);
    removeRow(bid);
    renumber();
    touch();
    return i;
  }
  function dropFile(fid: string) {
    if (d.blocks.some(x => x.t === "file" && x.fid === fid)) return;
    const f = fileOf(fid);
    if (!f) return;
    d.files.splice(d.files.indexOf(f), 1);
    bytesC.delete(fid);
    if (AppStore && f.n) for (let k = 0; k < f.n; k++) AppStore.set(chunkKey(id, fid, k), null, 1);
  }
  function ensureTextAfter(bid: string) {
    const i = idx(bid),
      nx = d.blocks[i + 1];
    if (nx && TEXTT[nx.t]) return nx;
    return after(bid, { id: uid(), t: "p", x: "" });
  }
  return {
    byId,
    fileOf,
    bRows,
    plainOf,
    build,
    setMarker,
    renumber,
    sync,
    removeRow,
    idx,
    reveal,
    focusBlock,
    textRows,
    insertAt,
    after,
    turn,
    del,
    ensureTextAfter
  };
}

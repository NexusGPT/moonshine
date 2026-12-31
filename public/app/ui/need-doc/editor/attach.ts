/* Files and recordings in the document: added by "/", by a drop or by paste, opened in the app's viewer. */
import { AppStore } from "../../store.ts";
import { b64, bytesC } from "../bytes.ts";
import { chunkKey } from "../keys.ts";
import { fmtSize, KIND, kindOf } from "../kinds.ts";
import { noteBook } from "../notes.ts";
import type { DocAction, DocBlock } from "../types.ts";
import { ancestor, closest, closestIn, el$, esc, fi, hold, ic, must, uid } from "./helpers.ts";
import type { Ed } from "./types.ts";

const MAXB = 5 * 1024 * 1024,
  CHUNK = 600000;

export function attach(E: Ed, openFile: (fid: string) => void) {
  const { d, list, card, wrap, root, notices, rows, ro, id, on, touch, byId, fileOf, bRows, idx, sync, removeRow } = E;
  let adding: { after: string | null; replace: string | null } | null = null;
  /* ----- files: by drop, by "/File", by paste ----- */
  const picker = document.createElement("input");
  picker.type = "file";
  picker.multiple = true;
  picker.className = "ned-pick";
  picker.setAttribute("aria-hidden", "true");
  picker.tabIndex = -1;
  root.appendChild(picker);
  picker.addEventListener("change", () => {
    const fs = [...(picker.files || [])],
      at = adding;
    picker.value = "";
    adding = null;
    if (fs.length) addFiles(fs, at?.after, at?.replace);
  });
  function pickFile(afterId: string | null, replaceId: string | null) {
    adding = { after: afterId, replace: replaceId };
    picker.click();
  }
  const hasFiles = (e: DragEvent) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  let dz = 0;
  on(wrap, "dragenter", e => {
    if (ro || !hasFiles(e)) return;
    dz++;
    card.classList.add("ned-dzon");
  });
  on(wrap, "dragover", e => {
    if (ro || !hasFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });
  on(wrap, "dragleave", e => {
    if (!hasFiles(e)) return;
    dz = Math.max(0, dz - 1);
    if (!dz) card.classList.remove("ned-dzon");
  });
  on(wrap, "drop", e => {
    if (ro || !hasFiles(e)) return;
    e.preventDefault();
    dz = 0;
    card.classList.remove("ned-dzon");
    const rs = bRows();
    let at = null;
    for (const r of rs) {
      const q = r.getBoundingClientRect();
      if (q.top + q.height / 2 < e.clientY) at = r.dataset.id;
    }
    addFiles([...(e.dataTransfer?.files || [])], at || d.blocks[0]?.id);
  });
  function notice(msg: string) {
    const n = el$(
      `<div class="ned-notice" role="alert"><span class="ni">${ic("file")}</span><span class="nt">${esc(msg)}</span><button class="ned-x" aria-label="Dismiss">${ic("x")}</button></div>`
    );
    notices.appendChild(n);
    const gone = () => {
      n.classList.add("out");
      setTimeout(() => n.remove(), 160);
    };
    hold(n, "button").onclick = gone;
    setTimeout(gone, 9000);
  }
  function addFiles(files: File[], afterId?: string | null, replaceId?: string | null) {
    let ref = afterId || (d.blocks.find(b => b.t === "job") || d.blocks[0]).id;
    files.forEach(file => {
      if (file.size > MAXB) {
        notice(
          `“${file.name}” is ${fmtSize(file.size)}. A file can be 5 MB at most in this version, so it was not added.`
        );
        return;
      }
      const f = {
        id: uid(),
        name: file.name,
        kind: kindOf(file.name, file.type),
        mime: file.type || "",
        size: file.size,
        n: 0,
        at: new Date().toISOString(),
        by: noteBook(id).me,
        ready: false
      };
      d.files.push(f);
      const nb: DocBlock = { id: uid(), t: "file", fid: f.id };
      if (replaceId && byId(replaceId)) {
        d.blocks.splice(idx(replaceId), 1, nb);
        removeRow(replaceId);
        replaceId = null;
        sync(true);
      } else {
        d.blocks.splice(idx(ref) + 1, 0, nb);
        sync(true);
      }
      ref = nb.id;
      touch();
      const row = rows.get(nb.id),
        bar: HTMLElement | null = row ? row.querySelector(".ned-prog i") : null;
      const prog = (p: number) => {
        if (bar) bar.style.transform = `scaleX(${p})`;
      };
      const fr = new FileReader();
      fr.onprogress = ev => {
        if (ev.lengthComputable) prog((ev.loaded / ev.total) * 0.8);
      };
      fr.onerror = () => {
        notice(`“${file.name}” could not be read, so it was not added.`);
        const i = d.blocks.indexOf(nb);
        if (i > -1) {
          d.blocks.splice(i, 1);
          removeRow(nb.id);
        }
        d.files.splice(d.files.indexOf(f), 1);
        touch();
      };
      fr.onload = () => {
        const res = fr.result;
        if (!(res instanceof ArrayBuffer)) return;
        const u = new Uint8Array(res);
        bytesC.set(f.id, u);
        prog(0.9);
        if (AppStore && !AppStore.off) {
          const s = b64(u);
          f.n = Math.max(1, Math.ceil(s.length / CHUNK));
          for (let k = 0; k < f.n; k++)
            AppStore.set(chunkKey(id, f.id, k), { d: s.slice(k * CHUNK, (k + 1) * CHUNK) }, 1);
        }
        f.ready = true;
        prog(1);
        setTimeout(() => {
          const r = rows.get(nb.id);
          if (r) {
            r.classList.add("ready");
            hold(r, ".ned-fm").textContent = `${KIND[f.kind]} · ${fmtSize(f.size)}`;
          }
        }, 220);
        touch();
      };
      fr.readAsArrayBuffer(file);
    });
  }
  function fillFile(r: HTMLElement, b: DocBlock) {
    const f = fileOf(b.fid) || { name: "File not found", kind: "other", size: 0, ready: true },
      c = hold(r, ".ned-bc");
    if (f.ready !== false) r.classList.add("ready");
    c.innerHTML = `<div class="ned-file" tabindex="0" role="button" data-ned-fid="${esc(b.fid)}" aria-label="Open ${esc(f.name)}">${fi(f.kind)}<span class="ned-ft"><b>${esc(f.name)}</b><small class="ned-fm">${f.ready === false ? "Adding" : `${KIND[f.kind]} · ${fmtSize(f.size)}`}</small></span><span class="ned-fo">Open${ic("chr")}</span><span class="ned-prog"><i></i></span></div>`;
  }
  on(list, "click", e => {
    const f = closest(e, "[data-ned-fid]");
    if (f) openFile(f.dataset.nedFid || "");
  });
  on(list, "keydown", e => {
    const f = closest(e, "[data-ned-fid]");
    if (f && e.target === f && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openFile(f.dataset.nedFid || "");
    }
  });
  /* ----- recordings: a link, a date, a length, the summary and the action points (filled by hand in this version) ----- */
  const _isMediaLink = (l: string | null | undefined) =>
    /\.(mp3|wav|m4a|ogg|aac|mp4|webm|mov)(\?|#|$)/i.test(l || "") || /^blob:/.test(l || "");
  function recHTML(b: DocBlock) {
    const has = !!b.link,
      sync0 = b.source === "nexus-recorder",
      RO = sync0 ? " readonly" : "";
    if (!has)
      return `<div class="ned-rec ask"><span class="ned-fi k-audio">${ic("mic")}</span><div class="ned-rl"><b>Recording</b><input class="ned-in" data-ned-link data-ned-first placeholder="Paste the link to the meeting recording, then press Enter" aria-label="Link to the meeting recording" value=""></div></div>`;
    return `<div class="ned-rec"><div class="ned-rh"><span class="ned-fi k-audio">${ic("mic")}</span><div class="ned-rt"><input class="ned-in ttl" data-ned-f="title" value="${esc(b.title)}" placeholder="Title of the meeting" aria-label="Title"${RO}>${sync0 ? `<span class="ned-tag">From the meeting recorder</span>` : ""}<small><a class="ned-lk" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">${esc((b.link || "").replace(/^https?:\/\//, "").slice(0, 60))}</a></small></div><button class="ned-btn sm" data-ned-playrec>${ic("play")}Play</button></div>
        <div class="ned-rm"><label>Date<input class="ned-in" data-ned-f="startedAt" value="${esc(b.startedAt)}" placeholder="2 December"${RO}></label><label>Length in minutes<input class="ned-in" data-ned-f="durMin" value="${b.durationSec ? Math.round(b.durationSec / 60) : ""}" placeholder="25"${RO}></label></div>
        <label class="ned-rs">Summary<textarea class="ned-in" rows="2" data-ned-f="summary" placeholder="What was said, in a few lines"${RO}>${esc(b.summary)}</textarea></label>
        <div class="ned-ap"><span class="ned-lab">Action points</span>${(b.actions || []).map(t => recTodo(t)).join("")}${sync0 ? "" : `<button class="ned-btn ghost sm" data-ned-addap>${ic("plus")}Add an action point</button>`}</div></div>`;
  }
  let recRO = false;
  const recTodo = (t: DocAction) =>
    `<div class="ned-td${t.done ? " done" : ""}" data-tid="${esc(t.id)}"><button class="ned-ck${t.done ? " on" : ""}" data-ned-tck role="checkbox" aria-checked="${!!t.done}" aria-label="Done">${ic("check")}</button><input class="ned-in bare" data-ned-tx value="${esc(t.text)}" placeholder="Action point" aria-label="Action point"${recRO ? " readonly" : ""}></div>`;
  function fillRec(r: HTMLElement, b: DocBlock) {
    recRO = b.source === "nexus-recorder";
    hold(r, ".ned-bc").innerHTML = recHTML(b);
  }
  function redrawRec(bid: string) {
    const r = rows.get(bid),
      b = byId(bid);
    if (r && b) {
      fillRec(r, b);
    }
  }
  on(list, "keydown", e => {
    const i = closestIn(e, "[data-ned-link]");
    if (i && e.key === "Enter") {
      e.preventDefault();
      const b = byId(ancestor(i, ".ned-b").dataset.id),
        v = i.value.trim();
      if (!v || !b) return;
      b.link = v;
      b.actions = b.actions || [];
      b.source = b.source || "manual";
      touch();
      redrawRec(b.id);
      const r = rows.get(b.id),
        t: HTMLElement | null = r ? r.querySelector('[data-ned-f="title"]') : null;
      if (t) t.focus();
    }
  });
  on(list, "input", e => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) return;
    const row: HTMLElement | null = t.closest(".ned-b");
    if (!row) return;
    const b = byId(row.dataset.id);
    if (b?.t !== "rec") return;
    if (t.dataset.nedF) {
      if (b.source === "nexus-recorder") return;
      if (t.dataset.nedF === "durMin") b.durationSec = Math.max(0, Math.round((+t.value || 0) * 60));
      else {
        const k = t.dataset.nedF;
        if (k === "title" || k === "startedAt" || k === "summary") b[k] = t.value;
      }
      touch();
    } else if (t.matches("[data-ned-tx]")) {
      const td = (b.actions || []).find(x => x.id === ancestor(t, ".ned-td").dataset.tid);
      if (td) {
        td.text = t.value;
        touch();
      }
    }
  });
  on(list, "click", e => {
    const row = closest(e, ".ned-b");
    if (!row) return;
    const b = byId(row.dataset.id);
    if (b?.t !== "rec") return;
    if (closest(e, "[data-ned-tck]")) {
      const td = (b.actions || []).find(x => x.id === must(e, ".ned-td").dataset.tid);
      if (td) {
        td.done = !td.done;
        const n = must(e, ".ned-td");
        n.classList.toggle("done", td.done);
        const k = hold(n, ".ned-ck");
        k.classList.toggle("on", td.done);
        k.setAttribute("aria-checked", String(td.done));
        touch();
      }
    } else if (closest(e, "[data-ned-addap]")) {
      const td = { id: uid(), text: "", done: false };
      if (!b.actions) b.actions = [];
      b.actions.push(td);
      const bt = must(e, "[data-ned-addap]");
      bt.insertAdjacentHTML("beforebegin", recTodo(td));
      const added = bt.previousElementSibling;
      if (added) hold(added, "input").focus();
      touch();
    } else if (closest(e, "[data-ned-playrec]")) window.open(b.link, "_blank", "noopener,noreferrer");
  });
  on(list, "keydown", e => {
    const i = closestIn(e, "[data-ned-tx]");
    if (i && e.key === "Enter") {
      e.preventDefault();
      hold(ancestor(i, ".ned-ap"), "[data-ned-addap]").click();
    }
  });
  return { addFiles, pickFile, fillFile, fillRec };
}

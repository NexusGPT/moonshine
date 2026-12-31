/* The page of a report: one document, made of what is on screen, that prints on A4. Words in, a page out; no screen here. */

export type Report = {
  logo: string;
  title: string;
  /** the view, its filters and how many lines: one small line */
  said: string;
  date: string;
  figures: { name: string; value: string }[];
  chart: { name: string; bars: { label: string; n: number }[] } | null;
  head: string[];
  /** the columns that hold numbers stand right */
  right: boolean[];
  groups: { name: string; lines: string[][] }[];
};
export type Look = { landscape: boolean; chart: boolean };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const BLUES = ["#2f5cf2", "#5b7ff5", "#85a0f8", "#a9bdfa", "#c7d5fc"];

const chartOf = (c: NonNullable<Report["chart"]>) => {
  const most = Math.max(1, ...c.bars.map(b => b.n));
  return `<section class="chart"><h2>${esc(c.name)}</h2>${c.bars
    .map(
      (b, i) =>
        `<div class="bar"><span>${esc(b.label || "Not set")}</span><i><b style="width:${Math.max(0.6, (b.n / most) * 100)}%;background:${BLUES[i % BLUES.length]}"></b></i><em>${b.n.toLocaleString("en-GB")}</em></div>`
    )
    .join("")}</section>`;
};

const css = (look: Look) => `
@page { size: A4 ${look.landscape ? "landscape" : "portrait"}; margin: 12mm 12mm 14mm;
  @bottom-right { content: counter(page) " / " counter(pages); font: 8pt Inter, system-ui, sans-serif; color: #8b95a8 } }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact }
html { background: #fff }
body { margin: 0; font: 400 8.5pt/1.4 Inter, system-ui, sans-serif; color: #1b2333; font-variant-numeric: tabular-nums }
@media screen { body { padding: 12mm; max-width: ${look.landscape ? "297mm" : "210mm"}; margin: 0 auto } }
header { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding-bottom: 9px; border-bottom: 1px solid #e6eaf2 }
header svg { height: 15px; width: auto; display: block; margin-bottom: 10px }
h1 { margin: 0; font-size: 18pt; font-weight: 560; letter-spacing: -.02em; line-height: 1.15 }
header p { margin: 3px 0 0; color: #6d778a }
header time { color: #6d778a; white-space: nowrap }
.figures { display: flex; margin: 12px 0 0 }
.figures div { flex: 1; padding: 0 14px; border-left: 1px solid #e6eaf2 }
.figures div:first-child { padding-left: 0; border-left: 0 }
.figures small { display: block; color: #6d778a }
.figures b { font-size: 17pt; font-weight: 520; letter-spacing: -.02em }
.chart { margin: 16px 0 0; break-inside: avoid }
h2 { margin: 0 0 6px; font-size: 9pt; font-weight: 560 }
.bar { display: grid; grid-template-columns: 34mm 1fr 12mm; align-items: center; gap: 8px; height: 17px }
.bar span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: #4c5667 }
.bar i { height: 8px; border-radius: 4px; background: #eef2fb; overflow: hidden }
.bar b { display: block; height: 100%; border-radius: 4px }
.bar em { font-style: normal; text-align: right }
table { width: 100%; margin-top: 16px; border-collapse: collapse }
thead { display: table-header-group }
th { text-align: left; font-weight: 500; color: #6d778a; padding: 0 6px 5px; border-bottom: 1px solid #cfd6e4 }
td { padding: 4.5px 6px; border-bottom: 1px solid #eef1f6; vertical-align: top; overflow-wrap: break-word }
th:first-child, td:first-child { padding-left: 0; font-weight: 520 }
th:first-child { font-weight: 500 }
.r { text-align: right }
tr { break-inside: avoid }
tr.group { break-after: avoid }
tr.group td { padding-top: 11px; font-weight: 560; color: #2347cf; border-bottom: 1px solid #cfd6e4 }
tr.group td small { font-weight: 400; color: #8b95a8; margin-left: 6px }
`;

export function reportPage(r: Report, look: Look) {
  const row = (line: string[]) =>
    `<tr>${line.map((v, i) => `<td${r.right[i] ? ' class="r"' : ""}>${esc(v)}</td>`).join("")}</tr>`;
  const body = r.groups
    .map(
      g =>
        (g.name
          ? `<tr class="group"><td colspan="${r.head.length}">${esc(g.name)}<small>${g.lines.length}</small></td></tr>`
          : "") + g.lines.map(row).join("")
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>${css(look)}</style></head><body>
<header><div>${r.logo}<h1>${esc(r.title)}</h1><p>${esc(r.said)}</p></div><time>${esc(r.date)}</time></header>
<div class="figures">${r.figures.map(f => `<div><small>${esc(f.name)}</small><b>${esc(f.value)}</b></div>`).join("")}</div>
${look.chart && r.chart ? chartOf(r.chart) : ""}
<table><thead><tr>${r.head.map((h, i) => `<th${r.right[i] ? ' class="r"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>
</body></html>`;
}

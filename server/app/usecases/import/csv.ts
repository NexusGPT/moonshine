/* The lines of a CSV file, from its text. Pure: no database, no log.
   One pass over the signs. A quote opens a quoted cell only at the start of a cell; two quotes inside one are a quote; a line
   break inside one stays in the cell; CRLF, LF and CR end a line; a line with nothing in it is skipped. Cells are lists by place,
   never an object keyed by a heading. The headings are the first of the first lines where two or more are known (columns.ts): what stands
   above them is a title or a note. With none known, they are the first line, unless it holds an address: then the file has no headings.
   A line is broken, and only that line, when a quote it opens is never closed, or closes on a later line and in the middle of
   words: reading goes on from the line after it. A later quote then closes at once, so the text is not read again and again. */

import { MAX_COLUMNS } from "../../../../src/contracts/import.ts";
import { handleIn, isKnownHeading, mailsOf } from "./columns.ts";

/** One line of the file, with the number of the line it starts on. */
export type Line = { line: number; cells: string[]; broken: boolean };

const SEPARATORS = [",", ";", "\t"];
/** The lines that say which separator the file has, and where its headings stand. */
const FIRST = 10;

/** The place after the line end that starts at `i`. */
const next = (text: string, i: number) => (text[i] === "\r" && text[i + 1] === "\n" ? i + 2 : i + 1);
const isEnd = (c: string) => c === "\n" || c === "\r";
/** The start of the line after the one that holds `i`. */
function lineAfter(text: string, i: number) {
  while (i < text.length && !isEnd(text[i])) i++;
  return i < text.length ? next(text, i) : i;
}

/** The lines of the text from `from`, `max` at most. `ended`: the last one has its line end. */
function linesFrom(text: string, separator: string, from: number, firstLine: number, max: number) {
  const lines: Line[] = [];
  let i = from,
    line = firstLine,
    ended = true;
  while (i < text.length && lines.length < max) {
    const start = i,
      startLine = line,
      cells: string[] = [];
    let broken = false;
    ended = false;
    for (;;) {
      let cell = "";
      if (text[i] === '"') {
        const opened = line;
        let closed = false,
          piece = ++i;
        while (i < text.length) {
          if (text[i] === '"') {
            if (text[i + 1] !== '"') {
              closed = true;
              break;
            }
            cell += text.slice(piece, i + 1);
            i += 2;
            piece = i;
          } else if (isEnd(text[i])) {
            line++;
            i = next(text, i);
          } else i++;
        }
        cell += text.slice(piece, i);
        i++;
        const after = text[i];
        broken = !closed || (line > opened && i < text.length && after !== separator && !isEnd(after));
        if (broken) break;
      }
      const open = i;
      while (i < text.length && text[i] !== separator && !isEnd(text[i])) i++;
      cells.push(cell + text.slice(open, i));
      if (text[i] !== separator || i >= text.length) break;
      i++;
    }
    if (broken) {
      i = lineAfter(text, start);
      line = startLine + 1;
    } else if (i < text.length) {
      i = next(text, i);
      line++;
      ended = true;
    }
    if (broken || cells.some(c => c.trim())) lines.push({ line: startLine, cells, broken });
  }
  return { lines, ended };
}

/** The separator that gives the same number of cells, over one, on the most of the first lines. One that does not part the
    headings is only a sign inside the values: a file of one column has none (""). */
function separatorOf(text: string) {
  let best = { separator: "", lines: 0, cells: 0 };
  for (const separator of SEPARATORS) {
    const times = new Map<number, number>(),
      { lines: first } = linesFrom(text, separator, 0, 1, FIRST);
    if (!(first[0]?.cells.length > 1)) continue;
    for (const { cells } of first) if (cells.length > 1) times.set(cells.length, (times.get(cells.length) ?? 0) + 1);
    for (const [cells, lines] of times)
      if (lines > best.lines || (lines === best.lines && cells > best.cells)) best = { separator, lines, cells };
  }
  return best.separator;
}

const filled = (cells: string[]) => cells.findLastIndex(c => c.trim()) + 1;
/** How many lines stand above the headings, and the separator that shows the most headings we know; null when no line shows two. A line
    above that is as full as it means that these are values. */
function headingsIn(text: string, separators: string[], from: number, line: number) {
  let best: { separator: string; above: number; known: number } | null = null;
  for (const separator of separators) {
    const { lines } = linesFrom(text, separator, from, line, FIRST),
      known = lines.map(l => l.cells.slice(0, MAX_COLUMNS).filter(isKnownHeading).length),
      above = known.findIndex(n => n > 1);
    if (above < 0 || lines.slice(0, above).some(l => filled(l.cells) >= filled(lines[above].cells))) continue;
    if (!best || known[above] > best.known) best = { separator, above, known: known[above] };
  }
  return best;
}

/** The headings and the lines under them, `max` lines at most and one more, so a longer file is seen to be longer. */
export function readCsv(given: string, max: number): { headings: string[]; lines: Line[] } {
  const text = given.replace(/^\uFEFF/, ""),
    /* a spreadsheet can say its separator on a first line of its own */
    said = /^sep=([^"\r\n])(?=[\r\n]|$)/i.exec(text),
    from = said ? lineAfter(text, 0) : 0,
    line = said ? 2 : 1,
    found = headingsIn(text, said ? [said[1]] : SEPARATORS, from, line),
    above = found?.above ?? 0,
    separator = found?.separator ?? said?.[1] ?? separatorOf(text),
    { lines, ended } = linesFrom(text, separator, from, line, max + 2 + above),
    rest = lines.slice(above),
    first = rest[0]?.cells ?? [],
    bare = !found && first.slice(0, MAX_COLUMNS).some(c => mailsOf(c).length > 0 || handleIn(c) !== null),
    headings = bare ? first.map(() => "") : first;
  if (!bare) rest.shift();
  rest.forEach((l, i) => {
    /* a file cut in the middle of its last line */
    const cut = !ended && i === rest.length - 1 && l.cells.length < headings.length;
    if (filled(l.cells) > headings.length || cut) l.broken = true;
  });
  return { headings, lines: rest };
}

/* The words of a note: the names it mentions, the files it names, and what is being typed after "@". No DOM, no store. */

export type Named = { name: string };
export type Piece<M, F> = { text: string; mention?: M; file?: F };

const escaped = (s: string) => s.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");

/** the longest name first, so that "Anna CV.pdf" is not read as "CV.pdf", nor a short name inside a long one */
const pattern = (names: string[]) =>
  [...new Set(names)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escaped)
    .join("|");

/** the text cut where it mentions someone ("@Name") or names a file */
export function pieces<M extends Named, F extends Named>(text: string, people: M[], files: F[]): Piece<M, F>[] {
  const at = pattern(people.map(p => p.name)),
    file = pattern(files.map(f => f.name)),
    parts = [at ? `@(?:${at})` : "", file].filter(Boolean);
  if (!parts.length) return text ? [{ text }] : [];
  return text
    .split(new RegExp(`(${parts.join("|")})`))
    .map((t, i): Piece<M, F> => {
      if (i % 2 === 0) return { text: t };
      const mention = t.startsWith("@") ? people.find(p => p.name === t.slice(1)) : undefined;
      return mention ? { text: t, mention } : { text: t, file: files.find(f => f.name === t) };
    })
    .filter(p => p.text);
}

/** what is being written after an "@" at the caret: where it starts and the letters so far; null when no name is being written */
export function asking(text: string, caret: number, names: string[]): { at: number; q: string } | null {
  const before = text.slice(0, caret),
    m = before.match(/(^|[\s(])@([^\s@]*(?: [^\s@]*)?)$/);
  if (!m) return null;
  const at = before.length - m[2].length - 1;
  return names.some(n => before.slice(at + 1).startsWith(n)) ? null : { at, q: m[2] };
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** the people one of whose words starts with the letters, without heed of case or accents */
export function matching<T extends Named>(people: T[], q: string): T[] {
  const l = plain(q);
  return l
    ? people.filter(
        p =>
          plain(p.name).startsWith(l) ||
          plain(p.name)
            .split(" ")
            .some(w => w.startsWith(l))
      )
    : people;
}

/** the mention that ends at the caret: one press of Backspace takes the whole of it */
export function mentionBefore(text: string, caret: number, names: string[]): number | null {
  const all = pattern(names);
  if (!all) return null;
  const m = text.slice(0, caret).match(new RegExp(`@(?:${all})$`));
  return m ? caret - m[0].length : null;
}

/* Quotes of one text, copied out of it letter for letter: what the AI read as a criterion and what it wrote as a search each keep the
   client's words they rest on. Used by the server and the screens. */

/** Case, runs of spaces and the form of an apostrophe or a dash do not count when quotes are compared. */
export const loose = (s: unknown) =>
  String(s ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
/** where words stand in a text, as whole words: no "C" in "C++" */
const places = (text: string, words: string) =>
  [
    ...text.matchAll(
      new RegExp(`(?<![\\p{L}\\p{N}])${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}+#])`, "gu")
    )
  ].map(m => m.index);
/** Whether two quotes rest on the same words of a text: one holds the other, or they overlap where they stand in it. */
export function sameWords(a: string, b: string, text: string) {
  const [x, y, whole] = [loose(a), loose(b), loose(text)];
  if (!x || !y) return false;
  if (places(x, y).length || places(y, x).length) return true;
  const of = places(whole, y);
  return places(whole, x).some(p => of.some(q => p < q + y.length && q < p + x.length));
}

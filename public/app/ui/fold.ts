/** A text as every search compares it: small letters without accents, so that "celik" finds "Çelik" and "lukasz" finds "Łukasz". */
export const fold = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[łøđı]/g, c => WHOLE[c]);
/* letters of their own, which hold no accent to take off */
const WHOLE: { [letter: string]: string } = { ł: "l", ø: "o", đ: "d", ı: "i" };

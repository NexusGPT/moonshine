/* A town named with its country is one place: "Antwerp, Belgium" looks in Antwerp, not in the whole of Belgium too. The countries are
   the platform's own list of their English names. */
const AZ = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
  REGIONS = new Intl.DisplayNames("en", { type: "region", fallback: "none" }),
  COUNTRIES = AZ.flatMap(a => AZ.flatMap(b => REGIONS.of(a + b)?.toLowerCase() ?? [])).sort(
    (a, b) => b.length - a.length
  );
const low = (s: string) => s.trim().toLowerCase();

/** Whether the two are one place. A town the people search lists in another country only is not: "Brussels, Luxembourg" is two. */
function together(town: string, country: string) {
  if (town.includes(",") || COUNTRIES.includes(town) || !COUNTRIES.includes(country)) return false;
  const listed = (window.O01LISTS?.loc?.values ?? []).map(x => low(x.v)).filter(v => v.startsWith(`${town} area, `));
  return !listed.length || listed.some(v => v.endsWith(`, ${country}`));
}

/** The places typed in one field, cut at each comma or semicolon but not between a town and its country. */
export const placesTyped = (text: string) =>
  text.split(";").flatMap(part =>
    part.split(",").reduce<string[]>((out, x) => {
      const said = x.trim(),
        town = out.at(-1);
      if (town && together(low(town), low(said))) out.splice(-1, 1, `${town}, ${said}`);
      else if (said) out.push(said);
      return out;
    }, [])
  );

/** Where the name of a place ends in a text, the country that follows it included. */
export function placeEnd(text: string, from: number, to: number) {
  if (text[to] !== ",") return to;
  const next = text.slice(to + 1).trimStart(),
    letter = (c = "") => c.toLowerCase() !== c.toUpperCase(),
    country = COUNTRIES.find(c => next.slice(0, c.length).toLowerCase() === c && !letter(next[c.length]));
  return country && together(low(text.slice(from, to)), country) ? text.length - next.length + country.length : to;
}

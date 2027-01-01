/* What a person typed for a new client: a web address or a name, and whether the list holds that client already. */
import { flat } from "../client/record.ts";

/** the host of a web address: no "www.", port, path, final dot or capitals; "" when the text is no address */
function host(text: string) {
  if (!/\./.test(text) || /\s/.test(text)) return "";
  try {
    const { hostname } = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    return hostname.replace(/\.$/, "").replace(/^www\./, "");
  } catch {
    return "";
  }
}
export function read(text: string) {
  const t = text.trim(),
    domain = host(t),
    name = domain
      ? domain
          .replace(/\..*$/, "")
          .replace(/[-_]/g, " ")
          .replace(/(^|\s)\p{L}/gu, x => x.toUpperCase())
      : t;
  return { name, domain };
}

type Held = { name: string; domain?: string | null };
/** the client the list holds already (the same name or web address), and one with a near name, which is a hint only */
export function match<R extends Held>(rows: R[], text: string) {
  const { name, domain } = read(text),
    worth = text.trim().length > 2,
    same = worth
      ? rows.find(r => (domain && host(r.domain ?? "") === domain) || flat(r.name) === flat(name))
      : undefined,
    near = worth && !same ? rows.find(r => flat(r.name).includes(flat(name))) : undefined;
  return { same, near };
}

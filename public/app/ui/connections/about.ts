/* What each connector says of itself for Connections: its name, what it brings into the app, what one needs, what it reads
   or writes and what it costs. It is written in the connector's own folder (connectors/<kind>/<name>/card.ts), so that the
   core names no service; a connector with none is described by its kind. */
import type { Logo } from "../connector-row.ts";

export type About = {
  label: string;
  brings: string;
  need?: string;
  does?: string;
  price?: string;
  logo?: Logo;
  /** a stand-in of the sample: no service a person connects */
  placeholder?: boolean;
  /** the one to start with: it wears its mark */
  first?: boolean;
  /** its place in its group; none: after those that have one */
  rank?: number;
  /** the demo's invented installation has it connected: what its card then says */
  demo?: string[];
};

/* the files are gathered when the screens are built; a test run in node has none of them */
const files: { [path: string]: { default: About } } = import.meta.env
  ? import.meta.glob("../../../../connectors/*/*/card.ts", { eager: true })
  : {};
const ALL = new Map(Object.entries(files).map(([path, m]) => [path.split("/").slice(-3, -1).join("/"), m.default]));

export const aboutService = (kind: string, name: string) => ALL.get(`${kind}/${name}`);
/** every service a connector folder describes, for the demo */
export const described = () =>
  [...ALL].map(([key, about]) => ({ kind: key.split("/")[0], name: key.split("/")[1], about }));

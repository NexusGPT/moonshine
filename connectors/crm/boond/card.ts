import type { About } from "../../../public/app/ui/connections/about.ts";
import { LOGO } from "./logo.ts";

/* What Connections says of this service. */
const card: About = {
  "rank": 3,
  "label": "BoondManager",
  "brings": "Copies your candidates, companies and opportunities. Saves the people you pick as candidates.",
  "need": "Keys made by a BoondManager administrator, or a Nexus tool",
  "does": "Reads candidates, resources, companies, opportunities. Adds candidates, changes nothing",
  "logo": LOGO
};

export default card;

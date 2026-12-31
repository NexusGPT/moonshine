/* Making a company in HubSpot (createCompany of the contract): looks for it, then makes it. A company that is there is never changed.
     by domain, then by name  POST /crm/objects/<v>/companies/search { filterGroups, limit }, which only reads
     a new company            POST /crm/objects/<v>/companies { properties }
   HubSpot's own "industry" is a list of fixed values ("UTILITIES"): a sector it does not take is left out and the company is
   made without it. A property of the agency's own (the setting client_sector) takes the words as they are. */

import type { z } from "zod";
import type contract from "../../../server/connectors/contracts/crm.ts";
import { codeOf, ConnectorError } from "../../../server/connectors/errors.ts";
import type { Names } from "./index.ts";
import type { Call } from "./write.ts";

type Company = z.output<typeof contract.functions.createCompany.input>;
type Made = z.output<typeof contract.functions.createCompany.output>;

export function hubspotCompanies({
  call,
  names: N,
  companies,
  readScope,
  writeScope
}: {
  call: Call;
  names: Names;
  /** the address of the companies */
  companies: string;
  readScope: string;
  writeScope: string;
}) {
  async function found(property: string, value: string) {
    const { results = [] } = await call("POST", `${companies}/search`, {
      body: { filterGroups: [{ filters: [{ propertyName: property, operator: "EQ", value }] }], limit: 1 },
      mark: { query: value },
      scope: readScope
    });
    return results[0]?.id ? String(results[0].id) : null;
  }
  return async function create({ name, domain, sector }: Company): Promise<Made> {
    let there: string | null;
    try {
      there =
        (domain ? await found(String(N.client_site), domain) : null) ?? (await found(String(N.client_name), name));
    } catch (e) {
      /* only a look: nothing was made */
      if (e instanceof ConnectorError) e.notSent = true;
      throw e;
    }
    if (there) return { crmId: there, created: false };
    const property = String(N.client_sector ?? ""),
      said =
        sector && property === "industry"
          ? sector
              .toUpperCase()
              .replace(/[^A-Z]+/g, "_")
              .replace(/^_|_$/g, "")
          : sector;
    const post = (withSector: boolean) =>
      call("POST", companies, {
        body: {
          properties: {
            [String(N.client_name)]: name,
            ...(domain ? { [String(N.client_site)]: domain } : {}),
            ...(withSector && said ? { [property]: said } : {})
          }
        },
        scope: writeScope
      });
    let written = Boolean(said && property);
    let made;
    try {
      made = await post(written);
    } catch (e) {
      if (e instanceof ConnectorError && e.missing?.includes(writeScope))
        e.how = `Your HubSpot key may not make companies. In HubSpot go to Development, Keys, Service Keys, open your key, press Add new scope, add ${writeScope} and press Update.`;
      /* an answer that the values are wrong made nothing: once more without the sector */
      if (codeOf(e) !== "invalid" || !written) throw e;
      written = false;
      made = await post(false);
    }
    if (!made.id) throw new ConnectorError("unavailable", "HubSpot answered without the number of the company");
    return { crmId: String(made.id), created: true, ...(sector ? { sectorWritten: written } : {}) };
  };
}

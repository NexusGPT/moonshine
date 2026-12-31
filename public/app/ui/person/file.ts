/* The file of one person, "Export to a file": the same sheet as every table's export, so that no cell starts a formula. */
import { csvOf } from "../table/rules.ts";

export type Exported = {
  name: string;
  title: string;
  company: string;
  place: string;
  emails: string[];
  phones: string[];
};

export const personCsv = (v: Exported) =>
  csvOf([
    ["Name", "Title", "Company", "Place", "Email", "Phone"],
    [v.name, v.title, v.company, v.place, v.emails[0] ?? "", v.phones[0] ?? ""]
  ]);

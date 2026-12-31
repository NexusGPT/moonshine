/* The names of the sample's sequences (invented data), "<name>|<the ready sequence it was made from>", by id: the ones of today, then the ones an older version
   wrote, so that a sample stored before is still known as the sample. */
import { APPSERVICE } from "../words.ts";

export const sampleNames = (): { [id: string]: string[] } => ({
  s2: [
    "Contract managers, paid message first|Paid message first",
    "Bid managers, paid message first|Paid message first"
  ],
  s3: ["Contract managers to keep for later|General screening", "Young engineers, February start|Young graduate"],
  s4: ["Contract managers", "Validation engineers"].map(
    who => `${who}, ${APPSERVICE.email} only|${APPSERVICE.emailHead} only`
  ),
  s5: ["Open to work, quick reply|Open to work"],
  s6: ["Grid operator, contact again after 90 days|General screening"]
});

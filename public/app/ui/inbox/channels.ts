/* The channels a conversation can run on, named and drawn as the connected services say. */
import { CHANNEL_ICON } from "../../_kit/channel-icons.ts";
import type { Service } from "../words.ts";
import type { Channel } from "./types.ts";

export function channels(APPSERVICE: Service) {
  const CH: { [channel: string]: Channel } = {
      li: { name: APPSERVICE.networkHead, icon: "share-2", logo: APPSERVICE.networkLogo, kind: "li" },
      rec: { name: "Paid messages", icon: CHANNEL_ICON.inm, kind: "li" },
      ol: { name: APPSERVICE.emailHead, icon: CHANNEL_ICON.out, kind: "ol" },
      web: { name: "Website form", icon: CHANNEL_ICON.web, kind: "web" },
      job: { name: `${APPSERVICE.networkHead} job post`, icon: CHANNEL_ICON.job, kind: "li" }
    },
    KINDS = [
      { id: "li", label: APPSERVICE.networkHead, icon: "share-2", logo: APPSERVICE.networkLogo },
      { id: "ol", label: APPSERVICE.emailHead, icon: "mail" },
      { id: "web", label: "Website", icon: "globe" }
    ];
  return { CH, KINDS };
}

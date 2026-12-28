/* The app's own e-mails: an invitation, and the link to choose a new password. Sent through the e-mail connector of the
   settings to one address, with the app's own address in the text (gate.ts appOrigins: the server's setting, never a
   request's). No log line holds the address, a code or the text: a failure logs its error word only. */

import { faultOf } from "../db/database.ts";
import { loadSettings, productName } from "../../settings/load.ts";

/** What a test hands in: the e-mail connector in use and the environment (else the settings' and the process'). */
export type SendDeps = {
  email?: {
    name: string;
    connector: { send: (mail: { to: string; subject: string; text: string }) => Promise<unknown> };
  } | null;
  env?: NodeJS.ProcessEnv;
};
/* both read when needed: the registry loads the connectors, and the sign-in connector is one of them */
const inUse = async () =>
  (await (await import("../../connectors/registry.ts")).currentConnectors(loadSettings())).email;
/** Whether an e-mail service is connected. */
export const canMail = async () => ((await inUse())?.name ?? "off") !== "off";

/** Sends one e-mail: "sent", "failed", or null when no e-mail service is connected. */
export async function sendOwn(
  to: string,
  words: (address: string, product: string) => { subject: string; text: string },
  what: string,
  deps: SendDeps = {}
) {
  try {
    const c = deps.email ?? (await inUse());
    if (!c || c.name === "off") return null;
    const { appOrigins } = await import("./gate.ts");
    const address = appOrigins(deps.env ?? process.env)[0];
    if (!address) throw Object.assign(new Error("no address"), { code: "no-address" });
    await c.connector.send({ to, ...words(address, productName()) });
    return "sent";
  } catch (e) {
    const fault = faultOf(e);
    console.error(`${what} was not sent: ${fault.code ?? fault.name ?? "error"}`);
    return "failed";
  }
}

/** The e-mail of a forgotten password. The link's token stands after #, so no server or proxy log ever holds it. */
export const sendReset = (to: string, token: string, deps?: SendDeps) =>
  sendOwn(
    to,
    (address, product) => ({
      subject: `Choose a new password for ${product}`,
      text: [
        `Somebody asked for a new password for this address in ${product}.`,
        "",
        `Choose one here: ${address}/app/welcome/index.html#reset=${token}`,
        "The link works once, for 1 hour. You are then signed out everywhere else.",
        "",
        "If it was not you, ignore this e-mail: your password stays as it is."
      ].join("\n")
    }),
    "[sign-in] the e-mail of a forgotten password",
    deps
  );

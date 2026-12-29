/* A messaging service may run whole sequences by itself (its campaigns), so stopping here is not enough: they are paused there and
   then, on the press, and the sequences job does it again for one that did not answer. */

import { currentConnectors, loadConnector } from "../../../connectors/registry.ts";
import { loadSettings } from "../../../settings/load.ts";
import type { Database, Queryable } from "../../db/database.ts";
import { messageOf } from "../../../connectors/errors.ts";
import { readDoc } from "../../schedule/docs.ts";
import { CAMPAIGN, UNSURE, save } from "../../schedule/sequence-campaigns.ts";
import { inner, KEY, needOf, pauseSends } from "../../schedule/sequences.ts";

/** How many campaigns may still be sending. */
export async function pauseAll(db: Database) {
  const settings = loadSettings(),
    { connector, name } = (await currentConnectors(settings)).messaging;
  return pauseSends({
    db,
    messaging: connector,
    name,
    load: left => loadConnector("messaging", left, { settings, db })
  });
}

/** The campaigns of the running sequences whose need does not run (paused, filled or closed on the page) are paused now. */
export async function pauseShut(db: Queryable) {
  const list = inner((await readDoc(db, KEY))?.value)?.list ?? [],
    needs = inner((await readDoc(db, "x.needs"))?.value) ?? [];
  await pauseNow(
    db,
    list.filter(s => s.state === "active" && needOf(s, needs).why).map(s => String(s.id))
  );
}

/** The campaigns of the running sequences of this account are paused now: its member was removed, and nothing more goes out in their
    name. The sequences job, which pauses a sequence nobody of the team owns, would come minutes later. */
export async function pauseOf(db: Queryable, account: string) {
  const list = inner((await readDoc(db, KEY))?.value)?.list ?? [];
  await pauseNow(
    db,
    list.filter(s => s.state === "active" && String(s.owner) === account).map(s => String(s.id))
  );
}

/** The campaigns of these sequences are paused now: their sequences were paused, archived or taken away on the page. The sequences
    job puts it right again at its next run; until then a pause that did not go is kept on the sequence's record. */
export async function pauseNow(db: Queryable, seqs: string[]) {
  const { connector, name } = (await currentConnectors(loadSettings())).messaging;
  if (typeof connector.setCampaignStatus !== "function") return;
  const runs = inner((await readDoc(db, KEY))?.value)?.runs ?? {};
  for (const seq of seqs) {
    const rec = Object.hasOwn(runs, seq) ? runs[seq][CAMPAIGN] : null;
    if (!rec?.campaign || (rec.by && rec.by !== name)) continue;
    try {
      await connector.setCampaignStatus({ campaignId: rec.campaign, status: "paused" });
      if (rec.held) await save(db, seq, new Map([[CAMPAIGN, { status: "paused" }]]));
    } catch (e) {
      const held = `${UNSURE}: ${messageOf(e).split("\n")[0]}. It is tried again by itself`;
      await save(db, seq, new Map([[CAMPAIGN, { held }]]));
    }
  }
}

/* How the days of the queue read. */
export const dayName = (day: string, today: string) => {
  const gap = Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
  if (gap === 0) return "Today";
  if (gap === 1) return "Tomorrow";
  return new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
};
/** the next working day after `day` */
export const later = (day: string) => {
  let t = Date.parse(day) + 864e5;
  while ([0, 6].includes(new Date(t).getUTCDay())) t += 864e5;
  return new Date(t).toISOString().slice(0, 10);
};

/** why a message waits, in a recruiter's words; `twin`: the way out is the list of duplicates */
export const TWIN = "two people share this id";
/** a sequence that has no sender of its own yet: saving it makes it send from the account of who saved it */
export const UNSENT = "edit and save this sequence to send it from your own account";
export const whySaid = (why: string) =>
  why
    .replace(TWIN, "two records of this person: join them first")
    .replace(UNSENT, "open the sequence and save it, so it sends from your account");
export const unsent = (why: string) => why.includes(UNSENT);
/** the few words of a line in the table */
export const whyShort = (why: string) =>
  twinSaid(why) ? "Two records of this person" : unsent(why) ? "Save the sequence first" : whySaid(why);
export const twinSaid = (why: string) => why.includes(TWIN);

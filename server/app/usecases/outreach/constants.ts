/* The limits and the words of a send, once. */

/** 25 people at most per send. */
export const PER_SEND_MAX = 25;

export const SAY = {
  doNotContact: (reason: string) => `Do not contact: ${reason}`,
  saidNo: (day: string) =>
    `They asked on ${day} not to be written to again. Anyone in the team can lift this on their page`
};

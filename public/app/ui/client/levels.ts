/* How strong the relationship with a client is, the strongest first; the CRM copy works out the level. The mark has three
   rising bars: the two strongest levels fill them all, and the word tells them apart. */
export const LEVELS: { [level: string]: { word: string; bars: number } } = {
  top: { word: "Top", bars: 3 },
  strong: { word: "Strong", bars: 3 },
  average: { word: "Average", bars: 2 },
  low: { word: "Low", bars: 1 },
  none: { word: "No request", bars: 0 }
};

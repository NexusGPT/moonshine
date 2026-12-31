/* The draft of a reply when no AI is connected. The sample agency's AI would answer with a letter written for somebody else, so
   the box holds only what is true of this person: their first name and, when they are in one, their need. */
const SAID: { [lang: string]: (first: string, need: string) => string } = {
  en: (first, need) => `Hello ${first},\n\nThank you for your message${need && ` about the ${need} role`}.`,
  fr: (first, need) => `Bonjour ${first},\n\nMerci pour votre message${need && ` au sujet du poste ${need}`}.`,
  nl: (first, need) => `Dag ${first},\n\nBedankt voor uw bericht${need && ` over de functie ${need}`}.`
};

export const practiceDraft = (lang: string, first: string, need = "") => (SAID[lang] ?? SAID.en)(first, need);

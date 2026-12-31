/* The address of a LinkedIn profile, by which a CRM and a people search know the same person. */

/** What tells two LinkedIn addresses apart: the part after /in/, decoded, in small letters. Null for any other text. */
export function handleOf(address: string | null | undefined) {
  const handle = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(address ?? "")?.[1];
  if (!handle) return null;
  try {
    /* an accent is one letter, or a letter and its mark: the same text */
    return decodeURIComponent(handle).normalize("NFC").toLowerCase();
  } catch {
    return handle.toLowerCase();
  }
}

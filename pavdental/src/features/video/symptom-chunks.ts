/**
 * The longest symptom description the intake takes. The server keeps the
 * whole text as the chief complaint, which is capped at 500 characters.
 */
export const SYMPTOM_TEXT_MAX = 500;

/** The server's limit for one entry in the triage `symptoms` list. */
export const SYMPTOM_ITEM_MAX = 200;

/**
 * Splits the patient's own words into entries the server accepts, breaking
 * between words. Nothing is dropped: the server scans these entries for
 * warning signs such as trouble breathing or swelling, so every word has to
 * reach it.
 */
export function symptomChunks(text: string, max: number = SYMPTOM_ITEM_MAX): string[] {
  const chunks: string[] = [];
  let rest = text.trim().replace(/\s+/g, " ");
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    if (cut <= 0) cut = max; // one very long word: split it
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/**
 * Normalises a UK postcode to the form the server stores: upper case, one
 * space before the last three characters ("sw1a1aa" → "SW1A 1AA"). The form
 * accepts it without the space; the server does not.
 */
export function ukPostcode(value: string): string {
  const compact = value.replace(/\s+/g, "").toUpperCase();
  return compact.length > 3 ? `${compact.slice(0, -3)} ${compact.slice(-3)}` : compact;
}

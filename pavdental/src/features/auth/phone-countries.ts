/**
 * Country calling codes for the phone fields on sign-up and phone log-in,
 * and the one place a typed number becomes the form the API stores.
 *
 * The API accepts E.164 without spaces ("+447700900123"). It compares the
 * stored number with the one typed at log-in character for character, so
 * every screen must build the number with `toE164`.
 */

export interface PhoneCountry {
  /** ISO 3166-1 alpha-2 code, unique per row */
  iso: string;
  name: string;
  /** Calling code with the plus, e.g. "+44" */
  dial: string;
}

export const DEFAULT_COUNTRY: PhoneCountry = { iso: "GB", name: "United Kingdom", dial: "+44" };

/** UK first (most patients), then A to Z. */
export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  DEFAULT_COUNTRY,
  { iso: "AF", name: "Afghanistan", dial: "+93" },
  { iso: "AU", name: "Australia", dial: "+61" },
  { iso: "AT", name: "Austria", dial: "+43" },
  { iso: "BD", name: "Bangladesh", dial: "+880" },
  { iso: "BE", name: "Belgium", dial: "+32" },
  { iso: "BR", name: "Brazil", dial: "+55" },
  { iso: "BG", name: "Bulgaria", dial: "+359" },
  { iso: "CA", name: "Canada", dial: "+1" },
  { iso: "CN", name: "China", dial: "+86" },
  { iso: "HR", name: "Croatia", dial: "+385" },
  { iso: "CY", name: "Cyprus", dial: "+357" },
  { iso: "CZ", name: "Czechia", dial: "+420" },
  { iso: "DK", name: "Denmark", dial: "+45" },
  { iso: "EG", name: "Egypt", dial: "+20" },
  { iso: "FI", name: "Finland", dial: "+358" },
  { iso: "FR", name: "France", dial: "+33" },
  { iso: "DE", name: "Germany", dial: "+49" },
  { iso: "GH", name: "Ghana", dial: "+233" },
  { iso: "GR", name: "Greece", dial: "+30" },
  { iso: "HK", name: "Hong Kong", dial: "+852" },
  { iso: "HU", name: "Hungary", dial: "+36" },
  { iso: "IN", name: "India", dial: "+91" },
  { iso: "IE", name: "Ireland", dial: "+353" },
  { iso: "IT", name: "Italy", dial: "+39" },
  { iso: "JP", name: "Japan", dial: "+81" },
  { iso: "KE", name: "Kenya", dial: "+254" },
  { iso: "LT", name: "Lithuania", dial: "+370" },
  { iso: "MY", name: "Malaysia", dial: "+60" },
  { iso: "NL", name: "Netherlands", dial: "+31" },
  { iso: "NZ", name: "New Zealand", dial: "+64" },
  { iso: "NG", name: "Nigeria", dial: "+234" },
  { iso: "NO", name: "Norway", dial: "+47" },
  { iso: "PK", name: "Pakistan", dial: "+92" },
  { iso: "PH", name: "Philippines", dial: "+63" },
  { iso: "PL", name: "Poland", dial: "+48" },
  { iso: "PT", name: "Portugal", dial: "+351" },
  { iso: "QA", name: "Qatar", dial: "+974" },
  { iso: "RO", name: "Romania", dial: "+40" },
  { iso: "SA", name: "Saudi Arabia", dial: "+966" },
  { iso: "SG", name: "Singapore", dial: "+65" },
  { iso: "SK", name: "Slovakia", dial: "+421" },
  { iso: "SO", name: "Somalia", dial: "+252" },
  { iso: "ZA", name: "South Africa", dial: "+27" },
  { iso: "ES", name: "Spain", dial: "+34" },
  { iso: "LK", name: "Sri Lanka", dial: "+94" },
  { iso: "SE", name: "Sweden", dial: "+46" },
  { iso: "CH", name: "Switzerland", dial: "+41" },
  { iso: "TR", name: "Türkiye", dial: "+90" },
  { iso: "UA", name: "Ukraine", dial: "+380" },
  { iso: "AE", name: "United Arab Emirates", dial: "+971" },
  { iso: "US", name: "United States", dial: "+1" },
  { iso: "ZW", name: "Zimbabwe", dial: "+263" },
];

/**
 * Joins a calling code and the number as typed into E.164 without spaces.
 * Drops spaces, dashes and brackets, and the trunk 0 people type at home
 * ("07700 900123" with +44 → "+447700900123"). Returns "" when nothing
 * was typed. A number typed with its own "+" is kept as typed (pasted or
 * filled in by the phone), minus the spacing.
 */
export function toE164(dial: string, typed: string): string {
  const trimmed = typed.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+")) return `+${trimmed.replace(/\D/g, "")}`;
  const national = trimmed.replace(/\D/g, "").replace(/^0+/, "");
  if (!national) return "";
  return `${dial}${national}`;
}

/** Filters the list by name, ISO code or calling code. */
export function searchCountries(query: string): readonly PhoneCountry[] {
  const q = query.trim().toLowerCase();
  if (!q) return PHONE_COUNTRIES;
  const digits = q.replace(/\D/g, "");
  return PHONE_COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.iso.toLowerCase() === q ||
      (digits !== "" && c.dial.slice(1).startsWith(digits))
  );
}

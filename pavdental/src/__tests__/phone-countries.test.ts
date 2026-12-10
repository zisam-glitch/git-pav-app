// Phone numbers must reach the API as E.164 without spaces, or it rejects them
// and the stored number never matches the one typed at log-in.
import { PHONE_COUNTRIES, searchCountries, toE164 } from "../features/auth/phone-countries";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✓ PASSED: ${message}`);
}

console.log("\n📞 RUNNING PHONE NUMBER TESTS...\n");

assert(toE164("+44", "07700 900123") === "+447700900123", "UK number with trunk 0 and a space");
assert(toE164("+44", "7700-900-123") === "+447700900123", "dashes are dropped");
assert(toE164("+880", "01700 000000") === "+8801700000000", "Bangladesh number with trunk 0");
assert(toE164("+44", "+44 7700 900123") === "+447700900123", "a number typed with its own + keeps it, minus spaces");
assert(toE164("+44", "   ") === "", "nothing typed gives an empty string");
assert(toE164("+44", "0") === "", "only a trunk 0 gives an empty string");
assert(/^\+[1-9]\d{6,14}$/.test(toE164("+44", "07700 900123")), "matches the API's phone pattern");

assert(PHONE_COUNTRIES[0].iso === "GB", "UK is listed first");
assert(new Set(PHONE_COUNTRIES.map((c) => c.iso)).size === PHONE_COUNTRIES.length, "every country appears once");
assert(PHONE_COUNTRIES.every((c) => /^\+[1-9]\d{0,3}$/.test(c.dial)), "every calling code looks like +digits");
assert(searchCountries("bangla").some((c) => c.iso === "BD"), "search finds a country by name");
assert(searchCountries("880")[0]?.iso === "BD", "search finds a country by calling code");
assert(searchCountries("").length === PHONE_COUNTRIES.length, "an empty search lists every country");
assert(searchCountries("zzz").length === 0, "a search with no match lists none");

console.log("\n✅ ALL PHONE NUMBER TESTS PASSED\n");

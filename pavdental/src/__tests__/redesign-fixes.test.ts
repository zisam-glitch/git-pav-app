/**
 * Bugs found by the redesign audit (docs/redesign/screen-inventory.md) and
 * fixed during the Wise rebuild.
 */

import { readFileSync } from "fs";
import { join } from "path";
import { isUpperArch } from "../features/records/arch";
import { appointmentClinician, appointmentLocation } from "../features/booking/appointment-labels";
import { requestAreaLabel } from "../features/van/request-area";
import { toothLabel, universalToFdi } from "../features/records/tooth-number";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✓ PASSED: ${message}`);
  }
}

console.log("\n🔧 RUNNING REDESIGN FIX TESTS...\n");

const src = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

// ─── Dental chart: teeth with server quadrants were dropped from both arches ──
assert(isUpperArch("upper_right", 1) && isUpperArch("upper_left", 9), "server 'upper_*' quadrants are the upper arch");
assert(!isUpperArch("lower_left", 20) && !isUpperArch("lower_right", 30), "server 'lower_*' quadrants are the lower arch");
assert(isUpperArch("UR", 3) && !isUpperArch("LL", 22), "the app's own UR/LL codes still work");
assert(isUpperArch("", 5) && !isUpperArch(undefined, 25), "no quadrant: falls back to the tooth number");
const chart = src("app/(patient)/records/odontogram.tsx");
assert(!/quadrant\.includes\("U"\)/.test(chart), "patient chart no longer splits arches with a case-sensitive test");
assert(!/missing: "success"/.test(chart), "a missing tooth isn't shown as a success");

// ─── Appointment location by channel ─────────────────────────────────────────
assert(appointmentLocation({ channel: "van" }) === "Dental van at your address", "a van visit isn't labelled a video consultation");
assert(appointmentLocation({ channel: "van", van: { name: "Pav Dental Van #1" } }) === "Pav Dental Van #1", "a van visit shows its van");
assert(appointmentLocation({ channel: "video" }) === "Video consult", "a video consult says so");
assert(appointmentLocation({ channel: "clinic", clinic: { name: "Central" } }) === "Central", "a clinic visit shows its clinic");
assert(appointmentClinician({}) === "Dentist to be confirmed", "no invented clinician name");
for (const f of ["app/(patient)/(tabs)/appointments.tsx", "app/(patient)/appointments/[id].tsx", "app/(patient)/booking/summary.tsx"]) {
  assert(!src(f).includes('"Assigned Practitioner"') && !src(f).includes('"Video Consultation"'), `${f} has no placeholder names`);
}

// ─── Flow headers below the status bar ───────────────────────────────────────
for (const f of [
  "app/(patient)/booking/service-catalog.tsx",
  "app/(patient)/booking/clinic-picker.tsx",
  "app/(patient)/booking/clinician-picker.tsx",
  "app/(patient)/booking/slot-picker.tsx",
  "app/(patient)/booking/summary.tsx",
  "app/onboarding/profile.tsx",
  "app/onboarding/address.tsx",
  "app/onboarding/medical-history.tsx",
  "app/onboarding/consents.tsx",
]) {
  const code = src(f);
  assert(code.includes("<FlowHeader") && !code.includes("<ProgressPills"), `${f} uses the shared FlowHeader`);
}
assert(/insets\.top/.test(src("components/flow-header.tsx")), "FlowHeader keeps clear of the status bar");
assert(/canGoBack\(\)/.test(src("components/navigation.tsx")) && /height: insets\.top/.test(src("components/navigation.tsx")), "root screens get no empty nav bar");

// ─── Clipped and unreadable content ──────────────────────────────────────────
const plan = src("app/(patient)/records/plans/[id].tsx");
assert(/summaryTitle: \{[^}]*flex: 1/.test(plan), "sign-plan sheet: a long plan name wraps instead of clipping the total");
const triage = src("components/emergency-triage-modal.tsx");
assert(/isSelected && styles\.painDotTextSelected/.test(triage) && /painDotTextSelected: \{\s*color: colors\.onTint/.test(triage), "triage: the selected pain score's number stays readable");

// ─── Operator: incoming request before acceptance ────────────────────────────
assert(requestAreaLabel({ city: "London", postcode: "SW1A 1" }) === "Area: London, SW1A 1", "a pending request shows its area, not ', SW1A 1'");
assert(requestAreaLabel({ addressLine1: "1 Example Street", city: "London", postcode: "SW1A 1AA" }) === "1 Example Street, London, SW1A 1AA", "an accepted stop shows its full address");
assert(requestAreaLabel(null) === "Address shared once you accept", "no details: says when the address appears");

// ─── Offline banner ──────────────────────────────────────────────────────────
const banner = src("components/offline-banner.tsx");
assert(/insets\.top/.test(banner) && /position: "absolute"/.test(banner), "offline banner floats below the status bar instead of under the clock");
const root = src("app/_layout.tsx");
assert(root.indexOf("<OfflineBanner />") > root.indexOf("</Stack>"), "offline banner is drawn over screens, not above them in the layout");

// ─── Pickers, toast and labels ───────────────────────────────────────────────
for (const f of ["app/(patient)/(tabs)/profile/dependants.tsx", "components/forms/PersonalInfoForm.tsx"]) {
  assert(/PillActive: \{\s*backgroundColor: colors\.accent,/.test(src(f)), `${f}: the selected option is clearly marked`);
}
assert(/numberOfLines=\{3\}/.test(src("components/toast.tsx")), "toast: a voucher message isn't cut off mid-sentence");
assert(!/PAIN SEVERITY/.test(triage), "triage: no all-caps section label");

// ─── Text on the accent green stays dark (white on #9FE870 is ~1.3:1) ────────
// The chosen slot is filled with ink (Wise selection), so its text must be the on-ink colour.
{
  const slot = src("app/(patient)/booking/slot-picker.tsx");
  assert(/slotItemSelected: \{\s*backgroundColor: colors\.ink/.test(slot) && /slotTimeSelected: \{\s*color: colors\.onInk/.test(slot), "slot picker: the chosen time is readable");
}
assert(/condChipTextActive: \{\s*color: colors\.onAccent/.test(src("app/(clinician)/odontogram-editor.tsx")), "chart editor: the chosen condition is readable");
assert(!/"Verified Patient"/.test(src("app/(clinician)/appointment-notes.tsx") + src("app/(clinician)/odontogram-editor.tsx") + src("app/(clinician)/treatment-plan-builder.tsx")), "clinician editors don't invent a patient name");

// ─── Patients see one tooth-numbering system (FDI) ───────────────────────────
assert(universalToFdi(1) === 18 && universalToFdi(8) === 11 && universalToFdi(9) === 21 && universalToFdi(16) === 28, "upper teeth map to FDI 18–11 and 21–28");
assert(universalToFdi(17) === 38 && universalToFdi(24) === 31 && universalToFdi(25) === 41 && universalToFdi(32) === 48, "lower teeth map to FDI 38–31 and 41–48");
assert(universalToFdi(0) === null && universalToFdi(33) === null && toothLabel(31) === "Tooth 47", "out-of-range numbers aren't mislabelled; 31 is Tooth 47");
for (const f of ["app/(patient)/records/odontogram.tsx", "app/(patient)/records/plans.tsx", "app/(patient)/records/plans/[id].tsx"]) {
  assert(!/Tooth #\$?\{/.test(src(f)) && !/anatomy\.fdi/.test(src(f)), `${f}: no "Tooth #1 (#18)" mix of numbering systems`);
}

// ─── Clinician editors opened without a patient ──────────────────────────────
for (const [f, id] of [["app/(clinician)/appointment-notes.tsx", "appointmentId"], ["app/(clinician)/odontogram-editor.tsx", "patientId"]]) {
  const code = src(f);
  assert(new RegExp(`if \\(!${id}\\) \\{\\s*setLoading\\(false\\);`).test(code) && code.includes(`{!${id} ? (`), `${f}: no endless spinner when no patient is selected`);
}

console.log("\n🎉 ALL REDESIGN FIX TESTS PASSED (0 FAILURES)!\n");

# Validation for the native redesign handoff

Publication pass: 1 December 2026. Mobile app only, on `codex/phase1-baseline`. These are observed local results, not claims about GitHub CI, backend acceptance or store readiness.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed, no diagnostics |
| `npm run lint` | Passed: 0 errors, 108 warnings, within the existing 110-warning limit; configuration/threshold unchanged |
| `npm run test:all` | Passed, including every scripted check and 49 component suites / 267 tests; no skips or weakened assertions |
| `git diff --check` | Passed before staging |
| Bookings review | 10 distinct final native state captures, 11 screen pairs including before/after, 2 detail pairs; 26 served image references matched recorded SHA-256 hashes |
| Review viewer script | `node --check` passed on extracted Bookings viewer JavaScript |
| Native startup restoration | Original ignored entry byte-identical; simulator app re-bundled, signed, installed, cold launched and visibly returned to the accepted welcome screen |
| Native helper scripts | Shell syntax and all eight generated Bookings entries checked during packaging; templates remain isolated from production startup |

Full-app lint initially reported five local-unused-style errors for exported styles consumed by other auth/onboarding screens. Consumers were confirmed. Shared style tokens were expressed as a typed exported object without changing values, disabling a rule or removing consumers. TypeScript, lint and all tests then passed again. The remaining warnings are reported rather than hidden.

Native screenshots were captured on iPhone 17 Pro / iOS 26.5 at 3x through Device Hub from the compatible iOS prebuild. All data in the isolated previews is synthetic. Real UI rendering, local navigation, keyboard and sheet observations are distinct from mocked API outcomes. Capture dates remain those recorded in the original manifests; publication does not relabel older captures as newly taken.

The component coverage summary was approximately 28% statements / 31% branches / 24% functions / 29% lines. Passing tests cover their stated scenarios; they are not exhaustive app coverage. Android, broader device/accessibility matrices, live email/SMS, real backend booking/cancellation/refunds, final clinical/legal consent and release deployment were not newly certified in this visual task. See [HANDOFF.md](HANDOFF.md) for the staged follow-up plan.

The final Bookings pass inspected native output and actual saved image pairs. Viewer script and served bytes/hashes were checked. Browser interaction was limited by unavailable in-app browser access and competing Chrome focus; no unsupported claim of a full interactive-browser check is made.

## CI gate follow-up before merge

All six build/test/analysis jobs passed on the published head, but the separate CodeQL result gate reported four new high findings in review tooling. Both synthetic entry templates used URL-prefix matching, and the registration review used two dynamic `innerHTML` assignments. The templates now compare the parsed URL origin exactly; the gallery and reference selector construct DOM nodes and assign text through `textContent`. No CodeQL rule or finding was disabled/dismissed.

Three added Node regression tests verify the actual templates reject lookalike/user-info/non-HTTPS/non-default-port origins, retain the synthetic origin, render all 28 review pairs and 35 reference options, keep HTML-like labels as text, and preserve viewer opening/navigation/closing. Run `npm run test:review-tooling`; it is also included at the end of `npm run test:all`. CI must pass on this new head before merging. Existing unrelated branch CodeQL alerts are not represented as resolved.

The next CI run also exposed a newly published dependency advisory, [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), affecting locked cross-spawn 7.0.6. All four app lockfiles now resolve compatible patched 7.1.2; unrelated npm lockfile churn was excluded. Obsolete picomatch allowlist entries were removed from website/dashboard instead of adding an exception for the new advisory. No application API, payment policy or clinical wording changed. The reference selector now resolves only predefined reference choices, and the review-script extraction test accepts HTML tag case variants. Regression coverage also checks that an unexpected selector value cannot change the image source.

The final review-tooling hardening keeps uploaded references raster-only: PNG/JPEG/WebP files are decoded and re-encoded as PNG before a temporary object URL is displayed. Unsupported or undecodable content has plain feedback, and filenames remain text. The native DOM lookup helper is explicitly named `byId` rather than the ambiguous `$` shorthand. Regression tests cover rejected SVG uploads, PNG output and literal filenames in addition to the gallery/navigation/origin boundaries. No reference screenshot or native capture was altered.

## Records hub pass (1 December 2026)

Run in a fresh worktree from `main` at the #225 merge (`ea93ecf`). `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 107 warnings (one fewer than before, with an unchanged limit). Every step of `npm run test:all` passed, including 50 component suites / 275 tests (the 49/267 baseline plus `records-hub.test.tsx`) and `test:review-tooling`. In this sandbox `npx tsx` cannot open its IPC pipe (EPERM), so each `npx tsx` step ran as `node --import tsx` and jest ran through `npx jest`. The test files and assertions are unchanged. The Maestro match check failed at first on the old Records labels; `j6-patient-records.yaml` now uses the new labels and still visits the same destinations.

Native: six Records state captures plus one downstream navigation capture on iPhone 17 Pro / iOS 26.5, taken from a compatible prebuild shell with isolated synthetic bundles (see `visual-review/records-2026-12-01/`). The review viewer script passed `node --check`; the page was not exercised interactively in a browser. Normal startup was re-bundled from `index.ts`, installed, and visibly returned to the welcome screen.

## Tooth chart pass (1 December 2026)

Stacked on the Records hub branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 107 warnings. Every scripted `test:all` step passed (run with `node --import tsx` as above), and `npx jest --coverage` passed 51 suites / 287 tests, including the new `tooth-chart.test.tsx` (12 tests). `redesign-fixes`, `plain-wording` and `maestro-matches` still pass; the Maestro step that asserted "Clean progress" now asserts "Findings". Native captures and limits are in `visual-review/tooth-chart-2026-12-01/`.

## Oral health activity pass (1 December 2026)

Stacked on the tooth chart branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 105 warnings. All 83 `test:all` steps passed (with `node --import tsx` and `npx jest` in the sandbox), including 52 component suites / 295 tests and the new `oral-health-activity.test.tsx` (8 tests). `journey-fixes` still finds the unchanged brushing log call. Native captures and limits are in `visual-review/oral-health-activity-2026-12-01/`.

## Treatment plans pass (1 December 2026)

Stacked on the oral health activity branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 102 warnings. All 83 `test:all` steps passed, including 53 component suites / 300 tests. The existing `treatment-plan.test.tsx` passes unchanged, and the new `treatment-plans-list.test.tsx` adds 5 tests. Following the owner's decision, the read box starts unticked; the test now checks that Confirm is disabled and does not sign before the tick. A rerun after that change passed all 83 steps. Native captures are in `visual-review/treatment-plans-2026-12-01/`.

## Prescriptions pass (1 December 2026)

Stacked on the treatment plans branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 102 warnings. All 83 `test:all` steps passed, including 54 component suites / 306 tests. The new `prescriptions.test.tsx` adds 6 tests, the first component coverage for the patient prescription screens. Native captures are in `visual-review/prescriptions-2026-12-01/`.

## Documents and payment plans pass (1 December 2026)

Stacked on the prescriptions branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 102 warnings. All 83 `test:all` steps passed, including 55 component suites / 315 tests. The new `documents-payment-plans.test.tsx` adds 9 tests, including expired signed-link refresh. Native captures are in `visual-review/documents-payment-plans-2026-12-01/`.

## Messages pass (1 December 2026)

Stacked on the documents and payment plans branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 102 warnings. All 83 `test:all` steps passed, including 56 component suites / 321 tests. The new `messages-redesign.test.tsx` adds 6 tests covering refresh failure, unread state, recipient choice, failed sends and the reply bar. Native captures are in `visual-review/messages-2026-12-01/`.

## Profile details pass (2 December 2026)

Stacked on the messages branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 94 warnings (down from 102). All 83 `test:all` steps passed, including 58 component suites / 330 tests. New: `profile-details.test.tsx` (7 tests) and `profile-save-errors.test.tsx` (2 tests). The emergency contact save depends on backend PR #235; the native save capture runs against a fixture that models it. Native captures are in `visual-review/profile-details-2026-12-02/`.

## Profile security pass (2 December 2026)

Stacked on the profile details branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 91 warnings (down from 94). All 83 `test:all` steps passed, including 59 component suites / 336 tests. New: `profile-security.test.tsx` (6 tests). The sessions capture depends on backend PR #237; the native capture models it with a fixture. Native captures are in `visual-review/profile-security-2026-12-02/`.

## Profile preferences pass (2 December 2026)

Stacked on the profile security branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 89 warnings (down from 91). All 83 `test:all` steps passed, including 60 component suites / 344 tests. New: `profile-preferences.test.tsx` (8 tests). Native captures are in `visual-review/profile-preferences-2026-12-02/`. Real Stripe card entry was not exercised.

## Appointment details pass (2 December 2026)

Stacked on the profile preferences branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 88 warnings (down from 89). All 83 `test:all` steps passed, including 61 component suites / 350 tests. New: `appointment-redesign.test.tsx` (6 tests). Native captures are in `visual-review/appointment-details-2026-12-02/`. Cancelling and moving a booking were not exercised.

## Booking journey part 1 (2 December 2026)

Stacked on the appointment details branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 88 warnings. All 83 `test:all` steps passed, including 62 component suites / 356 tests. New: `booking-redesign.test.tsx` (6 tests). Native captures are in `visual-review/booking-journey-2026-12-02/`. The payment summary and confirmation were not changed or exercised.

## Booking payment (3 December 2026)

Stacked on the booking journey branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 88 warnings. All 83 `test:all` steps passed, including 63 component suites / 359 tests. New: `booking-payment-redesign.test.tsx` (3 tests); `booking-summary.test.tsx` unchanged. Native captures are in `visual-review/booking-payment-2026-12-03/`. Payment logic was not changed; the confirmation screen was not captured (needs a live appointment status).

## Design audit (4 December 2026)

Stacked on the booking payment branch. `npx tsc --noEmit` passed. `npm run lint`: 0 errors, 88 warnings. All 83 `test:all` steps passed (run step by step, because `tsx`'s pipe is blocked in the sandbox), including 64 component suites / 362 tests with coverage. New: `design-audit.test.tsx` (3 tests). Native captures are in `visual-review/design-audit-2026-12-04/`. The later van and video screens and the staff screens were not audited on a device.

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

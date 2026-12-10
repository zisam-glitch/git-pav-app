# Pav Dental native redesign: complete handoff

**Handoff date:** 1 December 2026. **Scope:** the Pav Dental mobile app and its design/review evidence. **GitHub:** [zisam-glitch/git-pav-app](https://github.com/zisam-glitch/git-pav-app), branch `codex/phase1-baseline`, existing [PR #225](https://github.com/zisam-glitch/git-pav-app/pull/225). The original publication did not merge or deploy. The owner subsequently authorized merging PR #225 only after all CI checks pass; use the actual GitHub PR state as the merge record. No production deployment, store submission or OTA release is authorized here.

Implementation commit: [`bbd10e1`](https://github.com/zisam-glitch/git-pav-app/commit/bbd10e1) (`feat(mobile): refine native auth, home, icons and bookings`). The following documentation/evidence commit packages this handoff and the portable review workflow.

For the next implementation session, use the [complete Claude continuation prompt](CLAUDE-NEXT-PROMPT.md). The CodeQL review-tooling follow-up and narrowly scoped cross-spawn security lockfile update across the four apps are recorded in [VALIDATION.md](VALIDATION.md).

## Start here

The accepted work is in `pavdental/` on this branch. The illustrated mobile implementation was developed in `/Users/hhello/.codex/worktrees/phase1-delivery/git-pav-app/pavdental`. The main checkout at `/Users/hhello/Documents/projects/git-pav-app` has a different branch and previously showed an older mobile app. **Do not copy the main checkout over this work or assume an installed app matches the source.** After cloning elsewhere, the branch and committed files are authoritative; the historical absolute paths are context only.

Read root `AGENTS.md`, this file, the [portable design skill](design-process/pav-native-design-match/SKILL.md), and the relevant flow notes before changing UI. Later owner decisions supersede earlier iterations in the review history. Keep unrelated website, dashboard and backend work in their own apps/worktrees.

Current status: welcome, login and registration have an owner-accepted visual baseline. Home and Bookings have completed the requested Wise-led implementation and native comparison passes. The latest Bookings pass has no pending empty/error screenshots. The Records tab hub was redesigned on 1 December 2026 ([notes](visual-review/records-2026-12-01/DESIGN-NOTES.md)); the tooth chart ([notes](visual-review/tooth-chart-2026-12-01/DESIGN-NOTES.md)) oral health activity ([notes](visual-review/oral-health-activity-2026-12-01/DESIGN-NOTES.md)) treatment plans ([notes](visual-review/treatment-plans-2026-12-01/DESIGN-NOTES.md)) prescriptions ([notes](visual-review/prescriptions-2026-12-01/DESIGN-NOTES.md)) and documents and payment plans ([notes](visual-review/documents-payment-plans-2026-12-01/DESIGN-NOTES.md)) were redesigned the same day, so every Records screen has had a pass. Messages (inbox, compose and conversation) followed ([notes](visual-review/messages-2026-12-01/DESIGN-NOTES.md)), then the Profile account details: personal information, medical history and emergency contact ([notes](visual-review/profile-details-2026-12-02/DESIGN-NOTES.md)), and Profile security: security, sessions, password and consent ([notes](visual-review/profile-security-2026-12-02/DESIGN-NOTES.md)), and Profile preferences: notifications, payment methods, refer a friend, dependants and delete account ([notes](visual-review/profile-preferences-2026-12-02/DESIGN-NOTES.md)), so every Profile subsection has had a pass. Appointment details, rescheduling and the cancelled confirmation followed ([notes](visual-review/appointment-details-2026-12-02/DESIGN-NOTES.md)), then the practitioner and time steps of booking ([notes](visual-review/booking-journey-2026-12-02/DESIGN-NOTES.md)) and the payment summary and confirmation ([notes](visual-review/booking-payment-2026-12-03/DESIGN-NOTES.md)). A design audit on 4 December brought Help, Notifications, Rewards and the van address step into line and lists what has not been audited ([notes](visual-review/design-audit-2026-12-04/DESIGN-NOTES.md)). Broader app redesign and real-environment acceptance remain future work, not implied completion.

## What was completed

### Welcome and login

- Illustrated welcome identity, native splash configuration and shared light palette.
- Email-first login: collect email, then reveal the existing-account password step. Recovery and text-code login stay available.
- Matched field width, border weight, actual font registration, wording, links, icon geometry and keyboard spacing to the accepted reference flow.
- Fixed vertical centering of single-line native text: no forced line height or extra vertical padding; multiline fields keep their own alignment rules.
- Retained real iOS keyboards and native authentication prompts. Rounded keyboard geometry is OS-owned.

### Registration and profile setup

- Matching email, phone, verification, account protection, profile introduction, personal details, address, medical history, consents and completion screens.
- Relevant email/security/passcode/profile illustrations generated through the reference-led Gemini → OpenAI process.
- Country of residence appears before date of birth and uses **England, Scotland, Wales and Northern Ireland**, with no assumed initial selection. The earlier single United Kingdom option is superseded.
- Separate native date fields and keyboard handling, validation and existing form behavior remain.
- Address search uses real geocoding in the supported flow. Explicit search, loading inside the field, focused/results header collapse, results transition and stale-result invalidation are preserved. No artificial delay or fabricated production results.
- Enter address manually and the secondary Go back text action hide while typing; top navigation remains available.
- Medical history and Privacy and consents use arrow rows opening detail sheets, with draft values and Save versus Close behavior. Progress bars are removed. Consent overview descriptions are removed; full wording and required gating stay inside the sheets.
- Completion offers dental actions such as Book online and dental van visits.
- Removed the verification resend-success sentence beginning “If preview@example.test needs verifying…”. Cooldown and error handling remain. Fixed +44 code boxes keep the bold/focused outline.
- Native authentication unlock clears the stale background timestamp so the completed system prompt does not immediately relock the app.

The owner said registration was “perfect for now”. Treat it as accepted unless they explicitly request a change. [Detailed 23-pass history](visual-review/registration-2026-11-29/IMPLEMENTATION-HISTORY.md) records the back-and-forth, measurements and rejected approaches; it is intentionally retained rather than condensed away.

### Home and global navigation

- Four global tabs: Home, Bookings, Records, Messages. Profile is available through the top shortcut; there is no extra Profile tab.
- Wise-led homepage adapted to Pav Dental care, with a fixed avatar/points/notification header, booking actions, visit overview, appointment activity and illustrated dental discovery.
- Empty visits show a dashed New booking card with a plus icon. Initial loading, initial error, cached refresh error and existing visits are distinct.
- Dynamic setup queue mixes required actions and optional suggestions, **maximum three visible cards**. Actions/Optional pills were removed at the owner's request; the underlying system remains.
- Required actions remain until their actual verification or saved completion succeeds. Tapping/closing is insufficient. Skipped passcode → profile setup resumes in order through one action, without duplicate passcode/profile cards.
- Optional suggestions disappear after opening their destination, without requiring Save; already populated items are suppressed. Progress is scoped by account and stores UI acknowledgements, not health data. Legacy Optional acknowledgement does not hide unvisited suggestions.
- Suggestions cover relevant existing profile areas, including emergency contact, notification preferences, device protection, payment method and **Dependants & family**. Do not rename that to child-only wording.
- Message us shortcut was removed; global Messages remains. Records and support are incorporated into **Do more with Pav Dental**, retaining routes for dental chart, family, records, urgent help, contact/help and van visits.
- All six discovery images were regenerated from actual Wise artwork references. The first two were regenerated again as unique dental-arch and family-heart concepts; final OpenAI cutouts replace the earlier concepts.
- Final optical pass corrected visible carousel close size/inset, overview icon-to-label gap, Home icon optical size and tab top border. Later evidence supersedes earlier Home captures.

### Shared icons and controls

- The owner supplied `/Users/hhello/.gemini/antigravity/scratch/wise-icon-library` and clarified mobile app scope. Used source SVGs, license and provenance are now vendored; there is no runtime dependency on that local folder.
- `AppIcon` renders original Wise Neptune paths/viewBoxes and fill rules through semantic mappings. Do not approximate the symbols with a different library or artificially change their stroke weight.
- The existing semantic API remains available. Specialist dental/medical, van, connectivity/live-call and neutral flag symbols with no suitable Wise equivalent remain explicit approved exceptions.
- Actual Inter Regular/Medium/SemiBold/Bold fonts are bundled and resolved through `ThemedText`; display artwork heroes retain the established Wise Heavy treatment.
- Shared controls retain measured field/button dimensions, continuous corners, focus outlines, native text centering and accessible targets. A later local override must not defeat these tokens.

### Bookings

- Custom fixed Bookings header with New booking, Upcoming/Past segments, flat visit rows, circular channel icons and a list summary/divider based on Wise Payment requests.
- Dental service, UK date/time, channel, location, clinician/family and status remain visible. Detail navigation, cancellation policy/confirmation/mutation, refresh and pagination remain wired to existing behavior.
- Draft holds are excluded. Completed, missed and cancelled visits appear in Past even if future dated; in-progress visits remain Upcoming.
- Cached visits remain visible after failed refresh, with simple inline Retry. Initial error is distinct from an empty list. Load more remains possible when the selected filter has no currently loaded matches.
- Reference-led dental calendar artwork was generated in Gemini with the actual Wise empty screenshot attached, then finished by OpenAI with transparency.
- Final refinements: 4pt segmented inset, 36pt selected capsule inside a 44pt track, 220pt artwork canvas accounting for transparent margins, 20/26pt empty title, 16/24pt empty/error body, concise dental copy and 24pt error glyph inside a 48pt circle.
- Ten native states freshly captured: Upcoming, Past, empty Upcoming, empty Past, no upcoming with history, loading, initial error, cached error, long treatment/family names and cancellation confirmation. An earlier incorrect Past frame was replaced; all ten final capture hashes are distinct.
- Native prebuild startup was restored and visibly verified at the welcome screen. The original ignored review entry was byte-checked unchanged.

## Decisions that must not regress

1. Keep branding **Pav Dental**. Wise is a structural/visual reference, not financial product content to copy.
2. Use the native prebuild, never Expo Go, for final visual verification.
3. Preserve the accepted registration baseline and the latest Home/icon decisions. Earlier historical screenshots are not the current design authority.
4. **Do not restore the rejected keyboard-blending task:** no KeyboardActionBar/InputAccessoryView experiment, adaptive keyboard backgrounds, native background plugin, automatic appearance changes or app-wide dark-mode change. That task was explicitly reverted. The independent input-centering fix stays.
5. Keep country choices to the four UK countries for now.
6. Medical/consent sheets use draft Save/Close semantics. Keep complete consent statements and required validation. Clinical/legal text is not approved merely because its layout is accepted.
7. Required Home actions use real completion; optional suggestions use opening acknowledgement. Keep the maximum-three mixed queue and ordered account setup.
8. Keep original Wise icon geometry and approved specialist exceptions.
9. Retain backend ownership of patient/clinical data. Do not invent production clinics, appointments, health scores, prices or completed verification to make a screenshot look populated.
10. Do not relabel old screenshots as fresh or a mocked network result as live backend success.

## Code map

| Area | Main files inside `pavdental/` |
| --- | --- |
| Shared geometry/type | `src/theme/controls.ts`, `typography.ts`, `colors.ts`, `spacing.ts`; `src/components/input.tsx`, `button.tsx`, `otp-input.tsx`, `themed-text.tsx`, `icon-button.tsx`, `flow-header.tsx` |
| Icons | `src/components/app-icon.tsx`, `wise-icon-map.ts`, `wise-icon-data.ts`; `assets/icons/wise/` |
| Welcome/auth | `src/app/(auth)/`; `src/features/auth/auth-form.tsx`, `auth-visuals.ts`; `src/app/_layout.tsx` |
| Setup | `src/app/onboarding/`; `src/features/onboarding/address-search.ts`, `birth-date-fields.tsx`, `residence-country-field.tsx`, selection/detail-sheet helpers |
| Home queue | `src/features/onboarding/home-actions.ts`, `home-action-progress.ts`, `home-setup-actions.tsx`; profile layout acknowledgement wiring |
| Home | `src/app/(patient)/(tabs)/home.tsx`, `_layout.tsx` |
| Bookings | `src/app/(patient)/(tabs)/appointments.tsx`; existing shared booking status/labels/policy/query helpers |
| Artwork | `assets/registration-*.png`, `home-*.png`, `bookings-empty.png`, welcome assets |
| Native configuration | `app.json`; splash configuration requires a native regeneration/build to change the native launch screen |

Tests are under `src/__component__/` and `src/__tests__/`. Maestro selectors/stale-step entries were aligned with the actual flow; do not weaken assertions to make new layouts pass.

## Review evidence and how to open it

Persistent evidence is in `docs/visual-review/`. Every meaningful flow keeps references, actual captures, source/timestamp/hash metadata, crop sources and notes. Absolute `/tmp` or user paths in older provenance describe the original session; the committed images and manifests are the portable evidence.

| Review | Entry and notes |
| --- | --- |
| Registration | `registration-2026-11-29/index.html`, `controls.html`, `README.md`, `IMPLEMENTATION-HISTORY.md` |
| Navigation and queue iterations | `home-tabs-2026-11-30/index.html`, `overlay.html`, `README.md`, `home-actions/` |
| Latest Home / shared icons | `home-redesign-2026-11-30/index.html`, `DESIGN-NOTES.md`, `STATE-MATRIX.md`, `icons/`, `artwork/` |
| Latest Bookings | `bookings-2026-11-30/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-records.json`, `contact-sheet.png` |
| Records hub | `records-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Tooth chart | `tooth-chart-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Oral health activity | `oral-health-activity-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Treatment plans | `treatment-plans-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Prescriptions | `prescriptions-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Documents and payment plans | `documents-payment-plans-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Messages | `messages-2026-12-01/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Profile details | `profile-details-2026-12-02/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Profile security | `profile-security-2026-12-02/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Profile preferences | `profile-preferences-2026-12-02/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Appointment details | `appointment-details-2026-12-02/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Booking journey, part 1 | `booking-journey-2026-12-02/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Booking payment | `booking-payment-2026-12-03/index.html`, `DESIGN-NOTES.md`, `review-spec.json`, `index-captures.json`, `capture-log.txt` |
| Design audit | `design-audit-2026-12-04/DESIGN-NOTES.md`, `capture-log.txt`, `native/`, `references/` |

From `pavdental/`, run separate terminals:

```sh
python3 -m http.server 8768 --bind 127.0.0.1 --directory docs/visual-review/home-redesign-2026-11-30
python3 -m http.server 8766 --bind 127.0.0.1 --directory docs/visual-review/registration-2026-11-29
```

Open `http://localhost:8768/` for Home and `http://localhost:8768/bookings/` for Bookings. The latter uses a committed relative directory symlink. On systems without symlink support, serve `docs/visual-review` instead on another free loopback port and open `/bookings-2026-11-30/` directly. Registration is `http://localhost:8766/`. GitHub renders the Markdown and images, but local HTML controls need the local server; nothing has been publicly hosted.

The latest Bookings page has 11 screen pairs including before/after, plus two enlarged detail pairs. Its viewer preserves equal **point scale** instead of stretching different device widths. Source screenshots are 3x. Contact sheets are derived overviews only; originals remain unretouched.

During the latest pass, the native screens and actual image pairs were visually inspected. Served bytes/hashes and viewer JavaScript were verified. Interactive browser checks were limited by unavailable in-app browser access and Chrome focus changes; do not claim every viewer control was exercised in that pass. Earlier Home notes record their own browser verification.

## Reusable workflow for the next screen

The [portable skill](design-process/pav-native-design-match/SKILL.md) includes baseline, artwork, native-verification and comparison references plus `scripts/build_review.py`. It is a snapshot of the user skill, copied into the repository for handoff. A future agent can read it directly or install a personal copy; do not overwrite an existing newer skill blindly. Later supplied Wise icons supersede the historical baseline's older Iconsax guidance.

1. Identify the app, worktree, route, installed bundle and current user request. Read the existing implementation and its data/navigation behavior first.
2. Inspect the closest approved internal screen and the relevant actual Wise/Mobbin screen/flow. Save original reference screenshots with IDs/URLs and clearly label layout references versus exact targets.
3. Capture the current native screen before editing. Agree scope from the current instruction; do not redesign accepted areas by default.
4. Inspect real point sizes, font registration/weight, text wrapping, optical icon bounds, border/focus weight, radii and group gaps. Use enlarged crops with traceable source rectangles.
5. Implement at the narrowest shared/local level. Preserve actual queries, loading/cache/error states, validation, routes, accessibility and backend truth.
6. Reuse existing relevant artwork. If new art is needed, attach the **actual image** in Gemini (BG Chrome when available), inspect the output, retain the downloaded source and prompt, then give that output to OpenAI for the final transparent PNG. Check alpha holes, edge fringe, optical size and native placement. Prompts saying “like Wise” without an attachment do not satisfy the workflow.
7. Build/install the correct native prebuild and cold launch. Inspect settled states, real keyboards/sheets and meaningful edge cases. Never substitute a browser rendering or generated UI picture for native evidence.
8. Capture through the permitted device/computer tool. Save each screenshot before changing state; verify the saved image. This avoids the asynchronous screenshot action recording the next tab instead.
9. Update paired gallery/manifests and all affected states. A global font/icon/control change needs a broader refresh than a local page change. Use accurate timestamps and source revisions; hashes alone do not prove freshness.
10. Run required checks, restore ignored startup overrides, verify normal welcome/auth entry and record remaining intentional domain/OS differences.

## Native prebuild reproduction

Use macOS, Xcode and an available iOS simulator with the app's current native dependencies. Install mobile dependencies from its own lockfile (`npm ci` in `pavdental/`); there is no root workspace install. The historical worktree used a local `node_modules` symlink, which is deliberately excluded from Git.

For a fresh native development build use the app's established `npm run ios` workflow. This can regenerate native files and requires the appropriate local environment. Native directories are ignored. Do not assume an old `.app` is compatible after dependency/configuration changes. Use `eas.json` profiles deliberately; no new EAS/paid build or store/OTA publication was performed for this handoff.

For repeatable **isolated simulator-only** Bookings previews, templates are committed at [design-process/native-review](design-process/native-review/). They replace network/storage with synthetic review data, leave real native rendering/modules in place, and write only an ignored `.expo/` entry. They are not production authentication, delivery or consent verification.

```sh
# From pavdental/:
python3 docs/design-process/native-review/prepare-bookings.py empty
# States: populated, empty, past-only, loading, error, cached-error, long, many

# Set these to a disposable copy of a compatible simulator app and a booted UUID.
# Discover UUIDs with: xcrun simctl list devices available
export PAV_REVIEW_APP=/absolute/path/to/disposable/PavDental.app
export PAV_REVIEW_SIMULATOR=actual-booted-simulator-uuid
bash docs/design-process/native-review/refresh-ios-prebuild.sh .expo/bookings-review-entry.cjs
```

The helper rejects non-simulator bundles, exports with `EXPO_PUBLIC_API_URL=https://example.test`, signs the disposable simulator app, installs and cold launches it. It does not capture UI, interact with the device or bypass any approval. Bookings dates are generated relative to the capture day, so they remain representative; archived screenshots retain their actual original dates.

The home and registration templates must be copied into `.expo/` before bundling because their relative imports expect that entry location. Their values are synthetic examples. The historical Home template uses archived example appointment dates; adjust only isolated fixture dates/states before new Home captures. Never import these templates from production `index.ts` or expose a review route in production.

After review, rebuild/reinstall with the normal production entry (`index.ts`) or restore the exact original ignored review entry if continuing the established visual workflow. Verify the visible normal starting route. CLI build/install is separate from UI automation: use permitted CUA/device tools for interaction/capture, not shell-generated UI events.

## Validation and practical limits

Required mobile commands:

```sh
npx tsc --noEmit
npm run lint
npm run test:all
```

The publication pass re-runs these against the complete worktree. Full lint revealed five exported shared auth styles falsely flagged as locally unused; their consumers were confirmed, and the export was expressed as a typed shared token object without changing rendered values or disabling rules. Final results are recorded in [VALIDATION.md](VALIDATION.md). Existing warnings remain visible; no test was skipped, weakened or deleted to pass.

Native evidence uses iPhone 17 Pro / iOS 26.5 at 1206 × 2622 pixels, 3x, in `com.pavdental.app`. It covers actual rendering/local interaction with synthetic data. It does **not** certify Android, all screen sizes/Dynamic Type settings, live email/SMS, backend booking/cancellation/refunds, payment capture, final consent acceptance or real patient journeys. Existing native scrolling limitations in lower Home captures are documented in its state matrix. Screenshot acceptance does not constitute release or clinical/legal approval.

## Next steps, in order

1. **Review this branch and handoff on GitHub.** Inspect the latest Home and Bookings comparisons and registration history. Keep older captures visibly historical. Merge only through the owner's normal PR process after required CI/review; publishing this branch does not authorize a merge.
2. **Records, Messages, all of Profile, the appointment detail screens and the practitioner and time steps of booking are done; the booking payment summary and confirmation are next.** The Records hub, tooth chart, oral health activity, treatment plans, prescriptions, documents and payment plans each had a pass on 1 December 2026 (stacked PRs #227–#233). The chart still needs a clinician to review how prominent decay is, plus larger-text and small-screen checks. Backend follow-up for the brushing week reset and double counting is in PR #230. Owner decision applied: the plan read-confirmation box now starts unticked. Messages (inbox, full-screen compose, conversation) had its pass the same day. The emergency contact save was broken against the server until backend PR #235 (relationship and second number), so the profile details PR should merge after it. "Sign out all other devices" could sign out the wrong device until backend PR #237 (the server now says which session is current), so the profile security PR should merge after that. Next: the booking payment summary and confirmation (`summary.tsx`, `confirmed.tsx`), which handle the deposit and Stripe and need extra care. Only the Bookings list page was redesigned in that area; its linked downstream screens are not claimed to match Wise yet.
3. **Apply the same reference → implementation → prebuild → paired-capture loop** to the chosen area. Preserve accepted shared controls, navigation and the clinical meaning of dental content.
4. **Run real staging acceptance with synthetic accounts:** email-first login, email/SMS request/verify, skip/resume setup, saved country/DOB/address, medical draft Save/Close, consent gating, dynamic Home queue, booking/catalog/detail/pagination and cancellation policy behavior. Respect final-action approval requirements. Record real service failures rather than hiding them with fixtures.
5. **Verify additional native configurations:** Android prebuild, smaller iPhone, larger text, keyboard/sheet clipping, accessibility navigation and reduced-motion behavior where relevant. Rebuild the native splash to validate the updated `app.json`; JS-only shell refresh does not establish the native launch-screen update.
6. **Address remaining lint warnings as a separately scoped maintenance task.** Do not raise thresholds or remove behavior/tests. Current publication validation distinguishes zero lint errors from remaining warnings.
7. **Prepare a release only when explicitly requested:** review CI, environment/keys, backend readiness, signing and clinical/legal wording through the responsible owners. No payment-policy or database migration change was made here.

## Instructions for the next agent

- Begin with `git status`, branch/worktree identity and this document. Do not reset, clean, stash away or overwrite existing work to obtain a tidy tree.
- Keep `backend/`, `website/` and `admin-dashboard/` data ownership and separate installs/checks intact. Ask before destructive migration, payment-policy change, feature deletion, paid service or clinical/legal decision.
- Follow the current owner's latest instructions over historical workflow suggestions. Do authorized reversible work without repeatedly asking for confirmation.
- Use synthetic `@example.test` identities. Never put real health/contact data, secrets, `.env`, native binaries, dependency directories or credentials into captures or commits.
- Use vendored icons/fonts and recorded artwork provenance. Do not depend on another machine's scratch folder, personal skill location, `/tmp` app or simulator UUID.
- If Figma is unavailable, use the approved Mobbin/reference evidence and local review page. Figma screenshot uploads are not required for the current review workflow.
- If a preview window closes, report the exact blocker, continue independent checks/documentation, and resume captures when it reopens. Do not invent the missing screenshots.
- Give the owner a concise final result with the review/GitHub link, actual check results and any material remaining limits. Detailed history belongs in these Markdown notes.

# Earlier iteration · superseded by the final pass below

The owner authorized a redesign of the whole homepage using the linked Wise Home flow, explicitly saying the incumbent homepage was not final. This supersedes the earlier instruction to freeze the homepage header. Patient tabs, accepted registration screens, shared input/button typography and backend data ownership remain unchanged.

Patient job: see required account actions or the next visit, choose clinic/video/van care, and reach records/help. Done means reaching the existing booking, appointment, record or support destination.

The selected reference is Wise Home flow 7848a738-e6f7-4d92-8e6d-70b40270fd9d. Its ten frames were inspected in Chrome, and originals retrieved through the Mobbin connector. References are structural examples from a finance app; all domain content remains Pav Dental.

Moves: profile/benefits row and compact booking pills; horizontal care/visit overview; flat appointment activity; a large illustrated dental-van feature; treatment and record rows lower down. Setup retains the exact three-card mixed Actions queue, saved-item filtering, optional acknowledgement without saving and completion only after required work and Optional acknowledgement.

Existing routes remain reachable, including emergency triage, van tracking, video booking and the 3D dental chart. Appointment state comes from shared status helpers. No fictitious health score, clinic, appointment, deposit ratio or balance enters production source.

The accepted location-map artwork assets/welcome-van.webp is reused for the same home-visit subject. No new raster artwork or generated UI mockup was necessary. Existing Inter and Wise Heavy fonts and the established outline family remain in use. No new dependency.

Native review uses the existing compatible simulator prebuild, not Expo Go. Synthetic API/storage fixtures are ignored and separate from production; screenshot appointments, names, points and prices are examples for visual verification, not live patient data.

## Final verification

Refined Inter heading/row weights, 32pt visible capsule controls with expanded touch areas, 258pt horizontal overview cards, 16pt overview corners, outline icon circles and the large forest feature panel. The new safe-area container keeps scrolled content out of the status bar without moving the resting layout. The accepted shared tabs and registration controls were not redesigned.

Initial loading, initial failures, empty data and cached refresh failures remain distinct. Appointment/service cache stays visible and actionable during a failed background refresh. The focused regression suite checks navigation, eligible upcoming appointments, service filtering/channel selection and retry/cache behavior. A review agent checked these cache and touch-target fixes.

Native iPhone 17 Pro / iOS 26.5 inspection covered new-user mixed Actions, Optional, populated overview, treatment filtering, appointment navigation, the illustrated home-visit panel and lower records/help. The paired page contains six fresh native captures plus a frozen earlier before image. Review-only data is synthetic. Populated captures precede a lint-only move of the unchanged 8pt content padding into StyleSheet; final new-user captures include that refactor. No pixels were retouched. Original capture names, timestamps and hashes are recorded.

An interim native cached-refresh-error screen was also inspected before the final safe-area correction; it is retained separately as earlier evidence, outside the current comparison pairs. It verifies retained service rows, not backend delivery.

Checks: TypeScript passed; targeted ESLint passed without warnings; git diff --check passed; npm run test:all passed, including 49 component suites / 248 tests. The Maestro chart assertion now checks its actual “Clean progress” destination title instead of the removed homepage subtitle; no assertion was skipped.

The normal review entry was byte-checked unchanged and its compatible native prebuild reinstalled after isolated captures. Chrome inspection verified paired images, zoom and pair navigation; served file bytes and capture hashes were checked. The page uses equal point scale in its inspector (3x source pixels per point), while thumbnails fit their columns.

Intentional differences: Pav uses booking, dental van and messages instead of money actions; its real appointment/service data replaces balances; existing Pav map artwork and green palette replace Wise investment artwork. There is no invented clinical score or sample production data.


# Final owner-directed refinement · 30 November 2026

This section supersedes the earlier iteration above. The avatar, points and notification header stays fixed while the greeting and homepage body scroll. The Message us shortcut was removed; the global Messages tab remains. Empty appointments show a dashed New booking card with a geometric plus and existing booking navigation. Checking visits, initial failure, cached refresh failure and active appointments remain distinct.

Actions/Optional filter pills are removed. One dynamic queue combines required work first and optional suggestions, with at most three cards. Required work persists until complete. Optional suggestions remain until their destination has opened, without requiring a save; previously opened or already populated items are suppressed. The legacy Optional acknowledgement cannot hide unvisited suggestions. Passcode/profile introduction ordering and existing required phone verification remain intact.

Records and support destinations now sit inside Do more with Pav Dental: dental chart, family, records, urgent dental help, help/contact and van visits. Existing routes, emergency triage and independent dismiss controls remain. Cards are 208 × 232pt, radius 16pt, rail gap 12pt, padding 16pt, title 20/24pt and illustration box 180 × 150pt. The obsolete records-section margin was removed: the final gap above tabs is 32pt. Card dismiss targets remain 44pt with a visible 24pt circle. Overview circles are 48pt, labels 18/24pt; muted circle outlines use #D6D6D3. The measured dashed outline replaces percentage SVG sizing so the New booking border is not clipped.

Artwork: the actual original Wise Do more frame was attached to Gemini in BG Chrome, alongside the prior approved visual context. Six dental subjects were generated, then OpenAI produced individual transparent PNGs. The owner asked for unique first two concepts: these were regenerated as a dental arch with magenta orbit accents and a golden heart containing three family profiles. OpenAI finished both replacements. Final prompts, source images and hashes are in artwork/provenance.json; earlier concepts are explicitly superseded. Production and review copies of all six final assets have matching hashes. The existing approved map artwork remains for the home-visit feature.

The final native captures use the compatible iOS prebuild on iPhone 17 Pro / iOS 26.5, never Expo Go. Synthetic API/storage fixtures supply known account, visit and service states. Because Device Hub's wheel/drag control is unreliable, an ignored native initial-viewport harness positions the actual production ScrollViews for lower-screen and carousel previews. These are native renders, not image composites or retouched screenshots. AX navigation also verified the fixed header while changing body positions. This does not certify swipe physics or live backend delivery.

The final gallery pairs current captures with Wise originals at equal source point scale and retains the earlier page separately. Device widths differ (Pav 402pt, Wise approximately 393pt); financial content, OS safe areas and dental destinations are intentional differences. The full state evidence and verification limits are in STATE-MATRIX.md. Normal review startup is restored after capture; production routing is unchanged.

Final checks: TypeScript and targeted ESLint passed; npm run test:all passed with 49 suites / 260 tests. Tests cover domain statuses and date ordering, loading/error/cache recovery, booking and service routes, category filtering, six merged destinations, dismissals and the required/optional setup queue. No tests were skipped or weakened. Clinical/urgent wording and routes were retained.


# Global Wise icon migration

The owner supplied the local Wise library and approved specialist exceptions. This supersedes earlier icon-family notes. AppIcon now maps 81 semantic names to 71 original Wise glyphs; 15 unmatched specialist names retain their existing symbols. Header, tabs, setup cards, plus, close and search now share the same renderer. No fonts, colors, artwork, touch targets or navigation were redesigned. Current native icon sheets and homepage/profile/form evidence are in icons/. Other earlier state captures remain labelled as predating this shared icon change. Full checks passed: TypeScript, targeted lint, 49 component suites / 260 tests, plus source integrity checks.


# Final optical pass against Wise

Original reference frames 01, 10 and the supplied New-card frame were re-inspected alongside the actual Wise-icon prebuild captures. The supplied Neptune glyphs retain their original filled paths, viewBoxes and weight; no artificial thinning or tracing was introduced. The current library differs from the older Mobbin set in some silhouettes, including its compact house.

Three local corrections: the carousel close box is 16pt (previously 20pt), producing approximately 11.6pt ink rather than 14.5pt. Its 24pt circle now sits 8pt from each card edge instead of 10pt, while the full 44pt target remains unchanged. The overview icon-circle/label gap is 8pt (previously 10pt). The Home tab uses a 28pt box for the supplied 18-unit house ink, yielding a 21pt visible glyph; other tabs remain 24pt. The tab bar, border, label metrics, safe areas and header remain unchanged.

Equal-point close-control crops show the Wise original, earlier Pav control and final native control. Source rectangles/hashes are recorded in icon-detail-crops/manifest.json; only cropping was performed, with no pixel retouching. Relevant homepage states are re-captured after the final changes. Native review uses actual production components with isolated synthetic API/storage data and the existing ignored initial-viewport harness. This verifies rendered geometry, not live backend delivery or swipe physics.

TypeScript and targeted ESLint passed. The full required suite passed, including 49 component suites / 260 tests. No behavior or artwork changes were necessary for this pass.

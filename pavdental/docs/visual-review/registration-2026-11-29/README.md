# Registration visual review — 29 November 2026

Full process and owner-directed iteration history: [Registration implementation history](IMPLEMENTATION-HISTORY.md). The owner accepted the current flow for now on 30 November 2026.

Native iPhone 17 Pro, iOS 26.5 prebuild. No Expo Go. All captures use an offline synthetic API fixture (preview@example.test, Alex Morgan); no patient data or real email/SMS delivery. Fixture lives in ignored .expo/registration-review-entry.cjs and is not a production entry point.

Verified: email, names, optional UK phone, password, keyboard states, registration, email verification rejection/retry, verified account, native authentication prompt/cancellation, profile details, address, medical history, consents and completion. Native Face ID authentication succeeded on the polished prebuild; the protected-account screen is included as app-lock-enabled.png.

## Artwork provenance

Generated with Gemini in Chrome BG, with the corresponding Wise reference artwork screenshot attached. Then regenerated with OpenAI ImageGen using the Gemini output as the reference and transparent_background=true. Final 1254 × 1254 RGBA assets: assets/registration-email.png and assets/registration-security.png.

Envelope Gemini prompt:
> Generate an original standalone open turquoise envelope holding a cream @ card, using the envelope in my attached reference image as the art-direction reference. Chunky hand-sculpted three-dimensional object, thick folded edges, irregular painterly translucent resin texture, mottled cyan teal and lime pigments, playful tactile appearance, subtle three-quarter tilt. Match the reference closely in material and silhouette. White background, no shadow, no other objects, no UI, no text except @. Square image with generous margins.

Security Gemini prompt:
> Create a second standalone original illustration for the Pav Dental account-protection success screen. Use the NEWLY attached screenshot as the reference: the thick folded green checkmark near the top, not the UI. Generate one large three-dimensional checkmark sculpted from folded translucent resin with broad flat facets, hand-painted mottled mint, lime, turquoise and pale yellow pigment, chunky asymmetric V shape, long rising right arm, short left arm, three-quarter perspective. Closely match the reference silhouette and tactile marbled texture, and the handmade material of our envelope. Center on pure white, no ground plane or shadow, no text, no interface, no frame, no extra objects. Square image, 20 percent clear margin. Generate the actual image.

OpenAI regeneration instructions (both assets):
> Regenerate the attached Gemini illustration as a standalone transparent-background asset. Preserve its silhouette, proportions, three-dimensional folded form, marbled hand-painted translucent resin material and turquoise/lime/cream palette. Remove the white background and ground shadow completely. Center the object in a square canvas with about 10 percent transparent margin. No interface, frame, additional objects or fake checkerboard. For the envelope preserve the @ card; for the security asset preserve the asymmetric green checkmark.

## Side-by-side references

The review now bundles all 33 original high-resolution Wise signup screenshots from [Mobbin](https://mobbin.com/flows/24d9850e-a8df-40e4-8a6f-601c6fcb2910?tab=screens&utm_source=chatgpt&utm_medium=ai-assistant&utm_source_platform=mcp). `reference-map.json` records source screen IDs and pair mappings. Each native screen has a default reference; non-equivalent product steps are labeled as layout references. The viewer supports shared zoom, synchronized scrolling, and alternate reference selection.

## Final visual corrections

Corrected registration header spacing, hero artwork scale, uppercase display size and email line break, form-title hierarchy, action heights, primary/secondary action order, the full-width address keyboard action, consent footer placement and completion spacing. The app-lock success heading is now “App lock enabled”. All 20 native captures were refreshed; partial code, rejected code and passcode setup now show their actual states rather than later frames. Native Face ID success is captured.

Validation: `npx tsc --noEmit`, `npm run test:all` (including 40 component suites / 214 tests), and `git diff --check` passed.

Intentional differences: iOS 26.5 owns the keyboard and authentication prompt. Pav retains UK phone numbers, its optional referral field, existing sign-in entry, dedicated name step, dental history and consent content. Wise's financial setup screens are layout references for those product-specific steps, not specifications for removing functionality.

## Profile and address refinement

Profile creation now uses a top-aligned introduction, separate day/month/year fields and a month chooser. Removed progress bars from profile, address, medical-history and privacy/consent screens; retained simple back controls. Tightened label gaps and flattened clinical/consent cards into lighter divided rows without changing their wording.

Address follows search → result → confirmation, with manual entry always available. Uses the existing expo-location native geocoder on explicit search, with UK filtering, deduplication, a timeout and stale-result protection. No device position is read. A postcode lookup never invents a house number from its centroid. Native lookup of the public UK postcode SW1A 1AA returned London on the prebuild; clinical fixture data remains synthetic.

The 24-pair review includes search, results, confirmation and month selection. Final consent submission was blocked by automatic approval review as a potentially legally binding health-data/treatment agreement. It was left unsubmitted. Completion/home use the earlier verified captures of those unchanged screens.

### Artwork refinement

OpenAI regenerated the Gemini-derived envelope against the original Wise screenshot, retaining transparency while replacing the cream card/glossy resin with a turquoise card and a matte painted texture. Final asset: assets/registration-email.png.

Refinement prompt:
> Refine our standalone envelope illustration in the first image, which originated from Gemini, to closely match the artwork only in the second reference screenshot. Output one transparent-background illustration, no UI. Replace the cream card with a turquoise cyan card and deep blue @. Change the glossy resin finish to matte, tactile, hand-painted plaster/paper with mottled cyan, teal, subtle lavender and pale green pigments. Reduce specular shine. Mostly front-facing, slightly leaning right, broad folded sides, tall turquoise @ card and triangular rear flap. Match compact near-square proportions, angle and irregular edges. Painted depth, not glass reflections. Center in a square canvas with ten percent true transparent margin. No ground shadow, checkerboard or white background. Reproduce none of the screenshot interface.

## Wise spacing refinement

Address heading is now 30/34pt after removing the shared 24pt override. Search icon is 24pt with a 2pt stroke. Search/manual-entry gap is 8pt, with 24pt before the back link. Country of residence appears before DOB; UK is the current supported address region. Medical history and consents share 48pt neutral icon circles, 16/22pt row headings and 14/20pt descriptions. Required/optional labels are plain text; consent wording and values are retained. Consent action sits in a fixed footer, while the full legal descriptions scroll. Warnings use plain text; current code errors take precedence over older delivery warnings.

Completion uses Wise's next-step layout with functioning video and van booking links, plus home exploration. Native video catalogue navigation verified with an offline service array; no booking or consent submitted. Completion preview was opened directly through the app link. Country selection is UK-only; no unsupported international registration is implied.

Validation: full app checks passed, 44 component suites / 225 tests; TypeScript and diff whitespace checks passed. Changed screens captured from the iPhone 17 Pro native prebuild. Older unchanged welcome/auth/home captures retained.

Final capture audit: header layers retained as native views and placed above scrolling content. Address confirmation and medical/consent captures replaced after checking controls in the installed prebuild. Code-error capture verifies only the current error appears. Final component run: 44 suites / 225 tests passed.

Final optical address adjustment after side-by-side inspection: 33/36pt title to match the reference title width in the native system font; header moved up 8pt, header/form gap reduced 4pt, 52pt manual-entry button, and back-link margin reduced 12pt. Earlier 30pt values above describe the intermediate pass. Address tests remain passing.

## Country dropdown and picker audit

Country of residence now opens a native React Native selection sheet from a 48pt bordered dropdown with a 20pt chevron. The owner selected UK-only for now; United Kingdom remains checked and selecting it dismisses the sheet without resetting DOB. No new country data contract or international address support added.

The profile title is 33/36pt to match the visible reference width. The extra introduction sentence is removed and header/form gaps tightened. DOB segments use 1:2.2:1 widths with 16pt gaps, regular-weight sublabels and 20pt chevrons. Country and month selectors share an inset 32pt-corner sheet, a 32pt close circle, 24pt title, 80pt rows and 24pt radios. Month typography is now semibold.

Completion title reduced to 29/32pt based on measured reference/native ink widths (268.4pt reference versus 278.1pt before correction). Introduction/card gaps tightened and icon circles changed to white. Functional video/van/home actions retained.

Validation: full required app checks passed, 44 component suites / 226 tests. TypeScript passed. New regression verifies residence selection retains entered birth details. Native iPhone 17 Pro prebuild verifies opening, selecting and dismissing country, month selection, DOB keyboard and continuation to address. No consents submitted.

## 30 November · Passcode and profile heroes

Screens 10 and 13 now use screen 09 Email verified as the visual authority: the shared 240pt artwork box, 24pt artwork/title gap, 48/44pt Wise Heavy uppercase heading, centered 16/22pt body and 48pt actions. The close row is compensated in the top inset, keeping artwork aligned. Real device authentication and profile/skip navigation are retained.

Gemini conversation: https://gemini.google.com/app/04fa5746fea3e2d9

The actual `assets/registration-email.png` was attached as the style reference before generating these images. Gemini source downloads:
- `/Users/hhello/Downloads/Gemini_Generated_Image_9awlh99awlh99awl.jpeg` (passcode).
- `/Users/hhello/Downloads/Gemini_Generated_Image_4qzqzu4qzqzu4qzq.jpeg` (profile).

Gemini prompt, passcode: Generate a standalone passcode setup illustration using the newly attached turquoise envelope as the strict style reference. One chunky rounded closed padlock, turquoise body, thick sky-blue shackle, deep cobalt inset with four round passcode dots. Match tactile matte hand-painted plaster/paper, mottled cyan, teal, pale green and lavender, irregular sculpted edges, soft painterly shading, compact 3D depth and gentle three-quarter tilt. Centered square canvas, 12% margin, pure white background for extraction. No ground shadow, people, UI, phone, border, words, letters, numbers, branding, gloss, glass or photorealism.

Gemini prompt, profile: Generate a standalone profile introduction illustration using the attached envelope as the strict style reference. One chunky rounded patient profile card, pale turquoise front, sculpted cobalt generic head-and-shoulders silhouette, three short raised record lines and mint tab. No personal details or text. Match the envelope’s matte painted plaster/paper, mottled cyan, teal, pale green and lavender, irregular edges, soft shading and three-quarter tilt. Centered square, 12% margin, pure white background. No shadow, people, UI, phone, border, words, letters, numbers, branding, envelope, padlock or gloss.

OpenAI final-edit prompts (each Gemini image supplied separately): Finalize the supplied Gemini artwork as a production transparent PNG. Preserve its subject, features, composition, angle, palette and tactile matte painted paper/plaster texture. Remove all white background (including inside the padlock shackle), ground shadow and generator mark. Refine edges without white fringe. Center the complete object on a square transparent canvas with about 12% margin, no cropping, text, extra objects or gloss.

OpenAI originals:
- `/Users/hhello/.codex/generated_images/01a22740-3e04-7f80-9303-6e778ab5a4cb/exec-791b7364-4216-4267-81b4-f05222acad93.png`
- `/Users/hhello/.codex/generated_images/01a22740-3e04-7f80-9303-6e778ab5a4cb/exec-3597aa1d-651b-4b83-b2b9-b21c6bc6b666.png`

Final app assets: `assets/registration-passcode.png`, `assets/registration-profile.png`. Both have alpha transparency.

Validation: typecheck passed; all 44 suites / 226 tests passed. Refreshed native prebuild captures for 09, 10 and 13 on iPhone 17 Pro / iOS 26.5. Verified Continue → Passcode setup → Skip → Profile introduction, with aligned artwork/title and visible primary/secondary actions.

## 30 November · Address search motion

Screen 18 now matches the compact Wise results composition: the introduction collapses on input focus (240ms cubic ease-out), loading stays inside the field beside a filled clear control, and result rows crossfade in over 180ms. Secondary actions move over 220ms as the list arrives. These animations use the existing Reanimated UI runtime. Reduce Motion removes the large collapse animation; state feedback remains available. No artificial network delay or fabricated search result is used. Searches still require explicit submission; edits, clearing and manual entry invalidate pending results. Duplicate searches are blocked while pending.

Native iPhone 17 Pro / iOS 26.5 verification used `SW1A 1AA` with the real native geocoder: field loading, results, native software keyboard remaining after Search, clear and manual entry availability. The motion preview is trimmed from the original native Device Hub recording to remove idle time; frames are not retimed. The screenshots are fresh native captures. The Wise source available here is a static screenshot, so exact reference animation timing cannot be measured from it.

Checks: TypeScript passed, full test suite 44 suites / 227 tests passed, including loading, duplicate-search blocking and clear-while-pending regression coverage.

30 November: Hide Enter address manually and the text Go back action while the native search keyboard is open; restore both on dismissal. Top back arrow retained. Verified both states in the prebuild and refreshed screen 18. Typecheck and all four address-search component tests passed. The older motion recording is labeled as predating this change.

## 30 November · Medical, privacy and UK-country detail sheets

Medical history and Privacy and consents now use arrow rows. Short overview summaries lead to inset detail sheets. The shared sheet uses 8pt horizontal inset, 32pt corners, a 32pt close control, a 24/30pt heading and a 48pt green save action. Switches and the existing relevant text inputs appear inside the sheets. Save applies a local choice; close discards unsaved edits. Required consent checks and the complete existing consent statements remain unchanged. No consent was granted or submitted during native visual verification.

The country selector offers England, Scotland, Wales and Northern Ireland, with no country assumed initially. Selection is held in the onboarding draft; the existing backend address flow remains UK-based. Native selection and checked-state behavior were verified.

Wise references inspected through Mobbin, downloaded at full resolution:
- [Edit name form sheet](https://mobbin.com/screens/c9bd6728-1711-4030-8f11-42399e0acffb): `references/wise-edit-name.webp`.
- [Appearance radio sheet](https://mobbin.com/screens/f49eb4fb-358a-4c11-a574-800a8017a32a): `references/wise-appearance.webp`.
- [Language informational sheet](https://mobbin.com/screens/c16d34a1-71ab-4049-8a59-8b44e106ff5c): `references/wise-language.webp`.

These are layout references; their financial/settings content differs from the dental forms. Screens 14–16, 21–22 and 26 are refreshed; 27–28 show the new detail sheets. All captures are from the native iPhone 17 Pro / iOS 26.5 prebuild. An ignored local review entry temporarily opened the relevant screen at launch after Device Hub coordinate interaction failed; ordinary app routing and the review entry’s original startup were restored after capture.

Validation: TypeScript passed; all 45 component suites / 231 tests passed. Existing non-component checks passed during the full test run. Targeted lint: no errors, one pre-existing inline-style warning in profile.tsx. Interaction coverage includes saving and cancelling medical drafts, GP entry, unchanged full consent text, required-consent gating, and switching between the four UK countries without resetting DOB input.


## Shared control review · 30 November 2026

Removed consent-row descriptions while retaining full statements inside the sheets. Shared fields are 48pt high with 10pt continuous corners, 16pt inset and a separate 1pt resting / 3pt focus outline. Form actions are 52pt; compact sheet actions are 48pt. Capsules derive their radius from rendered height. Shared text uses static Inter v4.1 regular, medium, semibold and bold files from the official rsms/inter release, under the bundled OFL license. Wise’s published @transferwise/neptune-tokens 8.27.1 English font tokens specify Inter for regular UI typography. WiseHeavy display artwork headings remain separate.

`controls.html` contains actual screenshot crops with a common point scale at 100–400%, including resting/focused fields, form and sheet actions, and close controls. Crops are not retouched; the manifest records source rectangles at 3×. Fresh captures are email keyboard hidden/focused, medical overview, privacy overview, consent detail, and GP input sheet. Other full-flow captures explicitly retain the earlier revision. The empty email capture still has focus with the keyboard hidden; the GP sheet provides the true resting-field comparison. Different device widths, OS keyboard versions and compressed references prevent an exact pixel-equivalence claim.

Verification: native prebuild on iPhone 17 Pro / iOS 26.5; input text remains centered with a 3pt focus outline; consent detail opened and closed without selecting consent; normal fixture startup restored after capture. `npx tsc --noEmit` and `npm run test:all` passed (45 component suites, 231 tests, plus the scripted suites). Targeted lint has zero errors and one existing inline-style warning in Button.


## Full screenshot refresh · 30 November 2026

This pass supersedes the earlier partial-refresh notes above. All 28 comparison screenshots, plus the additional GP input-sheet source used for enlarged field comparisons, were captured again in the native prebuild on iPhone 17 Pro / iOS 26.5. Each entry records its source screenshot filename, UTC capture time and SHA-256. No consent was submitted: completion is an isolated synthetic preview route. The original ignored offline-review startup fixture was restored after capture.

The visual audit covered the full flow against the saved Wise references, including resting/focused fields, labels, action heights, continuous field corners, capsule buttons, radio sheets, medical and privacy sheets, artwork headings and native keyboards. Two additional shared fixes were made: verification boxes now use the same 3pt active outline, and close controls use an 11-unit diagonal with a 1.5-unit square-ended stroke in a 24-unit view box. This corrects the rotated-plus glyph’s narrow appearance without making it heavier than the reference. Icon backgrounds use half their diameter as the circular radius. Other icons retain the established Iconsax Linear family.

The number-pad capture was retaken after the keyboard finished rendering. Native Face ID was opened and completed with the simulator’s authorization event. Reference and app device widths differ; OS-owned keyboard shapes differ; product wording and medical content deliberately differ. Existing address-motion video is retained and explicitly labelled as an earlier timing reference. All still screenshots and enlarged crops use the current shared styles.

Validation: `npx tsc --noEmit`, `npm run test:all` (45 component suites / 231 tests plus scripted suites), targeted lint (zero errors), screenshot hash checks and comparison-page JavaScript syntax checks.


### Resend copy and country prefix refinement

Removed the resend-success sentence beginning “If … needs verifying” while retaining resend cooldowns and error handling. Both signup and text-code login keep the fixed +44 prefix outlined with the shared 3pt green focus border, 48pt height and continuous 10pt corners. Native signup verification confirmed the prefix stays outlined before the phone field is edited. Refreshed the phone, check-email, verification-entry and validation-error screenshots. TypeScript and the full test suite passed (45 component suites / 231 tests, plus scripted suites).

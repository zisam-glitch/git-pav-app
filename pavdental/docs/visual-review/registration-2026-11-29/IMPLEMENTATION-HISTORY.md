# Registration flow implementation and iteration history

Accepted for now by the owner on 30 November 2026.

The owner’s final assessment was: “the registration flow is perfect for now.” This records how we reached that version, including the requests, corrections, discarded approaches, measurement work, artwork process and native verification. Treat the current registration flow as the accepted baseline. Future changes should start from it and preserve the decisions below unless the owner asks otherwise.

The work belongs to the patient mobile app in `pavdental/`. The active illustrated implementation was in `/Users/hhello/.codex/worktrees/phase1-delivery/git-pav-app/pavdental`, rather than the older app at the main checkout path. This distinction mattered: early previews and source inspection could point at different versions.

Review the result at [Full flow comparison](http://127.0.0.1:8766/index.html) and [Enlarged controls](http://127.0.0.1:8766/controls.html). These local URLs require the review server to be running. The persistent files are `index.html`, `controls.html`, `reference-map.json`, `capture-manifest.json` and the screenshots in this folder.

## How the work developed

The following records the meaningful design and implementation passes in conversation order. A pass often required several native installs, UI checks and captures; those repeated checks are part of that pass, rather than separate product decisions.

| Pass | Owner’s direction or correction | What changed and what it established |
| --- | --- | --- |
| 1 | Make login match the onboarding/welcome flow and the supplied Figma reference, including small details. | Used the established welcome identity as the authority for the auth flow. Compared wording, icon size, icon backgrounds, type, spacing, input geometry and keyboard states. The initial Figma destination was the Untitled design file linked in the conversation. |
| 2 | Finish native keyboard verification; use Mobbin when Figma is unavailable; use the prebuild, not Expo Go. | Native iOS rendering became the verification target. Wise screens from Mobbin supplied more usable screen and sheet references. Native keyboard and device-authentication UI were kept real. |
| 3 | The installed app/source was the old version. | Resolved the mismatch between the old checkout and the illustrated implementation. Continued in the worktree containing the newer app and verified which binary was installed. A correct-looking screenshot from the wrong app was not sufficient evidence. |
| 4 | Login should initially ask only for email; an existing email leads to password. Reduce the input border and improve spacing above the keyboard and text-code option. | Made login email-first, then revealed the password step for an existing account. Refined field borders, full-width layout, recovery/text-code links and keyboard spacing. |
| 5 | Input text still looked vertically off-center, likely because of line height. | Removed forced line height from single-line native input text, removed extra vertical padding and used native vertical centering. Multiline inputs retained their own line-height and top-alignment rules. |
| 6 | Explain the curved number pad. | Established that the keyboard shape belongs to the iOS version. We matched app-owned controls around it, rather than drawing a fake keyboard. |
| 7 | Match signup as closely as login/welcome; generate artwork with Gemini using an actual reference, then finish it with OpenAI. Use Chrome BG. | Extended the same identity into registration. Artwork followed the requested two-stage generation workflow, with the actual reference attached instead of relying on a verbal style description alone. |
| 8 | Updating Figma through the browser was too slow for screenshot verification. Find a shared alternative. | Moved visual review to a local comparison page. Figma access/tool limits and repeated browser work made it inefficient as the screenshot transport. The review page became the working verification surface. |
| 9 | Put reference screenshots beside app screenshots; fix the visual mismatches. | Bundled the Wise references locally, mapped each to an app state and added paired review, zoom, alternate-reference selection and synchronized scrolling. Repeated audits could then use the same evidence. |
| 10 | Refine profile creation and Wise-style address search; remove progress from medical/privacy screens. | Built the profile/address sequence around clearer fields and selectors. Removed progress pills from these setup pages and retained compact navigation controls. Medical/privacy adopted the reference’s lighter row-based structure. |
| 11 | Address title was still too small and spacing/icon weight were off. Make completion like Wise, with dental actions. Simplify warnings. Put residence before DOB. | Corrected a shared 24pt title override that was defeating address sizing. Subsequent optical passes refined heading width and gaps. Completion became a next-action screen for Book online, Visit a dental van and exploration. Warnings became plain inline copy. Residence moved above date of birth. |
| 12 | Make country of residence a dropdown like Wise. UK-only for now. | Replaced a static residence value with a bordered field and an inset selection sheet. Initially interpreted the scope as one United Kingdom option. That interpretation was corrected later. |
| 13 | Make 10 Passcode setup and 13 Profile introduction like 09 Email verified, with relevant artwork in the same style. | Reused the approved hero layout, display type and artwork box. Generated a padlock and patient-profile card with the approved envelope attached as the style reference. Kept device authentication and real setup/skip navigation. |
| 14 | Make address results load and animate smoothly like the reference. | Added an in-field loading state, a compact focused/results composition, a 240ms header collapse and 180ms result fade. Search remained explicit; edits/clear invalidated stale results. No fabricated result or artificial network delay was added. |
| 15 | Revert all changes from the pasted keyboard task. | Rolled back that task’s keyboard-accessory/background experiment. This was a scoped rollback: the owner clarified that all changes from that pasted task should go, rather than undoing the entire registration redesign. See the rollback boundary below. |
| 16 | Remove Enter address manually and Go back when typing. | Hid those two secondary text actions while the search keyboard is visible and restored them on dismissal. Retained the top navigation arrow. |
| 17 | Medical history and Privacy/consents should use arrows, opening detailed sheets with switches/inputs. Country should be the four UK countries. | Moved choices into detail sheets with Save versus Close draft behavior. Added England, Scotland, Wales and Northern Ireland, with no assumed initial choice. Reused Wise’s form, radio and information-sheet patterns where each suited the task. |
| 18 | Consent-row descriptions are unnecessary; Required / Not selected is enough. Check fonts, weights, focus borders, radii and spacing globally at high zoom. | Removed overview descriptions while preserving complete consent wording inside the sheets. Audited shared controls rather than fixing each screen independently. Added actual Inter weights and shared measured control metrics. |
| 19 | Refresh all prebuild screenshots and inspect the comparison again. | Recaptured all 28 comparison states and the extra GP input sheet. Found verification boxes still used a 2pt focus border and close controls were too narrow. Corrected both, then recaptured affected states. |
| 20 | The new close icon was slightly too heavy at enlarged scale. | Compared real crops: the first replacement was about 16pt wide against roughly 13.7pt in the reference. Narrowed the cross and reduced its stroke. Final measured bounds were approximately 13.3pt in the native capture against 13.7pt in the compressed reference. Recaptured affected screens again. |
| 21 | A date-keyboard screenshot did not show the finished keyboard. | Identified a capture taken during the keyboard transition. Retook it only after the native number pad was visibly present. This was a screenshot-state issue, not a reason to change layout. |
| 22 | Remove “If preview@example.test needs verifying…” and keep the country-code box always bold/focused. | Removed that resend-success sentence while keeping cooldown and error handling. The fixed +44 box now always uses the shared 3pt green border and continuous corners in signup and text-code login. Refreshed phone, check-email, code-entry and validation-error captures. |
| 23 | Registration is perfect for now; write down the process and back-and-forth. | Recorded the accepted baseline and this implementation history. No additional interface redesign was needed for this documentation request. |

## The reference and measurement method

We began with the welcome/login flow as the visual authority, then used Wise references for the corresponding form and sheet patterns. We did not copy financial content into dental screens. Where the products differed, the comparison identified a layout reference rather than implying the screens should have identical content.

The saved Wise signup flow contains 33 source screens. `reference-map.json` records the default pairings, source screen IDs and the curated sheet references. Important sheet references were Wise Edit name for form sheets, Appearance for radio selection and Language for explanatory detail.

Small geometry differences were inspected in enlarged crops made from the real screenshots. The crops were not generated mockups or redrawn controls. Their source images and rectangles are recorded in `control-crops/manifest.json`.

The screenshots were compared at their native 3× scale. A 144px field corresponds to 48 points; a 156px form action corresponds to 52 points. We kept that distinction instead of scaling each screenshot to an arbitrary phone width and treating the resulting pixels as layout points. The Wise captures and app captures have different device widths, so equal point sizes do not imply equal full-screen pixel widths.

The useful loop was:

1. Compare a representative pair at ordinary size to catch hierarchy and wrapping.
2. Enlarge the relevant controls to inspect border weight, corner shape, text inset and icon bounds.
3. Trace the mismatch back to a shared component, token, local override or capture-state problem.
4. Fix that cause at the narrowest useful level.
5. Rebuild/reinstall or refresh the native bundle, restart the app and inspect the result.
6. Recapture every affected state and check the pair again.

One important cause was style ordering: the auth field style forced a 1pt border after the focus style had been applied. Another was a shared title override that made address headings smaller than intended. We fixed the underlying overrides instead of repeatedly increasing values on individual screens.

## The accepted shared styles

These are the current baseline, not a list of every intermediate value tried.

| Element | Accepted rule |
| --- | --- |
| Regular UI type | Inter v4.1 static Regular, Medium, SemiBold and Bold files; actual registered weight selected by ThemedText |
| Display headings | Existing Wise Heavy treatment; the illustrated heroes use 48/44pt uppercase type |
| Body | 16/22pt regular |
| Secondary content | 15/21pt or 14/20pt according to role |
| Field labels | 14/20pt semibold |
| Button labels | 16/24pt semibold |
| Shared input | 48pt high, 10pt continuous corners, 16pt horizontal text inset |
| Field outline | 1pt resting; 3pt focus/error; outline drawn independently of text layout |
| Single-line input text | No forced line height, zero vertical padding, native vertical centering |
| Standard form action | 52pt high |
| Compact sheet action | 48pt high |
| Pill radius | Half the actual rendered button height |
| Standard soft navigation circle | 40pt diameter, radius derived from diameter; sheet close controls use the smaller sheet treatment |
| Search | Rounded field; 24pt search glyph with a 2-unit stroke |
| Close cross | 11-unit diagonal span, 1.5-unit square-ended stroke in a 24-unit view box |
| Other icons | Established Iconsax Linear family, with semantic mappings retained |
| Palette | Forest ink #163300, green accent #9FE870, auth canvas #FDFBFC, neutral input border #868685 |
| Fixed +44 box | Always uses the 3pt green focus border, 48pt height and continuous 10pt corners |

Inter was selected after checking Wise’s published English typography tokens in `@transferwise/neptune-tokens` 8.27.1. Font files came from the official Inter v4.1 release, with the OFL license stored alongside them. ThemedText selects a real font file for each weight instead of relying on synthetic bold. Root font loading prevents a first-screen flash in a fallback face.

Input borders are an independent overlay. Making an outline thicker therefore does not reduce the text area or push its baseline sideways. That solved a class of focus-state jumps globally. Multiline inputs keep separate top-alignment rules.

Some page headings use measured local values rather than the generic title preset: profile and address were optically refined to approximately 33/36pt, and completion to 29/32pt. Those are intentional exceptions already present in the accepted flow.

## How the artwork was made

The owner requested Gemini first and OpenAI for the final transparent artwork. We followed that sequence, using Chrome BG for the Gemini work.

1. Locate the corresponding Wise artwork or the already-approved app artwork.
2. Attach that actual image to Gemini. Do not assume a prompt saying “same style” carries the reference.
3. Describe the new subject, material, palette, angle, proportions, margin and exclusions.
4. Download the generated result.
5. Give that result to OpenAI ImageGen as an image reference for the finishing edit.
6. Request a true transparent background, including internal openings such as the padlock shackle, and no ground shadow or white fringe.
7. Preserve the subject and composition while refining the painted texture and edge quality.
8. Inspect the output in the actual native hero layout. Adjust artwork presentation when necessary without stretching the image.

The visual language settled on chunky matte painted paper/plaster forms, mottled turquoise, cyan, teal, pale green and lavender, with cobalt details and restrained three-dimensional depth. An early envelope/card was too creamy and glossy. A later OpenAI edit used the original Wise screenshot to move it toward a turquoise card and a more matte painted surface.

The final subjects were the email envelope, security checkmark, passcode padlock and patient-profile card. For the padlock and profile card, the approved `assets/registration-email.png` was attached to Gemini as the strict style reference. This tied the new illustrations to the already-approved flow.

Production assets are `assets/registration-email.png`, `assets/registration-security.png`, `assets/registration-passcode.png` and `assets/registration-profile.png`. The existing [review README](README.md) retains the actual subject-specific Gemini prompts, OpenAI finishing prompts and available generation provenance. Reuse those prompts and assets rather than starting from an unrelated visual style.

## Final flow and behavior

The 28 comparison cards cover:

| Cards | States |
| --- | --- |
| 01–05 | Resting email, email keyboard, name entry, optional UK phone/referral entry and password |
| 06–09 | Check email, verification entry, validation error and email verified |
| 10–13 | Passcode introduction, native device authentication, app-lock success and profile introduction |
| 14–16 | Profile form, month picker and date keyboard |
| 17–20 | Address search, address results, address confirmation and address keyboard |
| 21–24 | Medical history, privacy/consents, registration completion and app home |
| 25–28 | Email-delivery warning, four-country dropdown, medical detail sheet and consent detail sheet |

An additional GP input-sheet screenshot supplies the enlarged resting-field comparison.

Login remains email-first. Signup collects the relevant account details and uses the existing backend contracts. Email resend retains cooldowns and failures, but the quoted resend-success sentence is gone. The initial sent-email helper copy is separate from that removed resend message.

Profile asks for residence before DOB. The residence options are England, Scotland, Wales and Northern Ireland. This does not introduce international address support: the existing address flow is UK-based.

Address search uses explicit submission and the existing native geocoder, not keystroke-by-keystroke transmission. Results are UK-filtered and deduplicated. A postcode result never invents a house number. Clearing/editing invalidates pending results; stale responses cannot replace current ones. The public test postcode SW1A 1AA returned London in native verification. All entered patient/profile details were synthetic.

When typing in address search, Enter address manually and the text Go back action are hidden; the top back arrow remains. The two secondary text actions return when the keyboard is dismissed. Header collapse, loading and result motion respect Reduce Motion.

Medical history and consent overview rows open detail sheets. Save applies a local draft; Close discards unsaved changes. Relevant medical switches and inputs live inside those sheets. Consent overview rows show the title and Required/Optional plus Selected/Not selected status. Full consent statements remain in the detail sheets, and required-consent validation remains in place.

Completion offers Book online, Visit a dental van and exploration. The financial reference supplied the arrangement, not the action wording. Passcode protection uses real device authentication rather than an app-drawn imitation of Face ID or a made-up authentication success.

## What was reversed or deliberately retained

The pasted keyboard task aimed to blend the green action bar with the rounded native keyboard across appearance/accessibility settings, using a shared keyboard action component and adaptive backgrounds. The owner then explicitly rolled back all changes from that task. Do not reintroduce its InputAccessoryView/KeyboardActionBar experiment, adaptive keyboard backgrounds, automatic appearance changes, native background plugin or app-wide dark-mode changes as part of this accepted registration work. The app remains configured for light appearance. The native input-text centering fix belongs to the accepted flow and was retained.

The country decision also changed during iteration: “UK-only” first became one United Kingdom option, then the owner clarified that the dropdown should contain the four UK countries. The latter is the accepted behavior.

The verification focus outline changed from 2pt to the shared 3pt. The close glyph went from a rotated plus that was too small, to an oversized/heavy replacement, then to the measured smaller square-ended cross. The final screenshot set includes the last version.

Native keyboard curves, key geometry and authentication prompts belong to iOS. We did not redraw them to look like an older reference OS. Product wording, optional referral input, UK phone prefix and dental-specific forms remain intentional differences from Wise.

An earlier attempt to submit final consent was blocked by automatic approval review because it could accept a binding health-data/treatment agreement. No final health-data or treatment consent was submitted during visual QA. Completion was subsequently opened through an isolated synthetic review route. Clinical/legal wording was preserved; visual acceptance does not substitute for clinical review of that wording.

## How native verification and capture worked

Verification used the installed Pav Dental prebuild on iPhone 17 Pro / iOS 26.5, not Expo Go. The native app shell and modules were retained while JavaScript/assets were refreshed for review. A full native rebuild is needed when native dependencies or configuration change; a JS/assets refresh is sufficient for the UI-only changes made in the later passes.

An ignored local entry, `.expo/registration-review-entry.cjs`, supplied synthetic network responses and in-memory storage for visual QA. It was not made the production entry point. It allowed isolated states to be previewed without creating real accounts, sending real email/SMS, using patient records or submitting consent. Native keyboard, geocoding and device authentication remained real where they were checked.

Opening the correct route required care. Setting an authenticated fixture too early could send the app to its role home before the desired auth route settled. The review-only startup sequence was adjusted to let routing settle first. Device Hub coordinate interaction and browser deep-link confirmation were also unreliable, so accessible native controls and temporary review startup routes were used instead. Normal app routing was not replaced with a review navigation system.

The later review-only bundle refresh used this sequence with the existing native app shell:

```sh
PAV_REVIEW_APP_PATH=/tmp/pav-signup-native/PavDental.app
PAV_REVIEW_SIMULATOR=booted

EXPO_PUBLIC_API_URL=https://example.test npx expo export:embed \
  --entry-file .expo/registration-review-entry.cjs \
  --platform ios --dev false \
  --bundle-output "$PAV_REVIEW_APP_PATH/main.jsbundle" \
  --assets-dest "$PAV_REVIEW_APP_PATH"

codesign --force --deep --sign - "$PAV_REVIEW_APP_PATH"
xcrun simctl terminate "$PAV_REVIEW_SIMULATOR" com.pavdental.app
xcrun simctl install "$PAV_REVIEW_SIMULATOR" "$PAV_REVIEW_APP_PATH"
xcrun simctl launch "$PAV_REVIEW_SIMULATOR" com.pavdental.app
```

In the actual sessions the selected simulator’s ID was supplied explicitly. A terminate call can report that the app is already stopped. The `.expo` fixture and `/tmp` app path are local review infrastructure; the fixture has to exist and use synthetic services before running that sequence. The production app entry remains the normal project entry.

After installing a refreshed bundle, we terminated and relaunched the app. Installation alone could leave the earlier in-memory app session active. We checked the visible screen before trusting a new capture.

Device Hub’s Screenshot control saved clean native screenshots. Native accessibility labels located controls and fields; simulator menu actions completed Face ID verification. We checked the returned state after actions, waited for the relevant UI to become visibly stable, and captured real states. The date keyboard required a retake because a transitional frame had initially been saved.

Each accepted screenshot was copied into this folder under its mapped screen name. `capture-manifest.json` records the source screenshot filename, UTC capture time and SHA-256. Source maps were updated alongside the images. Image cache keys in the comparison page changed when captures were refreshed, avoiding stale previews.

The normal ignored review entry startup was restored after isolated capture sessions. The installed preview was refreshed again from that restored entry.

The earlier address-motion video remains available as a timing reference and is explicitly labelled as older. The current still screenshots and enlarged control crops are the accepted visual evidence.

## Verification and files to preserve

The latest required mobile checks passed:

```sh
npx tsc --noEmit
npm run test:all
```

The full test command includes scripted checks and 45 component suites containing 231 tests. Relevant interaction coverage includes registration, email-first login, address search/stale results, DOB/country selection without losing entered values, medical draft save/cancel, required-consent gating, preserved consent text and completion navigation.

Targeted lint finished with zero errors; some existing warnings remain. Three unused style declarations in the edited auth screens were removed during the last refinement. Screenshot hashes, local HTTP responses, comparison JavaScript syntax and restored fixture startup were also checked. These checks support the reviewed UI and interactions; they do not claim that live email delivery or a production consent submission was exercised.

| Location in pavdental | Purpose |
| --- | --- |
| `src/theme/controls.ts`, `spacing.ts`, `typography.ts` | Shared geometry, role-based type and font selection |
| `src/components/input.tsx`, `button.tsx`, `themed-text.tsx` | Input alignment/outline, action geometry and real font weights |
| `src/components/app-icon.tsx`, `icon-button.tsx`, `otp-input.tsx` | Semantic icons, close geometry, circular controls and verification outlines |
| `src/features/auth/auth-form.tsx`, `auth-visuals.ts` | Auth field/hero presentation, canvas and keyboard-aware layout |
| `src/app/(auth)/sign-in.tsx`, `sign-up.tsx`, `otp.tsx`, `verify-email.tsx`, `account-created.tsx` | Account entry, phone prefix, verification and setup sequence |
| `src/app/onboarding/` | Profile, address, medical history, consents and completion |
| `src/features/onboarding/` | Country/month selectors, detail sheets, draft choices and search helpers |
| `assets/fonts/` | Bundled Inter weights and license |
| `assets/registration-*.png` | Approved transparent artwork |
| This review folder | References, 28 paired screenshots, extra input-sheet capture, crop provenance and comparison pages |

## How to repeat the process without repeating the avoidable work

Start by confirming the source worktree, installed binary and target route. Use the accepted reference pairing and existing shared styles. Inspect a resting field, a focused field, a keyboard state and a sheet before changing global tokens. Separate a visual defect from a wrong version, a stale app session or an unfinished keyboard animation.

Prefer one shared correction over many page overrides. Keep the field text inset independent of outline width. Use actual font weights and derive pill/circle radii from dimensions. Check the real artwork inside its native container. Keep the full-screen comparison for hierarchy and the enlarged crops for small geometry.

After a change, refresh the native preview, restart it, verify the specific state and recapture affected screens. When shared styles change across the app, refresh the complete set rather than leaving the owner to guess which images are current. Update source maps and cache keys at the same time.

Preserve the keyboard rollback, the four-country interpretation, simplified consent overview, detail-sheet save/cancel behavior, quiet resend handling and always-outlined +44 box. These were explicit owner decisions reached through the back-and-forth, not incidental implementation choices.


## Reference index

- [Original Figma destination](https://www.figma.com/design/liOJraAowmFKyALfOJfefn/Untitled?node-id=0-1).
- [Wise signup flow on Mobbin](https://mobbin.com/flows/24d9850e-a8df-40e4-8a6f-601c6fcb2910?tab=screens).
- [Wise Edit name sheet](https://mobbin.com/screens/c9bd6728-1711-4030-8f11-42399e0acffb), [Appearance sheet](https://mobbin.com/screens/f49eb4fb-358a-4c11-a574-800a8017a32a) and [Language sheet](https://mobbin.com/screens/c16d34a1-71ab-4049-8a59-8b44e106ff5c).
- [Inter v4.1 release](https://github.com/rsms/inter/releases/tag/v4.1) and [Wise published typography package](https://www.npmjs.com/package/@transferwise/neptune-tokens).
- [Artwork prompts and detailed pass notes](README.md).
- [Screen pairings](reference-map.json), [capture provenance](capture-manifest.json) and [crop rectangles](control-crops/manifest.json).

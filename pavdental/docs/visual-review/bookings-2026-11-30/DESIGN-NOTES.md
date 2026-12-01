# Pav Dental Bookings · 30 November 2026

The Bookings tab follows the approved Pav native matching process. Work was performed in the phase1-delivery mobile worktree after verifying the installed prebuild, route and earlier native screenshot. Home, registration, global tab geometry and the supplied Wise icon library remain as accepted.

## Reference and implementation

Seven original Wise screens were inspected through Mobbin. `references.json` records their IDs, URLs and hashes. The primary list reference is Wise Payment requests (da0c60b4-8280-4cff-8c8a-40accb15fe2b); the empty reference is 5ffb4e15-d8ca-4c25-9553-6ddd67241969. Other inspected screens covered Payments, scheduled transfers and direct debits. These are layout references, not dental copy specifications.

The screen uses the established registered UI font and real Wise Neptune icon paths. The prominent title is 32/38pt, action and segmented labels 14/20pt, visit titles 16/22pt and secondary information 14/20pt. The segmented track is 44pt with 4pt inset and capsule radii derived from its height. Rows use 48pt outlined circles, 24pt channel icons, 16pt icon-to-text spacing and the existing plain chevron. The list begins 48pt after the segmented control. The fixed title, action and tabs stay visible while visits scroll. Enlarged header and row crops retain their original point scale; `crop-manifest.json` lists exact source rectangles.

Pav-specific differences are deliberate: Upcoming/Past replaces financial tabs; New booking is more explicit than New; root tabs do not have a redundant back button; visit status, UK date/time, channel, location and clinician/family information remain visible. The existing cancellation action and confirmation wording are retained. Dental metadata makes rows taller than Wise's short financial rows. Colours and bottom navigation use the already accepted Pav shared system.

## Behaviour and checks

The actual appointment query, virtualized FlatList, pagination, detail route, service catalogue, refresh hook, cancellation mutation and confirmation remain in use. Unpaid draft holds remain excluded. Completed, missed and cancelled visits stay in Past, including future-dated records. An in-progress visit stays Upcoming. Cached visits now remain available after a refresh failure; initial errors remain distinct from a truly empty list. Load more remains available even when the selected tab has no matches among already loaded pages.

Fifteen focused tests cover filtering, detail navigation, hold exclusion, empty/error states, virtualization, booking actions, cached refresh failures, status truthfulness, family/channel details, pagination and cancellation confirmation. The existing source assertion for shared status labels was updated from coloured Badge markup to the new plain shared status label; its purpose and shared status function remain checked, with rendered statuses also covered by component tests.

TypeScript and targeted lint passed. Complete `npm run test:all` passed: all scripted checks and 49 component suites / 267 tests. The full suite caught a missing Retry accessibility label; this was fixed before the final native captures.

## Artwork provenance

The actual Wise empty-state screenshot was attached in the BG Chrome Gemini conversation `https://gemini.google.com/app/e5a44b5bcce571ab`. Attachment and generated output were inspected. Gemini source is retained at `artwork/calendar-gemini.jpeg` (downloaded as Gemini_Generated_Image_5jc7pz5jc7pz5jc7.jpeg). The illustration is a dental calendar with clock, tooth relief, cyan structure, lavender page, golden loops and magenta accent in the established mottled matte sculpted style.

Gemini prompt:

> Generate one standalone dental appointment calendar sculpture, using the NEWLY ATTACHED Wise empty-state hourglass screenshot as the strict visual style reference and the established Pav Dental artwork in this conversation. Compact freestanding cyan/teal calendar with a thick lavender and ivory page, two golden binder loops and a small magenta clock accent. No numerals, words, logos or clinical claims. Match the matte mottled painted plaster and paper texture, angular sculpted facets, playful three-quarter view, magenta and gold accents, crisp complete recognizable silhouette. A single grouped object on a plain white square canvas, about 80% occupancy with even generous margins. No ground shadow, no UI, no phone frame, no financial symbols. Generate the artwork image itself.

The actual local Gemini output was supplied to OpenAI with true transparency enabled. Final asset: `assets/bookings-empty.png`, generated output `/Users/hhello/.codex/generated_images/01a22740-3e04-7f80-9303-6e778ab5a4cb/exec-ff7542f1-a45e-4bfa-985f-e40b4caf83fb.png`.

OpenAI finishing prompt:

> Finish this Gemini-generated Pav Dental booking calendar artwork as a production transparent PNG. Preserve the exact single calendar-and-clock subject, ivory tooth relief, cyan structure, lavender page, gold loops, magenta clock, faceted silhouette, mottled matte painted plaster texture, complete geometry and three-quarter angle. Remove the white background everywhere including open spaces in the loops. No new elements, no ground shadow, no text or logos. Clean antialiased edges with no white halo. Center complete artwork on a square transparent canvas at 80% occupancy and even margins.

## Native evidence

Native shell: com.pavdental.app, iPhone 17 Pro, iOS 26.5; 1206 × 2622px at 3x. An existing compatible native prebuild shell was refreshed with the final JavaScript and assets, signed for the simulator, installed and cold launched. Expo Go was not used. Production startup/configuration is unchanged; isolated ignored synthetic review entries are used for hard-to-reach states. No clinical, payment, cancellation or consent request was submitted to a live backend. Native visual evidence establishes rendering and local navigation, not backend delivery.

Each paired capture includes its actual source filename, timestamp, hash and a content-derived source build ID. `bookings-before.png` is explicitly earlier. PNGs are original Device Hub captures, not retouched renders; enlarged crops are only crops of the originals. The review page uses equal point scale, preserving the different Wise and iPhone widths.

## Completed native refinement pass

After the preview was reopened, the complete Bookings set was recaptured from the final source: Upcoming, Past, empty Upcoming, empty Past, no upcoming visits with existing history, initial loading, initial error, cached refresh error, long treatment/family names and cancellation confirmation. The earlier interrupted pass is superseded. Each source PNG is saved before changing the preview state. The earlier Past capture was found to contain the Upcoming frame; it has been replaced and the actual saved history frame was inspected.

Final local refinements: 4pt segmented-control inset and 36pt selected capsule, 220pt artwork canvas (accounting for transparent margins), 20/26pt empty title, 16/24pt empty/error body, shorter dental empty copy and a simple 24pt error glyph in a 48pt circle. The artwork now starts at essentially the same vertical point as the Wise reference. Pav retains a meaningful empty title and booking action. No shared icon, font or accepted registration/Home component was changed in this pass.

TypeScript, targeted lint and the complete mobile suite passed again after the refinements: 49 component suites / 267 tests plus the scripted checks. Native visual inspection confirmed wrapping, tab selection, actual statuses and cached records remaining visible. A fixture provides synthetic network states; live booking/cancellation/refund delivery is not claimed. The comparison contains 11 screen pairs (including one explicitly earlier before/after reference) and two enlarged original-pixel detail pairs.

The original ignored startup entry was verified byte-identical, re-bundled and installed. The native preview visibly returned to the accepted welcome screen. No preview route is left as production startup. Paired reference/native images and enlarged crops were visually inspected, and all 26 served image hashes plus viewer script syntax were verified. The viewer's browser interaction check was limited: in-app browser access is unavailable in this chat, and Chrome actions were interrupted by active user focus changes. No browser-control success is claimed.

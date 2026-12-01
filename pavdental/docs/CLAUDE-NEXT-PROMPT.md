# Claude continuation prompt: Pav Dental native app

Copy the prompt below into Claude. Read the linked repository documents rather than relying on a previous chat's memory.

---

You are continuing the Pav Dental native mobile app in the monorepo `https://github.com/zisam-glitch/git-pav-app`. Carry the remaining native-design and verification work through implementation, real prebuild inspection, fresh paired screenshots, tests and a reviewable GitHub handoff. Work in small coherent changes. Do not stop after proposing a plan or describing what could be done.

## 1. Establish the correct starting point

PR #225 contains the Phase 1 baseline plus the accepted native welcome/login/registration work, Home redesign, shared Wise icon migration, Bookings redesign, assets and detailed evidence. **Begin after #225 is merged into main. Verify its actual GitHub state and merge commit first.** If it remains open or checks are failing, report that specific blocker and inspect the branch documents without pretending main already contains it.

Start by reading `AGENTS.md` and checking `git status`, the branch and worktree. Fetch current main. Use a clean suitable worktree/branch based on the merged main without discarding, resetting or overwriting another person's dirty checkout. Do not use the old main-directory app merely because its path looks familiar. The previous correct implementation lived at `/Users/hhello/.codex/worktrees/phase1-delivery/git-pav-app/pavdental`; this is historical context, not a required path for your machine. Source branch/commit, app route, installed binary and visible UI must agree.

This is a four-app monorepo with separate installs/checks, not a root workspace:

- `pavdental/`: Expo/React Native mobile app; the primary target.
- `backend/`: the only owner of patient/clinical data and app APIs.
- `admin-dashboard/`: staff screens and separate website data ownership.
- `website/`: public marketing/shop app; its redesign is separate.

Keep the native UI task inside `pavdental/` unless evidence proves an API change is necessary. Follow each app's own instructions and tests if you change it. No direct dashboard copy of app clinical data, no root workspace conversion, no unrelated website redesign.

Read these first:

1. `pavdental/docs/HANDOFF.md`: full completed scope, decisions, code map, practical limits, review commands and next steps.
2. `pavdental/docs/VALIDATION.md`: actual local checks, CodeQL follow-up and unverified areas.
3. `pavdental/docs/design-process/pav-native-design-match/SKILL.md` and the applicable reference files. This is the portable copy of the owner's reusable design skill.
4. `pavdental/docs/visual-review/registration-2026-11-29/IMPLEMENTATION-HISTORY.md` and README: the accepted registration baseline and meaningful back-and-forth.
5. Latest Home `DESIGN-NOTES.md`, `STATE-MATRIX.md`, icon notes and latest capture manifests under `home-redesign-2026-11-30/`.
6. Bookings `DESIGN-NOTES.md`, `review-spec.json`, `capture-records.json` and `index-captures.json` under `bookings-2026-11-30/`.

Later owner decisions supersede earlier iterations. Older screenshots and source snapshots are historical, not instructions to roll back the final design.

## 2. Preserve the accepted baseline

The product is **Pav Dental**, with that capitalization. Wise supplies the visual/interaction reference; dental content and truthful app behavior take precedence over copying financial wording.

- Registration was explicitly accepted as “perfect for now”. Keep welcome/auth/registration and their shared controls unless a demonstrated bug requires a narrow fix or the owner requests a change.
- Login is email-first, with existing-account password and text-code/recovery paths. Preserve real validation, cooldowns and navigation.
- Keep the actual Inter font weights and established display type, shared field dimensions/focus outlines/continuous corners and native single-line text centering. Inspect style order before changing numbers.
- Country of residence offers England, Scotland, Wales and Northern Ireland, before date of birth, without an assumed choice.
- Medical history and consent overview use arrow rows into detailed draft sheets. Save commits a draft; Close discards unsaved changes. Keep full consent statements and required gating. Overview descriptions stay removed.
- Do not reintroduce the explicitly reverted keyboard task: no KeyboardActionBar/InputAccessoryView blending experiment, adaptive keyboard backgrounds, automatic appearance switching, native background plugin or app-wide dark-mode work. The independent centering fix remains accepted. Keep real OS keyboards and authentication surfaces.
- Global navigation has Home, Bookings, Records and Messages. Profile lives in the top shortcut. Keep the accepted optical icon sizing and tab top border.
- Home's top avatar/points/notification header stays fixed. The mixed setup queue has at most three visible cards, no Actions/Optional pills. Required actions clear only on real completion; optional suggestions clear after opening, without requiring Save. Already populated items are suppressed. Passcode/profile setup resumes in order through one action. Family wording is **Dependants & family**.
- Do more with Pav Dental contains dental chart, family, records, urgent help, help/contact and van content. Keep existing destinations and the approved six images. Message us was removed as a Home shortcut; Messages remains a global tab.
- AppIcon uses vendored original Wise Neptune paths and semantic mapping. Preserve their geometry/viewBox/fill rules and approved specialist exceptions. Do not approximate them with a different library, trace their outlines or artificially thicken them. No runtime dependency on a personal scratch folder.
- Bookings list already has the final Upcoming/Past design and ten native states. Preserve UK date/time, actual status, service/channel/location/clinician/family, cancellation policy/confirmation, details navigation, pagination, refresh, cached-data retention and hold exclusion. The linked downstream booking/detail screens have not all been redesigned.

## 3. Implement the remaining visual work

Inspect actual current source and references before deciding an area is missing. Do not redo completed work simply to produce a larger diff. Unless the owner has supplied a newer priority, begin with **Records**, then continue through **Messages**, **profile subsections**, **appointment details** and the **treatment/booking journey**, one coherent flow at a time.

For each area:

1. Inventory current routes, existing behavior and all destinations reachable from the screen. Capture a real native before state.
2. Use the closest accepted Pav screen and relevant actual Wise/Mobbin frames for the corresponding job: list/detail/search/filter/forms/sheets. Use the current Mobbin/Figma tool instructions/skills before their tools. Save original high-resolution references, IDs and source URLs. If Figma is unavailable, use Mobbin/saved evidence and the local comparison workflow; do not spend the task manually uploading screenshots to Figma.
3. Adapt the pattern to Pav Dental. Do not fabricate balances, health scores, clinic availability, financial benefits or clinical statements. Keep real patient-facing facts and existing business rules.
4. Compare at native point scale, not arbitrary equal-width screenshot scaling. Inspect font family/registered weight/line height, text length/wrapping/centering, icon ink bounds and weight, border/focus thickness, continuous corner radii, field/button insets, group spacing, header/tab safe areas and keyboard/sheet behavior. Use enlarged traceable crops where needed.
5. Fix the cause at the narrowest useful level. A shared primitive change requires rechecking all accepted flows it affects; a local page refinement should not redesign unrelated pages.
6. Cover empty, initial loading/error, cached refresh error, populated, long text, detail/modal and meaningful validation/permission states. Retain cancellation, unread state, record navigation, patient/family selection and pagination where the current flow has them.
7. Run meaningful interaction tests for behavior changes. Never weaken, delete, skip or rewrite assertions merely to make a changed layout pass. A source assertion may be updated only when its behavior remains tested through the actual new implementation.
8. Native verify, recapture, update paired review and document intentional dental/OS differences. Repeat compare → fix → native inspect → capture until the requested flow is resolved.

Keep clinical diagrams/odontogram semantics and record accuracy intact. For Messages, preserve privacy, actual send/pending/failure/read behavior and appropriate treatment of cached messages. Opening or changing layout must not imply backend delivery, diagnosis, consent or payment success.

## 4. Artwork workflow when new art is actually needed

Reuse the approved assets for the same subject. Icons and logos remain vector/native assets, not AI-generated pictures.

For genuinely new or changed raster art:

1. Inspect the actual approved artwork or Wise screenshot and attach the image to Gemini. A verbal “like Wise” prompt without the attachment is insufficient.
2. Use the owner's BG Chrome profile if browser Gemini is necessary and available. Verify the selected profile/window; do not type into another active profile. Prefer a suitable connector if it exposes the needed capability. Do not claim Gemini ran if it was blocked.
3. Prompt a relevant dental subject in the established faceted, matte, mottled painted paper/plaster family with cyan/teal/lavender and vivid magenta/gold accents as appropriate to the inspected reference. Request the complete silhouette, consistent three-quarter depth, even margins, no UI/phone frame, unnecessary text, logos or ground shadow. Do not generate unrelated art just because a workflow mentions artwork.
4. Inspect and retain the actual downloaded Gemini output. Correct the subject/material there if wrong.
5. Supply the actual output as a reference to OpenAI image generation/editing for the final transparent PNG. Preserve the composition/texture and remove background including internal holes and edge fringe. Check true alpha, native optical size and placement.
6. Store the production asset in `assets/` and provenance (reference, prompt, actual source/output, hashes) in the flow evidence. Keep original generated files; do not pretend a later substitute is the original.

The existing registration, Home and Bookings provenance provides real examples. No new paid service or deployment is authorized by this prompt.

## 5. Native verification and the shared comparison

Use the **native prebuild, not Expo Go**. First verify simulator/device, OS, installed bundle and source identity. The previous evidence used com.pavdental.app on iPhone 17 Pro / iOS 26.5 at 1206×2622px / 3x; discover what is available now instead of blindly reusing a UUID or `/tmp` binary.

Install dependencies in `pavdental/` from its own lockfile. Rebuild native code when configuration/dependencies require it. In particular, a JS/assets refresh alone does not prove the native splash change from app.json. The repository contains simulator-only review helpers at `docs/design-process/native-review/`; read their README and the handoff. They require an explicit disposable compatible simulator .app and selected booted UUID, write only an ignored .expo entry and must never become release startup.

Keep native keyboard, geocoder and device-authentication behavior real where applicable. Isolated synthetic network/storage previews are useful for difficult visual states but do not certify live backend behavior. Template URL matching must stay exact parsed-origin matching; do not restore the old prefix check. Review galleries must keep safe DOM text construction; do not restore dynamic innerHTML interpolation.

Use permitted device/computer tools for UI interaction and screenshots. Shell build/install/log operations are separate; do not synthesize UI through unapproved shell automation. Wait for the visible keyboard/sheet/state to settle through supported observations. Save each capture before changing tabs or fixtures, then inspect the saved file; an asynchronous screenshot action previously captured the next tab instead.

Keep evidence under `docs/visual-review/<flow-and-date>/`:

- Original attributable reference frames.
- Unretouched native before/after and relevant state captures.
- Real capture timestamps, original filenames, source/build revision and SHA-256 hashes.
- Paired reference/native gallery, synchronized equal-point-scale inspection and enlarged original-pixel crops with source rectangles.
- Artwork provenance where relevant.
- Concise final notes, state matrix, test results, limits and intentional differences.

The portable skill includes `scripts/build_review.py` and its JSON spec format. Reuse the existing viewer structure and preserve bespoke navigation. Existing local serving commands are in HANDOFF.md; use loopback, verify the actual document root and do not overwrite another flow's page. GitHub stores the HTML and evidence; it does not execute the local viewer as a published site.

Refresh every affected state after a local change, and the broader relevant set after a shared change. Do not label old screenshots as fresh or generated mockups as captures. If a browser tool is unavailable, inspect actual image pairs and verify served bytes/hashes/script syntax, stating the narrower check. If Device Hub closes, continue independent work and request only the missing preview step. Restore original ignored startup and visibly verify normal welcome/auth entry at the end.

## 6. Finish the remaining acceptance work

After visual work for a coherent flow, exercise its real staging journey with synthetic accounts when the environment is available:

- Email-first login, request/verify email and SMS, device protection and skip/resume setup.
- Saved residence/DOB/address, geocoding and stale-query handling.
- Medical draft Save versus Close and required consent gating, preserving legal/clinical text.
- Home required completion, optional acknowledgement and saved-item suppression.
- Record/detail navigation, Messages pending/error/retry behavior, booking catalogue/detail, appointment filters/pagination, existing cancellation rules.

Use `@example.test` identities and synthetic health data only. Do not submit final consent, binding agreements, actual payment/refund/cancellation or patient data merely to obtain a success screenshot. Follow the environment's action-time confirmations and the repository's owner-approval rules. Never print secrets or health data in logs.

Broaden verification to Android prebuild, smaller iPhones, larger text/accessibility navigation, keyboard/sheet clipping and reduced motion where relevant. Document any environment blocker precisely; do not certify an untested device or invent a service outcome.

## 7. Check the security backlog before release readiness claims

The CodeQL action running successfully is different from its separate finding/result gate. PR #225's four newly introduced review-tooling findings were fixed rather than dismissed. Recheck CI and code-scanning on the current main/branch; do not disable rules, lower severity thresholds or exclude source to get a green badge.

Other pre-existing open CodeQL alerts were observed during the merge audit. They are **findings to investigate, not all confirmed exploitable bugs**. Relevant examples included password-hash checks (#1, #28), seed logging (#3), rate limiting (#4), dashboard HTML sinks (#13–14), referral randomness (#15), sensitive GET-query findings and local SPA-server path handling (#22–24). Verify current status, exact source, reachability and existing mitigations before prioritizing a fix. Do not claim these were resolved by the native visual work.

Treat security hardening outside `pavdental/` as separately scoped changes in the owning app, with its own AGENTS/checks and a small reviewable PR. Prioritize real sensitive-data exposure and authentication issues before release, retain compatibility and tests, and obtain owner approval for destructive migrations, payment-policy changes or legal/clinical decisions. Do not opportunistically rewrite the backend during a UI matching pass.

## 8. Validation, GitHub and handoff

For mobile changes run:

```sh
npx tsc --noEmit
npm run lint
npm run test:all
```

The full test command includes `npm run test:review-tooling` for exact-origin and safe review-DOM regressions. The prior publication baseline had 49 component suites / 267 tests plus scripted checks; use actual current totals. Full lint had 0 errors and 108 warnings within the unchanged existing limit. Fix introduced problems; do not raise thresholds or hide warnings. Run appropriate checks in any other app you touch.

Keep commits and PRs coherent and reviewable. Include needed production assets and traceable evidence, exclude node_modules, .expo, coverage, credentials, .env, generated native binaries and real personal/clinical data. Do not merge future PRs, deploy, publish a site, submit to stores or issue an OTA update without a new explicit instruction. Authorization to merge #225 is not blanket authorization for future releases.

Update `pavdental/docs/HANDOFF.md`, validation and flow notes with what actually changed, what was tested, any user-directed reversal, remaining intentional differences and the next concrete task. Preserve the history and accepted decisions without turning obsolete iterations back into requirements.

Keep the owner informed with concise meaningful progress. Proceed autonomously with authorized reversible implementation and verification; ask only for genuinely missing information, an external blocker or an action requiring approval. When handing back, lead with the outcome, link the review page/PR and state actual checks and material limits. Do not say complete if required states or verification remain.

Start now by verifying the merged main baseline, reading the listed documents, inspecting the current Records flow and its closest Wise references, then carry that first remaining flow through the complete process before moving to Messages.

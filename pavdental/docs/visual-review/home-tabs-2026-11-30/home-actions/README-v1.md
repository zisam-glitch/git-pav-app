# Dynamic new-user homepage actions

The owner supplied the Wise dashed action-card crop and asked for remaining registration actions directly below the greeting. The existing homepage header and tabs stay unchanged. Real captured header comparison (first 180pt) has zero changed pixels.

## Behavior

- Actions lists unverified email/phone and unfinished required profile setup. The state comes from the signed-in user, saved patient profile and current consent grants; tapping or closing does not mark anything complete.
- One account setup action owns skipped passcode → profile introduction → existing profile wizard. It opens passcode directly when protection is disabled, and opens the profile wizard when protection is already enabled. It never displays passcode and profile as duplicate cards.
- Optional offers adding a child and, when it is not already covered by the combined action, passcode protection. Existing linked dependants remove the child suggestion. Optional work alone never keeps the section visible.
- Completion requires saved personal details, address, medical history and both existing required consent grants. A failed or still-loading profile query is not treated as an empty patient profile. No new clinical or legal consent wording was introduced.
- Signed-in phone verification calls the existing authenticated account phone request/verify endpoints, rather than the public SMS-login endpoint. Only successful verification updates phone verification state. Closing and errors leave it outstanding. Verification uses the existing shared input/button/OTP geometry and native system keyboard.

## Native evidence

Verified and captured: two required actions after skipped setup; Optional child card; Home action resuming passcode followed by profile introduction; phone remaining after profile completion; native code keyboard; whole section disappearing immediately after the final required verification. The final completion scenario uses an ignored synthetic networking/storage fixture, not a live SMS or final consent submission. App identity is com.pavdental.app in the existing compatible prebuild shell; no Expo Go. Normal review startup restored after capture.

The original user reference is saved unchanged, labelled as a layout reference. Its approximately 1.5x crop scale is an estimate because the attachment has no phone metadata. App captures are native 3x. No generated artwork is needed for semantic outline icons.

## Checks

Typecheck and complete mobile suite passed: 47 component suites / 238 tests plus all scripted suites. Focused tests cover skipped setup, no duplicate setup cards, mandatory actions remaining after taps/closes/errors, withdrawn/missing consents, linked dependants, and removal despite unfinished optional tasks. The former source-text regression for the old Finish profile card now checks the replacement’s saved-state wiring; it was not removed. Targeted lint: zero errors, two pre-existing any warnings in homepage appointment/rewards typing.

Native UI navigation and screenshots were inspected. Browser access is unavailable in this chat; served images, provenance hashes and generated JavaScript syntax are verified separately.

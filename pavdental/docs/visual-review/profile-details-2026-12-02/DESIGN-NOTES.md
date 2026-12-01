# Pav Dental profile details · 2 December 2026

Scope: the three account-detail screens under Profile: Personal information, Medical history and Emergency contact (`src/app/(patient)/(tabs)/profile/`), and the forms they render (`src/components/forms/`). The other nine profile screens, and the Profile hub, are not changed. All field labels, options and clinical wording are unchanged.

## References

Wise layout references only:

- **Business details form** ([Mobbin fe024deb](https://mobbin.com/screens/fe024deb-7b16-461a-8e78-33f20fbe5c13)): back circle, large title, labelled fields.
- **Edit personal details** ([Mobbin f16db631](https://mobbin.com/screens/f16db631-ee39-4bf1-99bc-4a58eb00f421)): section headings with a pinned Save.
- **Account details** ([Mobbin d3ec2182](https://mobbin.com/screens/d3ec2182-0a47-45d7-a002-f35a6744036a)): grouped details on a grey panel.

## Layout (all three)

- A shared frame, `form-frame.tsx`: back circle, a 32/38 title, the fields, and the Save button pinned under the scrolling content, above the tab bar or the keyboard. Section headings are 22/28 semibold (before: small grey overline labels).
- The separate Cancel button is gone; the back circle does the same thing. Before, Cancel was pushed under the tab bar on the emergency contact screen.
- The stack header is hidden for these three screens, so each draws its own, as on Records and Messages.
- Loading shows placeholder fields under the title (before: a spinner with no title). A failed first load shows an inline alert with Try again (before: a dead end with no retry).
- Choice pills are 44pt tall and announced as a radio group.

## Bugs fixed

- **Saving an emergency contact always failed.** The app sends the contact's relationship and an alternative phone, but the server's strict profile schema has no such fields, so it answered 400 and the app showed "Could not save profile". I reproduced it in the simulator. The server change is in PR #235 (two nullable columns, returned in the profile, covered by the data-access export and erasure). The app now reads and sends them. **This PR should merge after #235.**
- **A relationship was shown that nobody chose.** An emergency contact with no saved relationship displayed "Spouse / Partner" as selected, and saving would have recorded it. Nothing is chosen now, and saving without a choice says "Choose how you know this person".
- **Postcode without a space was rejected by the server.** The form accepts "SW1A1AA", the server only accepts "SW1A 1AA". The app now adds the space before saving.
- **The server's reason was thrown away.** Every failed profile save said "Could not save profile", including the under-16 and invalid date of birth cases the server explains. The server's own sentence is now shown, except its generic schema message.

## Not changed

- Date of birth is still a typed YYYY-MM-DD field; a date picker is a larger change.
- Medical history's Save stays enabled when an allergy or medication toggle is on, even before any change (existing behaviour).
- The Profile hub and the other profile subsections (security, sessions, consent, notifications, payment methods, refer a friend, dependants, delete account) are next.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic data from `prepare-records.py STATE profile/<screen>`. The fixture now returns a profile and rejects unknown fields on save the way the server does (`BEFORE_FIELDS=1` models the server before #235). Details are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/emergency-before.png`, `emergency-save-before.png`, `personal-before.png`, `medical-before.png` |
| Emergency contact, saved | `native/emergency.png`, `emergency-saved.png` |
| Personal information | `native/personal.png`, `personal-keyboard.png` |
| Loading and error | `native/personal-loading.png`, `native/personal-error.png` |
| Medical history | `native/medical.png` |

The save in `emergency-saved.png` succeeds against the fixture, which models the server after #235. It has not been run against a real server.

## Tests

- `src/__component__/profile-details.test.tsx` has 7 tests: no pre-chosen relationship and the required message, the fields sent to the server, recognising a saved relationship, the postcode space, Try again, postcode normalising, and the loading placeholder.
- `src/__component__/profile-save-errors.test.tsx` has 2 tests: the server's sentence is passed on, and the generic message is hidden.
- The source checks that look for "Keep my old number", the phone-change flow and the selected-pill colour still pass.
- Backend, in #235: `profile-update-schema.test.ts` (4 tests) and an extended erasure test that needs the database.

Not covered: larger text, small phones, Android, a real server, and the phone-change verification screen (its layout moved onto the frame but wasn't captured).

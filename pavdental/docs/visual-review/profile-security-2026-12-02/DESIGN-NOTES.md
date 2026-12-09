# Pav Dental profile security · 2 December 2026

Scope: Security & privacy, Active sessions, Privacy and consent, and the Change password screen (`src/app/(patient)/(tabs)/profile/`, `src/components/forms/PasswordChangeForm.tsx`). The Profile hub already had the large title, close button and 22/28 headings and is unchanged. Wording, consent text and legal notices are unchanged.

## References

Wise layout references only: [edit personal details](https://mobbin.com/screens/f16db631-ee39-4bf1-99bc-4a58eb00f421) (sections), [account details](https://mobbin.com/screens/d3ec2182-0a47-45d7-a002-f35a6744036a) (rows) and [business details form](https://mobbin.com/screens/fe024deb-7b16-461a-8e78-33f20fbe5c13) (back circle and title). Same frame as the profile details PR (`form-frame.tsx`).

## Layout

- Each screen draws its own back circle and 32/38 title, with 22/28 section headings in place of small grey labels. The stack header is hidden for these three.
- **Change password** is now a full-screen sheet with a back circle, Show/Hide inside each field (before: a floating link above it) and Update password pinned. The separate Cancel is gone.
- Loading shows placeholder fields under the title; a failed first load shows an inline message with Try again.

## Bugs fixed

- **"Sign out all other devices" could sign out the wrong device.** The sessions list never said which session was this one, so the app assumed the newest. After signing in elsewhere, the app marked that other device "This device", hid its Revoke button, and the sign-out-all button would have signed out the device in your hand. The server now says (backend PR #237, `isCurrent`) and the app no longer guesses. With a server that doesn't say, the app shows no "This device" badge and no sign-out-all button.
- **A failed sessions load said "No active device sessions found."** It now says it couldn't load, with Try again.
- **A failed consents load showed every consent as "Pending" and recall reminders as "Opted Out".** That misstates what a patient agreed to. It now says it couldn't load.
- **The keyboard covered Update password** in the password sheet. It now stays above the keyboard.

## Not changed

- The Profile hub, Notification preferences, Payment methods, Refer a friend, Dependants & family and Delete account are next.
- The two-step sign-in card and the biometric toggle keep their layout and wording.
- Consent cards still use grey card panels; only their headings and load states changed.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic data from `prepare-records.py STATE profile/<screen>`. The fixture now serves three sessions (this device is the second), consents and a consent history. `BEFORE_FIELDS=1` removes `isCurrent`, modelling the server before #237; the "before" sessions capture uses it. Details are in `capture-log.txt`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/sessions-before.png`, `security-before.png`, `password-before.png`, `password-keyboard-before.png`, `consent-error-before.png` |
| Sessions, security, consent | `native/sessions.png`, `security.png`, `consent.png`, `consent-error.png` |
| Change password | `native/password.png`, `password-keyboard.png` |

The "after" sessions capture runs against a fixture that models #237, not a real server.

## Tests

`src/__component__/profile-security.test.tsx` has 6 tests: the server-named device is the one marked, no sign-out-all when it can't tell, the sessions error and Try again, the consent error hides Pending and Opted Out, consent loading then loaded, and the password sheet opening with Update password. Backend, in #237: a new case in the auth integration test (needs the database, CI only).

Not covered: a real server, larger text, small phones, Android, the two-step flow, biometrics on a device with Face ID set up, and revoking a session.

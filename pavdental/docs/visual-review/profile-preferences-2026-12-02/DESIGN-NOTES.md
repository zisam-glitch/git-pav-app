# Pav Dental profile preferences · 2 December 2026

Scope: the last five Profile screens: Notification preferences, Payment methods, Refer a friend, Dependants & family and Delete account (`src/app/(patient)/(tabs)/profile/`). With the earlier profile PRs, every Profile subsection has now had a pass. All wording, payment handling (Stripe, saved cards), referral rules and the deletion warning and retention text are unchanged. Only layout and states moved.

## References

Wise layout references only: [account details](https://mobbin.com/screens/d3ec2182-0a47-45d7-a002-f35a6744036a) (list rows), [edit personal details](https://mobbin.com/screens/f16db631-ee39-4bf1-99bc-4a58eb00f421) (sections) and [business details form](https://mobbin.com/screens/fe024deb-7b16-461a-8e78-33f20fbe5c13) (back circle and title). Same shared frame as the earlier profile PRs (`form-frame.tsx`).

## Layout

- Each screen draws its own back circle and 32/38 title, with 22/28 section headings and the stack header hidden.
- **Payment methods** and **Dependants** use Wise rows (48pt outlined circle, 16/22 title, 14/20 detail) in place of grey card panels, with 44pt Make Default / Remove / Edit / Unlink actions. The "Family & dependant accounts" label is gone because it repeated the title.
- **Add card** and **Add child profile** are full-screen with a back circle and the save button pinned above the keyboard (before: page sheets with a Close link).
- **Delete account** pins "Permanently delete account" and "Keep my account" at the bottom.
- Loading shows placeholders under the title; a failed first load shows an inline message with Try again.

## Bugs fixed

- **A failed dependants load said "No linked dependants"** and invited adding a child, so a parent could add the same child twice. It now says it couldn't load, with Try again.
- **A failed notification change looked like it had worked.** The switch flipped back with no message. It now says "Couldn't save that change".
- **Delete account was enabled without a password**, which the server requires, so the first tap only produced an error. The button now waits for "DELETE" and the password.

## Not changed

- Stripe card entry, saving, removal and default handling.
- Referral rules, voucher wording, and the "never show approvals" style rules.
- Account deletion flow, retention text and its legal wording, which is still marked as a draft pending legal review.
- Date of birth in the add-child form is still a typed YYYY-MM-DD field.
- Make Default and the Default badge are slightly off-centre against the card title; left for a later polish.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic data from `prepare-records.py STATE profile/<screen>`. The fixture now serves two saved cards, one dependant, a referral summary and notification settings. Details are in `capture-log.txt`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/payment-methods-before.png`, `add-card-before.png`, `dependants-before.png`, `dependants-error-before.png`, `add-dependant-before.png`, `notifications-before.png`, `refer-before.png`, `delete-account-before.png` |
| After | the same names without `-before` |

## Tests

`src/__component__/profile-preferences.test.tsx` has 8 tests: dependants error with Try again, dependants loading then loaded, the add sheet's disabled Link profile, saved cards with Make Default, the add-card sheet's disabled Save, a failed notification change telling the patient, notification Try again, and Delete staying disabled until DELETE and the password are entered. The existing source checks for the selected-pill colour still pass.

Not covered: real Stripe card entry, saving or removing a card, linking or unlinking a child, actually deleting an account, a real server, larger text, small phones and Android.

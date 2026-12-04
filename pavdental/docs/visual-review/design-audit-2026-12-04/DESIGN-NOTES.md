# Pav Dental design audit · 4 December 2026

A check of every patient screen against the Wise layout the app follows (back circle, 32/38 left-aligned title, flat rows with a 48pt outlined circle, 22/28 section headings), with fixes for the screens that were out of line. Comparison page: https://claude.ai/artifact/AXKtwgy91nmcfdSaqMGee5 (private to the owner).

## Fixed

- **Help and contact (`help.tsx`):** had no title and relied on the stack header. Now uses `FormFrame`: back circle, title, the "if the app is not working" advice under the title, flat rows. Wording, numbers and links unchanged. Reference: [Wise help](https://mobbin.com/screens/ee5b6cbe-4f66-4742-94f6-a87904291e7b).
- **Notifications list (`notifications.tsx`):** had no title and one grey card per item. Now a title and flat rows. Paging, tapping, empty and error states unchanged. Reference: [Wise settings](https://mobbin.com/screens/f3b656dc-4aa2-4987-be8a-3a7cd5b100b3).
- **Rewards (`perks.tsx`):** centred bar title, grey cards and a Courier voucher code. Now a large "Rewards" title, 22/28 headings, the voucher as a Wise row with its code beneath, rewards as flat divided rows. The category badge was dropped (every item said the same thing). Points, redeeming and the confirmation sheet unchanged. Reference: [Wise invite](https://mobbin.com/screens/fc9b17c2-58f0-4aee-b8a7-5c8de6124210).
- **Van parking and access (`van/access-details.tsx`):** the address fields sat in a grey card. They now sit on the page under a plain heading. Reference: [Wise form](https://mobbin.com/screens/fe05a0c2-bb2f-4958-9f8d-81d711f12788).

## Checked, already in line (unchanged)

Check-in, van coverage check, video triage. Captures in `native/`.

## Not audited

- Van review, live tracking, visit summary, not covered: need a live van request and location.
- Video photos, photo review, device check, waiting room, call, message, summary: need the camera and a live call.
- Clinician and van operator screens (14): outside the patient redesign so far.
- Auth reset and biometric unlock; the profile hub was kept as before.

## Evidence

Native captures (iPhone 17 Pro, iOS 26.5, 3x) from `prepare-records.py populated help`, other screens opened by deep link (`pavdental://notifications`, `perks`, `van/access-details`, `check-in?appointmentId=soon`, `video/intake?appointmentId=video`). The fixture now serves a synthetic rewards catalogue and two notifications. Details in `capture-log.txt`.

## Tests

`src/__component__/design-audit.test.tsx` has 3 tests: titles on Help, Notifications and Rewards, the contact rows, the voucher code and the redeem button. `notifications-list.test.tsx` and `help-contact.test.ts` are unchanged and pass.

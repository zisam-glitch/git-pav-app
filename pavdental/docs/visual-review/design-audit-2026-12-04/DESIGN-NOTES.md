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

## Second pass (same day)

All 46 patient screens the simulator fixture can open were captured again and compared with the same Wise references. 31 were already in line. Fixed in this pass, layout only:

- Video: triage (22pt headings, 16pt lede, flat switch row), photos, device check and message (one large title instead of a bar title plus a smaller one, flat rows), summary (flat sections).
- Van: address and access (22pt headings, outlined options on white instead of grey cards), review (large title added, flat rows), visit complete, not covered.
- Profile: privacy and consent, refer a friend, delete account (grey cards became flat sections).
- Check-in, van coverage check and the clinic step of booking: intro text 14pt to 16pt.

No wording, clinical question, consent text, price or payment logic changed.

Left as they are: grey panels that hold a notice or a widget (Messages emergency banner, tooth chart, brushing grid, verified email, two-step sign-in, allergy picker), and the camera heading inside the shared camera component.

Still not audited on a device: video photo review and the live call, live van tracking, and the 14 staff screens.

Before and after frames are in `native/second-pass/` (760px JPEGs). `src/__component__/design-audit-flows.test.tsx` adds 2 tests for the section headings on the video summary and van completion screens.

# Pav Dental booking journey, part 1 · 2 December 2026

Scope: the practitioner and time steps of booking: `clinician-picker.tsx`, `provider-profile.tsx` and `slot-picker.tsx` in `src/app/(patient)/booking/`. The treatment catalogue and practice picker already use the accepted back circle, step bar, large title and Wise rows, so they are unchanged. **Not in this PR:** the payment summary (`summary.tsx`) and the confirmation (`confirmed.tsx`). They handle the deposit and Stripe, so they get their own pass. All wording, the deposit rules and the booking logic are unchanged.

## References

Wise layout references only: [account details](https://mobbin.com/screens/d3ec2182-0a47-45d7-a002-f35a6744036a) (list rows) and [business details form](https://mobbin.com/screens/fe024deb-7b16-461a-8e78-33f20fbe5c13) (back circle and large title).

## Layout

- **Select a practitioner:** grey cards become Wise rows (48pt outlined circle, 16/22 name, 14/20 detail). The old card had a button inside a button for "View profile"; it is now a separate 44pt link under the row.
- **Practitioner profile:** the native header is gone. It draws the back circle and the identity block, a 22/28 "About" heading and the payment note, all flat. The Book button stays pinned.
- **Choose a time:** a 32/38 title, a 22/28 "Available Times" heading, and the rest unchanged.

## Bugs fixed

- **"Soonest available" looked chosen before anything was.** The chip was drawn in the chosen green from the start, next to a disabled "Choose a time slot" button. It now turns green only when picked.
- **The time step had no title**, unlike every other step. It now says "Choose a time".
- **The book button said "Book with Example"** for Dr Example, because the title was stripped from the name. It now says "Book with Dr Example".
- **The profile screen said "Practitioner details are unavailable right now" while loading** or after a failed load, and had no back circle in that state. It now shows a placeholder or Try again under the back circle.

## Not changed

- Treatment catalogue and practice picker.
- Slot holding, the countdown, the deposit and payment steps.
- The "Any practitioner" option and what it passes on.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic practices and practitioners from `prepare-records.py STATE booking/<screen>`. Setting `DRAFT=1` starts with a treatment and practice already chosen, as the later steps expect. Details are in `capture-log.txt`. The simulator's clock was 2 December, so the first day offered is today.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/clinician-before.png`, `profile-before.png`, `slots-before.png` |
| After | `native/clinician.png`, `profile.png`, `slots.png`, `slots-picked.png` |

## Tests

`src/__component__/booking-redesign.test.tsx` has 6 tests: choosing "first available", choosing a practitioner and opening a profile as two targets, the profile loading frame, its Try again, the full name on the book button, and the time step's title with the chip colour (not accent until picked, accent after).

Not covered: holding a slot, the payment summary and confirmation, a real server, larger text, small phones and Android.

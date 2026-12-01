# Pav Dental appointment details · 2 December 2026

Scope: the three screens under `src/app/(patient)/appointments/`: Appointment details (`[id].tsx`), Choose a new time (`reschedule.tsx`) and Appointment cancelled (`cancelled.tsx`). Wording, the cancellation and refund text, the 48-hour reschedule rule and the check-in and video rules are unchanged. Only layout and states moved.

## References

Wise layout references only: [account details](https://mobbin.com/screens/d3ec2182-0a47-45d7-a002-f35a6744036a) (review rows) and [business details form](https://mobbin.com/screens/fe024deb-7b16-461a-8e78-33f20fbe5c13) (back circle and large title).

## Layout

- **Appointment details:** back circle and a 32/38 title (before: a header bar). The service name and status sit under it. "Visit summary" is a 22/28 heading over flat Wise review rows (before: a small grey label on a card). Directions, Call, Check in, the video card and the Reschedule / Cancel footer keep their place and behaviour.
- **Choose a new time and Appointment cancelled** use the same back circle and large type. The day pills, time grid, refund card and buttons are unchanged.
- Loading shows placeholders under the title. Every state keeps the back circle.

## Bugs fixed

- **The video consult instructions were nearly unreadable.** The "Answer the triage questions first…" paragraph and "The waiting room opens 10 minutes before your visit" were white text on a pale panel, because a caption style made for the dark check-in card was reused. They now use dark text. I reproduced it in the simulator.
- **The appointment error screen had no way back**, only Try again. The back circle now stays in every state.
- **Choose a new time called a failed load "Booking not found"**, and showed a blank screen while loading. It now says it couldn't load, with Try again, and shows placeholders with the title and back circle.

## Not changed

- The cancel confirmation sheet and its policy wording.
- Check-in, the video flow screens, and the reschedule rules.
- The Appointment cancelled screen keeps its centred layout; it has no back circle because it is a confirmation.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic appointments from `prepare-records.py STATE appointments/<id>` where the id is `far` (over 48 hours away), `soon`, `video` or `cancelled`. The fixture also serves free times for the reschedule screen. Details are in `capture-log.txt`. The simulator's clock was 1 December, so the reschedule captures pick 3 December.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/detail-before.png`, `video-before.png`, `soon-before.png`, `cancelled-before.png`, `reschedule-before.png`, `detail-error-before.png` |
| After | the same names without `-before` |

The "before" reschedule capture has no time picked; the "after" has 09:30 picked.

## Tests

`src/__component__/appointment-redesign.test.tsx` has 6 tests: readable video instructions, a back button and Try again on the error screen, a placeholder under the title while loading, no Reschedule inside 48 hours, the reschedule load error, and the reschedule loading frame. The 8 existing appointment detail tests still pass.

Not covered: cancelling, moving a booking, the check-in and video screens themselves, a real server, larger text, small phones and Android.

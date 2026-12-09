# Pav Dental treatment plans · 1 December 2026

Scope: the plans list (`src/app/(patient)/records/plans.tsx`) and the main layout of plan detail (`plans/[id].tsx`). The decline sheet, biometric check, signing request and booking hand-off keep their existing logic and wording. The confirm sheet changes in two ways: it shows UK tooth numbers, and its read box starts unticked (owner decision, below).

## References

All Wise references are layout-only:

- **Activity list** ([Mobbin dbd8e658](https://mobbin.com/screens/dbd8e658-3f48-42f6-85d1-f9845a925cec)): plan rows with amount and status.
- **Schedule details** ([Mobbin db8670cd](https://mobbin.com/screens/db8670cd-2c24-4da9-83cb-2c72d81dab19)): item and value rows.
- **Review details** ([Mobbin f990eb35](https://mobbin.com/screens/f990eb35-85c9-41e4-9a75-4f11cd79e79c)): header and title.

## List

- **One row per plan:** each row shows the clipboard circle, title, clinician and UK date, step count, estimated total and status. It's sorted newest first, with a "Newest first / Estimated total" heading.
- **Summary line:** under the title it reads, for example, "2 plans from your dental team · 1 awaiting review".
- **Detail moved:** the plans used to be expanded inline, repeating every item, total and a confirm button per plan. The confirm action now lives only on the plan screen ("Review this plan"), one tap away. The explanatory sentence about itemised estimates is kept as a footnote.
- **Status bug fixed:** a declined plan used to show "Not read yet". The list and detail now share wording through `planListStatus` (Read / Declined / Awaiting review).
- **States:** loading rows, an existing empty state, an inline initial error with Try again, refresh failure that keeps the last data, and pull to refresh.

## Detail

- **Header:** the stack header is replaced by the accepted back circle, the plan title as the large title, "Prescribed by … · date", and a status dot and label.
- **Progress card removed:** the progress ring card is gone. It showed 0% with "Awaiting patient authorization", then 100% with "Plan accepted — all items ready to schedule" after a read confirmation. Neither is true: a read confirmation is not authorisation (decisions log D-06), and nothing is scheduled.
- **Items:** items are label/value rows ("#F2 · Tooth 16", £125.00) under "What's included · 3 steps". The total and the payment-plans link are rows below them.
- **After confirming:** the read confirmation (who, when, record reference) and Book first treatment appointment keep their wording, now laid out as label/value pairs on a light green panel.
- **Tooth numbers in the confirm sheet:** the sheet's item recap showed the internal Universal number ("White filling (#3)"). It now uses the same UK number as the rest of the app ("White filling (Tooth 16)").
- **Loading and errors:** loading, initial error and "no longer available" render under the back button inside the screen. A failed refresh shows a notice.

## Owner decision: read box starts unticked

The confirm sheet's "I have read this treatment plan" box used to start ticked, so Confirm worked straight away. On 1 December 2026 the owner decided it should start **unticked**. The box now resets to unticked every time the sheet opens, and Confirm stays disabled ("Tick the box to confirm") until the patient ticks it. The legal wording, biometric check and signing request are unchanged. Native captures: `native/confirm-sheet.png` (unticked) and `native/confirm-sheet-ticked.png`.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with two synthetic plans: `prepare-records.py STATE records/plans`. Details are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/plans-before.png`, `native/detail-before.png`, `native/sheet-before.png` |
| List | `native/plans-list.png` (one edit before final; only the detail-screen spacing changed afterwards) |
| Detail | `native/plan-detail.png` |
| Confirm sheet | `native/confirm-sheet.png` (unticked), `native/confirm-sheet-ticked.png` |
| Empty | `native/plans-empty.png` |
| Initial error | `native/plans-error.png` |

The empty state keeps the existing line illustration. Replacing it with art in the sculpted Pav style would need the Gemini → OpenAI artwork workflow, which this pass didn't run.

## Tests

- **Existing:** `treatment-plan.test.tsx` (6 tests: opened plan only, earlier answer, missing id, load error, decline confirm, decline failure) passes unchanged.
- **New:** `treatment-plans-list.test.tsx` has 5 tests covering status wording, list order, total, status and navigation, all four list states, item tooth numbers with no percentage or "authorization", and confirming through the sheet with UK tooth numbers, which now requires ticking the box first (Confirm is disabled and does not sign before then).

Not covered: larger text, small phones, Android, and real biometric or signing calls against a live backend.

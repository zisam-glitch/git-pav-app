# Pav Dental prescriptions · 1 December 2026

Scope: the prescriptions list (`src/app/(patient)/records/prescriptions.tsx`) and detail (`prescriptions/[id].tsx`). The clinical text, the "Not recorded" rules (`prescription-normalize.ts`), the short-lived PDF link and the call action are unchanged.

## References

Wise layout references only:

- **Activity list** ([Mobbin dbd8e658](https://mobbin.com/screens/dbd8e658-3f48-42f6-85d1-f9845a925cec)): the list rows.
- **Schedule details** ([Mobbin db8670cd](https://mobbin.com/screens/db8670cd-2c24-4da9-83cb-2c72d81dab19)): label/value pairs.
- **Review details** ([Mobbin f990eb35](https://mobbin.com/screens/f990eb35-85c9-41e4-9a75-4f11cd79e79c)): header and title.

## List

- **Header:** the stack header "Prescriptions & meds" is replaced by the accepted back circle, a "Prescriptions" large title, and a summary such as "2 active · 1 past course".
- **Sections:** "Active" and "Past courses" are 22pt section titles, each sorted newest first. Before, the order was whatever the server returned.
- **Rows:** 48pt outlined circle with the approved `pill` glyph (before: a water-drop glyph), drug and strength, dose · course, and the issue date (before: none). On the right, an "Active" or "Completed" status word and a chevron on every row. Before, active rows had a badge and no chevron, so they didn't look tappable.
- **States:** loading rows, the existing empty state, an inline initial error with Try again, refresh failure that keeps the last data, and pull to refresh.

## Detail

- **Header:** the back circle, then drug and strength as the large title, form and issue date, and a status dot.
- **"How to take it":** Dose, Course and Notes as label/value rows.
- **"Dispensing":** Pharmacy, Prescribed by and Reference. The reference moved here from the dosage card.
- **Repeat note:** the repeat or refill text is unchanged, on a grey panel.
- **Actions:** "Open prescription PDF" with its pharmacy caveat (shown only when a PDF exists), then "Call the practice". Same labels and behaviour as before.
- **States:** loading, error and "Prescription not found" render under the back button inside the screen. A failed refresh shows a notice.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with three synthetic prescriptions: `prepare-records.py STATE records/prescriptions`. Details are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/list-before.png`, `native/detail-before.png` |
| List | `native/list.png` |
| Detail | `native/detail.png`, `native/detail-scrolled.png` |
| Empty | `native/empty.png` |
| Initial error | `native/error.png` |

The empty state keeps the existing line illustration; new sculpted art would need the artwork workflow.

## Tests

`src/__component__/prescriptions.test.tsx` (6 tests) is the first component coverage for these patient screens. It covers:

- grouping, ordering and navigation in the list
- "Not recorded" fields
- all four list states
- the detail showing only the prescription asked for, with dose, dispensing, reference, notes and repeat text
- opening the PDF through the link request
- no PDF action when there's no PDF, completed-course wording, and "not found"

Not covered: larger text, small phones, Android, and a live PDF link.

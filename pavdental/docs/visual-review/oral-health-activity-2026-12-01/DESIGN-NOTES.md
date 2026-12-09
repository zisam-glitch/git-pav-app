# Pav Dental oral health activity · 1 December 2026

Scope: `src/app/(patient)/records/insights.tsx`, opened from the Records hub row "Oral health activity". The stack header is hidden; the screen draws the accepted back circle itself.

## References

Wise layout references only: review details ([Mobbin f990eb35](https://mobbin.com/screens/f990eb35-85c9-41e4-9a75-4f11cd79e79c)) for header, title and sections, and schedule details ([Mobbin db8670cd](https://mobbin.com/screens/db8670cd-2c24-4da9-83cb-2c72d81dab19)) for label/value rows. The section rows reuse the accepted Records-hub tokens.

## What changed

- **Title:** "Oral health insights" is now **Oral health activity**, the same name as the Records hub row. The subtitle is unchanged.
- **Recall:** the "84 days" countdown card is now a row that reads "Due in about 3 months" (same wording rule as the Records hub). It has a "Book early" pill; with no recall set, it reads "Not set yet" with a "Book" pill.
- **Brushing:** the bar chart is replaced by an AM/PM grid of seven days, with today's label in bold and an "x of 14 logged" count. The guidance sentence ("2 sessions daily…") is kept word for word. The bars drew a duration the server caps and adds to, so their height was not a reliable reading; the per-session state is.
- **Empty week:** the old "No brushing sessions logged yet" text could never appear, because the server always returns seven day entries. The new check counts logged sessions instead.
- **No double logging:** when the current morning or evening session is already logged, the screen shows "This morning's brush is logged" instead of the log button. The server adds duration and streak on every post, so a second tap used to double-count. The log request (`{ ...slot, durationSec: 120 }`) is unchanged.
- **Measurements:** plaque index and bleeding on probe are label/value rows. Their wording is unchanged and they still show "Not recorded" when empty.
- **Advice:** dentist advice is a plain section, shown only when recorded.
- **States:** loading is placeholder blocks inside the screen. An initial failure shows the same message as before, as an inline alert with Try again. A failed refresh keeps the last data with a notice. Pull to refresh is new.
- **Shared with the tooth chart:** both screens now pad the top safe area themselves, so scrolled content clips below the status bar instead of running under it. At rest, both look exactly as before.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic data from `prepare-records.py STATE records/insights`. Today's sessions are left open so the log button shows; earlier days of the current week follow a fixed synthetic pattern. Details are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/activity-before.png` |
| Populated | `native/activity-populated.png` |
| Scrolled: measurements and advice | `native/activity-scrolled.png` |
| New patient | `native/activity-new.png` |
| Initial error | `native/activity-error.png` |

The populated and scrolled frames come from one edit before the final source. The only later change was the spacing of the empty-week sentence, which those states do not render.

## Tests

`src/__component__/oral-health-activity.test.tsx` has 8 tests. They cover:

- recall, week, measurements and advice rendering, plus the booking route
- the unchanged log request
- not offering to log an already-logged session
- empty values without invented numbers
- the save error
- loading, initial error with retry, and refresh failure with cached data

`journey-fixes` still finds the original log call.

## Not covered and follow-ups

- **Backend: the brushing week is never reset.** `weeklyBrushing` is stored as seven day entries that are never cleared, so "this week" really means "every logged day so far". The server also adds duration and streak again on a repeated post. Fixing either is a backend change and was not made here.
- **Clinical review:** the guidance sentence and measurement names predate this pass, and still need a clinician to review them.
- **Not checked:** larger text, small phones, Android, VoiceOver order, and posting a real log to a live backend.

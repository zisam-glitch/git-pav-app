# Pav Dental tooth chart · 1 December 2026

Scope: the patient tooth chart (`src/app/(patient)/records/odontogram.tsx`), opened from the Records hub and from Home. The clinician chart editor is unchanged.

## References

Wise has no tooth chart, so its patterns cover only the parts around the chart. All three are layout references with no copy reused:

- Review details ([Mobbin f990eb35](https://mobbin.com/screens/f990eb35-85c9-41e4-9a75-4f11cd79e79c)): back circle, large title.
- Activity list ([Mobbin dbd8e658](https://mobbin.com/screens/dbd8e658-3f48-42f6-85d1-f9845a925cec)): circle rows with a status subtitle.
- Schedule details ([Mobbin db8670cd](https://mobbin.com/screens/db8670cd-2c24-4da9-83cb-2c72d81dab19)): label and value pairs.

The chart follows UK odontogram convention instead.

## Problems fixed

- **Wrong title.** The screen was titled "Clean progress". It is now "Tooth chart", with "28 teeth charted · Updated 20 Nov 2026" below it. The date is the latest record's `updatedAt`, in UK time.
- **Mirrored lower arch.** The upper row read 18…11 21…28, but the lower row was drawn 38…31 41…48, so the patient's left and right were swapped. Both rows now use the existing `UPPER_CHART_ROW` / `LOWER_CHART_ROW` (48…41 31…38), are labelled with their FDI numbers, and have "Your right" / "Your left" under them.
- **Tiny targets.** Teeth were 15 × 24pt. Each is now a 44pt-tall target at least 19pt wide, with a 6pt midline gap. Every finding also has a full 72pt row.
- **Unrecorded shown as sound.** A tooth without a record could read as healthy. It now says "Not recorded" everywhere, and loading or failure never draws a chart. The previous selection defaulted to tooth 18, which is often unrecorded; it now defaults to the first charted tooth.
- **States.** Loading shows placeholder arches. An initial failure shows an alert with Try again. A failed refresh keeps the last chart and says so. An empty chart offers Book an examination (same callout as the Records hub). Previously all of these showed the empty skeleton chart.
- **Colour only.** Fillings and crowns had no colour. The chart now uses five fills with a key: sound, decay (red outline), filling or crown (warm fill), missing (dashed), not recorded (grey). Each tooth's accessibility label still says its condition in words.

## Unchanged

- Clinical words: the surface names ("Occlusal (biting)" and so on) and condition labels ("Decay recorded", "Filling", "Crown", "Missing", "Sound"), plus the sheet's closing line.
- The sheet keeps recorded condition, surfaces, dentist notes and Book an appointment. It now uses label/value pairs instead of grey cards.
- The `tooth` and `toothModal` deep-link parameters.
- The patient-facing condition model now lives in `src/features/records/tooth-chart.ts`. It accepts the server's `teeth` wrapper, a whole-tooth `condition`, and both "filled" and "filling".

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with isolated synthetic data: `prepare-records.py STATE records/odontogram`. The fixture now gives each tooth its real quadrant, leaves the four third molars unrecorded, and adds one synthetic note and one crown. Times and bundle hashes are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/chart-before.png`, `native/sheet-before.png` |
| Populated | `native/chart-populated.png` |
| Tooth 46 tapped in the chart | `native/chart-selected-46.png` |
| Sheet: decay with note | `native/sheet-decay.png` |
| Empty | `native/chart-empty.png` (one source edit before final; only the error-state subtitle changed after it, and this state does not render that) |
| Loading | `native/chart-loading.png` |
| Initial error | `native/chart-error.png` |

## Tests

`src/__component__/tooth-chart.test.tsx` has 12 tests. They cover:

- arch order facing the patient
- "not recorded" versus "sound"
- selecting a tooth in the chart and opening its sheet
- findings order and wording, the dentist note and the booking route
- the deep link
- loading, initial error with retry, empty, and refresh failure with cached data
- the model's server-shape handling

The Maestro journey now checks for "Findings" after opening the chart.

## Not covered

- Larger text: the 16-tooth rows do not reflow; FDI labels are 10pt and hidden from VoiceOver, while each tooth's label carries its number.
- Smaller iPhones: an SE-width screen leaves about 17pt per tooth.
- Android and VoiceOver order, which were not run.
- Live backend charts.
- Whether "Decay recorded" and the colour key need clinician review: their wording predates this pass, but how prominent they are on screen is new.

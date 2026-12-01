# Pav Dental Records hub · 1 December 2026

Scope: the Records tab only (`src/app/(patient)/(tabs)/records.tsx`). The six screens it opens (tooth chart, oral health activity, treatment plans and detail, prescriptions and detail, documents, payment plans) keep their current design and are the next candidates.

## Reference

Wise iOS Payments tab ([Mobbin dad183c2](https://mobbin.com/screens/dad183c2-80c8-4fa5-9efa-10766f8fd940), `references/wise-payments-tab.jpg`, 1179 px, 3x): large title, titled sections, outlined-circle rows with a plain chevron. The balance More sheet ([Mobbin e7416f1a](https://mobbin.com/screens/e7416f1a-9907-4508-8a93-f8e38e383132)) confirmed the same row treatment. Both are layout references; no financial copy is reused.

## What changed

- The Documents / Activity & recall / Estimates segmented filter is gone. It hid four of six destinations at any time. All six now show at once, grouped under **Your dental health**, **Treatment** and **Paying for treatment**.
- The three-number metric card and the non-interactive "Clinical timeline" banner are removed. The same facts now sit in row subtitles: "28 teeth charted · 3 with findings" and "Next check-up due in about 3 months".
- Wording fix: the old card counted any filled, crowned or missing tooth as an "active issue". The hub now says "with findings", which is what the chart records. Recall uses days under 60, then rounded months, and "Your check-up is due" at zero.
- Truthfulness fix: the old "Initial dental charting pending" card appeared while the chart was still loading or had failed. The new "No chart yet" prompt (with Book an examination) appears only when the chart has loaded empty. Loading says "Loading your chart". An initial failure shows a plain alert with Try again (refetches chart and insights). A failed refresh keeps the last summaries and says so, like Bookings.
- Custom header (navigator header hidden): 32/38pt title 16pt below the safe area, 22/28pt section titles, 16/22pt row titles, 14/20pt subtitles, 48pt outlined circles (#D6D6D3 1pt) with 24pt ink glyphs, 16pt icon gap, 72pt minimum rows. Same row tokens as Bookings.
- Icons come from the vendored Wise set: grid (tooth chart), clock, document, documents and card. Prescriptions uses the existing approved `pill` specialist glyph. The `tooth` specialist mapping draws a hospital building and was not used here.
- Routes are unchanged; pull to refresh is kept.

## States and evidence

Native captures from a compatible prebuild shell (`com.pavdental.app`, iPhone 17 Pro, iOS 26.5, 1206 × 2622 px, 3x). The shell is a copy of the installed simulator app, and its JS bundle was replaced with isolated synthetic entries from `docs/design-process/native-review/prepare-records.py`. No native code changed, so no rebuild was needed. Expo Go was not used. All data is synthetic. Times, bundle hashes and file hashes are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/records-before.png` |
| Populated | `native/records-populated.png` (recaptured after the last source change; supersedes an earlier frame) |
| New patient (empty chart) | `native/records-new-patient.png` |
| Loading | `native/records-loading.png` |
| Initial error | `native/records-error.png` |
| Cached refresh error | `native/records-cached-error.png` |
| Tooth chart tap (not redesigned) | `native/downstream-tooth-chart-unchanged.png` |

Open `index.html` through a loopback server (`python3 -m http.server 8770 --bind 127.0.0.1 --directory docs/visual-review/records-2026-12-01`). The viewer JavaScript passed `node --check`. The page was not exercised interactively in a browser in this pass.

## Tests

`src/__component__/records-hub.test.tsx` (8 tests) covers every route, the summary wording, the empty-only examination prompt, loading without an empty claim, initial error with retry of both requests, and cached data kept after a refresh failure. The Maestro journey `j6-patient-records.yaml` was updated to the new labels ("Your dental health", "Tooth chart", "Prescriptions"); it still visits the same four destinations.

## Not covered

Larger text, smaller iPhones, Android, VoiceOver navigation, and live backend chart/insights responses. The downstream screens are unchanged. The tooth-chart capture also shows a fixture limit: every synthetic tooth uses quadrant UR.

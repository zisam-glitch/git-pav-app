# Homepage actions · revised optional behavior

The owner revised the first implementation: Actions must mix required and optional suggestions with no more than three cards, and completion must wait until Optional has been opened at least once. This replaces the earlier behavior in `README-v1.md` / `index-v1.html`.

## Current behavior

Required email/phone verification and profile setup stay first in Actions until saved completion. Optional suggestions fill remaining places; the full Optional tab lists the remaining suggestions. Passcode and profile retain a single ordered setup action where appropriate.

Profile suggestions include emergency contact, notification preferences, passcode protection, a child and a payment method. Existing nested or flat emergency contacts, linked dependants, payment methods, enabled protection and saved notification preferences suppress their suggestions. The notification API returns `updatedAt` only with a saved preference record; automatic default values do not count as configured preferences. Backend semantics were inspected read-only; no backend or schema change was made.

Opening an optional destination clears that suggestion even without saving. Tracking happens when Profile’s actual destination route opens, whether entered from Home or Profile, and when the passcode setup screen opens. Pressing an action before navigation does not clear required work. Only acknowledgement flags and optional IDs are stored locally, scoped by account; no health/profile answers are copied to the progress store. The flags persist across app restarts on this device.

The section stays after required completion if Optional has not been opened. Opening Optional records acknowledgement and keeps the list readable during that visit. Leaving Optional/Home, then returning after required work is complete hides the section. If required work remains, the section stays.

## Verified native states

Fresh prebuild captures include three mixed Actions, four profile Optional suggestions, unsaved emergency contact opening followed by removal/refill, saved-profile suppression, required completion with section retained, Optional acknowledged while still readable, and hiding after leaving Home and returning. Synthetic networking/storage are isolated in an ignored fixture. No live SMS, consent or payment submission. Normal native review startup was restored.

Visual card geometry, outline icon family, greeting/header and bottom tab styles remain unchanged. The saved user-supplied Wise reference remains beside the app screenshots. Its crop scale is estimated at 1.5x; native captures are 3x. The header’s first 180pt is pixel-identical to the approved baseline.

## Checks

Typecheck and the full required mobile suite passed: 48 component suites / 243 tests plus scripted suites. Tests cover the mixed three-card cap and refill, required persistence, existing-item suppression, route opening without saving, per-account persisted acknowledgements and the revised section visibility rule. Targeted lint has zero errors and the same two existing homepage `any` warnings.

Native navigation and screenshot states were inspected in DeviceHub. Interactive browser access is unavailable in this chat; HTTP image responses, capture hashes and comparison JavaScript syntax were verified. Earlier screenshots and rules are retained separately with explicit earlier labels.

## Original-frame visual refinement

The original full-resolution Wise screenshot matching the supplied crop was located in the saved registration reference set (Mobbin dbcd1a60-6390-4991-b749-a27f38f64bfd). The current review uses its known 3x scale instead of estimating the screenshot crop scale. Full source, URL, and unretouched card/icon crops are included.

Cards now have a true 80pt minimum height (formerly 81pt after border and padding), 16pt corners (formerly 12pt), a 1.5pt neutral dashed outline with explicit 6pt dashes / 6pt gaps, 16pt insets and 10pt row gaps. Dashed SVG geometry follows measured layout dimensions, including text wrapping. Local outline glyphs preserve the existing Iconsax Linear paths with a 2pt reference stroke; shared AppIcon and header/tab icons remain unchanged. The circle stays 48pt, and the plus badge now has a 16pt green core within a 20pt pale-rimmed outer circle. Icon and idle-pill fills were corrected against source pixels. Card labels retain the matching registered Inter SemiBold at 16/22pt.

The suggestion now reads “Dependants & family”, matching Profile. Optional/opened and required-completion behavior is preserved. Seven affected native states were freshly recaptured after the final visual changes. Normal native startup restored. Typecheck, targeted lint (no warnings/errors in changed visual files), full scripted checks and 48 component suites / 243 tests passed. Header comparison remains zero changed pixels.

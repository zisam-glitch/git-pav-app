# Pav Dental accepted baseline

Read this for Pav Dental work. These decisions were accepted for registration on 30 November 2026. Verify current source before reusing numeric values elsewhere; different control roles can legitimately differ.

## Find the implementation and evidence

The illustrated app was developed in a worktree whose path ended in `git-pav-app/pavdental`; the main checkout once held an older app. Locate the correct current worktree instead of hardcoding that historical path.

Within the matching app, inspect:

- `docs/visual-review/registration-2026-11-29/IMPLEMENTATION-HISTORY.md`: owner requests, iterations, rejected approaches, actual build/capture process and references.
- The review folder’s `README.md`: artwork prompts and detailed pass notes. Later sections supersede intermediate measurements.
- `reference-map.json`, `capture-manifest.json`, `control-crops/manifest.json`: pairings, capture provenance and real crop rectangles.
- `src/theme/controls.ts`, `typography.ts`, `spacing.ts`, `colors.ts`.
- Shared Input, Button, ThemedText, AppIcon, IconButton and OtpInput components.
- `src/features/auth/auth-form.tsx`, `auth-visuals.ts` and onboarding selection/detail-sheet primitives.

The historical local viewer ran at `http://127.0.0.1:8766/`. Check the current server and directory before reusing that URL.

## Accepted visual rules

| Role | Registration baseline |
| --- | --- |
| UI font | Bundled Inter v4.1 Regular, Medium, SemiBold, Bold; actual weights through ThemedText |
| Display type | Existing Wise Heavy hero treatment; 48/44pt on illustrated auth heroes |
| Field label | 14/20pt semibold |
| Body / secondary | 16/22pt body; 15/21pt or 14/20pt secondary according to role |
| Button label | 16/24pt semibold |
| Field | 48pt height, continuous 10pt corners, 16pt inset |
| Rest / focus outline | 1pt / 3pt; border overlay does not move text |
| Single-line input | No forced line height; no extra vertical padding; native vertical centering |
| Form / sheet action | 52pt / 48pt; capsule radius is half rendered height |
| Navigation circle | Usually 40pt; smaller close circle inside sheets; radius follows diameter |
| Close glyph | 11-unit diagonal, 1.5-unit square-ended stroke in a 24-unit view box |
| Other icons | Iconsax Linear; search uses the measured 24pt/2-unit treatment |
| Colors | Ink #163300, accent #9FE870, auth canvas #FDFBFC, resting border #868685 |

Profile/address headings and completion have measured local sizing. Reuse actual role-specific source rather than forcing every heading or action into one global value.

## Preserve explicit product decisions

- Login is email-first; an existing email advances to password. Text-code login remains available.
- The fixed +44 box always has the 3pt green focus border, including before the adjacent phone field is focused. This applies in signup and text-code login.
- The resend-success sentence beginning “If … needs verifying” was removed. Cooldowns/errors remain; separate initial sent-email helper text was not universally removed.
- Country of residence precedes DOB and offers England, Scotland, Wales and Northern Ireland. No initial country is assumed. The address implementation remains UK-based.
- Profile/address/medical/privacy setup pages do not show the former progress pills.
- Address searches are explicitly submitted, use the existing native geocoder, ignore stale results and never infer a house number from a postcode centroid. Hide manual-entry and text Go back actions while typing; retain the top arrow.
- Medical and consent overview rows open detail sheets. Save applies the draft; Close discards unsaved edits. Consent overview shows title and status only; full statements and required-consent gating remain inside the flow.
- Completion offers dental actions: Book online, Visit a dental van and exploration. Device protection uses native device authentication.

## Rejected keyboard experiment

The owner explicitly reverted the pasted keyboard-blending task. Do not reintroduce its InputAccessoryView/KeyboardActionBar experiment, adaptive keyboard backgrounds, automatic appearance changes, native background plugin or app-wide dark-mode changes as part of matching another flow. The accepted app appearance remained light. The separate single-line input centering fix was retained.

The user may revise any of these decisions later. Preserve them while working elsewhere; when a shared primitive changes, recheck accepted registration states affected by that change.

## Scope and evidence

The native reference build was iPhone 17 Pro / iOS 26.5, not a guarantee about every OS/device. The review contains 28 native screenshots plus a GP input sheet. An earlier motion recording is labelled separately. Latest recorded checks passed TypeScript and the full suite, including 45 component suites / 231 tests; rerun the relevant current checks after implementation.

Visual QA used synthetic identities and an ignored offline fixture. Final consent was not submitted. Follow repository rules for clinical/legal wording, sensitive data and paid services; visual approval does not expand authorization for those actions.

---
name: pav-native-design-match
description: Refine or extend Pav Dental mobile screens using approved app and external references, reference-led Gemini and OpenAI artwork, native prebuild verification, and a paired screenshot review page. Use for visual matching and flow polish across the mobile app; not backend-only work or automatic redesign of accepted screens.
---

# Pav Native Design Match

Carry a requested mobile flow from reference inspection to implemented, verified native screens and a shared comparison. Use the accepted registration flow as the app’s baseline. Preserve the user’s requested scope and product behavior.

## Establish the target

- Confirm the active checkout/worktree, app folder, installed binary and target route before editing. Read applicable AGENTS.md. The registration work once inspected the old checkout while a different illustrated app was installed; directory names and a plausible screenshot do not establish version identity.
- Read [Pav baseline](references/pav-baseline.md) when working in this app. Inspect the current implementation and shared primitives; historical paths and measurements are starting evidence, not substitutes for current source.
- Identify the states that matter for this request: resting/focused fields, keyboard, loading/results, validation, sheets, success and any permission/authentication state. Scale the set to the actual change.

## Inspect references

Use a supplied design or the closest approved app screen first. Select external patterns for the specific interaction when needed; Wise is the established reference, not a requirement to copy financial content into dental flows.

Prefer available connectors. Load the relevant Mobbin/Figma skills before their tools, as those tools require. If access or quotas prevent Figma work, proceed with saved references or Mobbin and report the limitation. Do not silently invent an inspected reference.

Save high-resolution reference screenshots with source URLs/IDs and label each as an exact target, layout reference or approved internal reference. Compare actual pixels at their source scale. Differences in device width, safe areas and native OS UI should not be mistaken for app layout errors.

Before editing UI, use the available design skill’s applicable craft guidance. Retain the established icon family; use the icon skill when changing glyphs.

## Implement the matching pass

Trace visible drift to shared tokens/components, local overrides, wrong versions or unfinished UI transitions. Fix the cause at the narrowest useful level. In particular:

- Verify the actual registered font and weight. Check labels, body, headings and action text separately, including wrapping and text length.
- Measure input height, text inset, resting/focus stroke, corner radius and group gaps. Keep text layout independent of border thickness; preserve native single-line centering.
- Derive capsule/circle radii from rendered dimensions. Check optical glyph bounds and stroke weight, not just nominal icon size.
- Inspect shared style order: a later local override can defeat focus styling or heading size.
- Keep existing validation, navigation, saved/draft behavior and accessibility behavior. Wording changes must stay within the user’s request and existing product facts.

Use existing artwork for the same subject. If new or changed raster artwork is needed, follow [Artwork workflow](references/artwork.md): attach the actual reference to Gemini, then use OpenAI for the final transparent asset. Do not generate assets merely because this skill mentions artwork.

## Verify in the native prebuild

Follow [Native verification](references/native-verification.md) for builds, isolated synthetic previews and capture. Use the native prebuild, not Expo Go. Keep the system keyboard/authentication prompt real.

After updating/installing the app, restart it and confirm the visible state is from the intended source. Inspect the finished native state before capturing. A screenshot taken during keyboard/sheet animation is not a layout verdict.

Run the app’s required checks and any meaningful interaction checks for changed behavior. Do not add tests that simply mirror style values. A mocked visual preview does not establish production delivery, payment or consent success.

## Refresh the shared comparison

Read [Comparison workflow](references/comparison.md). Reuse the project’s review page where practical. For a new flow, `scripts/build_review.py` generates a paired gallery, synchronized inspection view and hash/provenance manifest from a JSON spec.

Place references beside real app captures. Include enlarged real crops when border, weight, spacing or corners need closer inspection. Keep each source at the same point scale; do not stretch screenshots until they appear equal.

Refresh every affected capture after a local change; refresh the complete relevant set after shared styles change. Label older captures and motion recordings explicitly. Verify the images, hashes and page behavior with available tools. If interactive browser access is unavailable, check served files/script syntax and inspect actual image pairs, while stating the narrower verification if relevant.

Repeat compare → identify cause → fix → native verify → recapture until the requested scope is resolved. Stop when the observed result satisfies the request; do not invent new redesign work.

## Finish

Restore temporary review startup overrides and leave production routing/configuration intact. Record final choices, reversals, artwork provenance, remaining intentional differences and verification in the flow’s review notes. User-directed reversals remain binding unless the user changes direction.

Report the concrete result with the review link, relevant checks and material limitations. Do not claim stale screenshots are fresh, reference artwork was attached when it was not, or live backend behavior was verified through an offline fixture.

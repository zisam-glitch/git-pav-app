# Reference-led artwork workflow

Use when a flow actually needs new or changed raster artwork. Keep existing approved artwork for the same subject. Use established vectors for icons and logos rather than generating them as bitmaps.

## Prepare the reference

Inspect the actual reference image. Prefer the approved app asset when extending the same illustration family; use the relevant external artwork screenshot when matching that subject. Keep the original image and its source URL/ID in the flow’s evidence.

Read the available image-generation skill before using OpenAI generation/editing, and use current tool instructions. Discover available Gemini capabilities before choosing a connector or browser path. Use the requested Chrome BG profile when available; verify the selected browser/profile rather than silently using a different signed-in account.

Attach the actual reference to Gemini and verify the attachment is present before generation. A prompt saying “like Wise” is not a substitute for an image attachment.

## Gemini first

Adapt this prompt to the subject and inspected reference:

> Generate a standalone [subject and meaningful features] using the newly attached [approved asset/reference] as the strict visual reference. Match its [material], [palette], [edge treatment], [depth], [angle] and [proportions]. Keep [features needed to communicate the product meaning]. Center the complete object on a square canvas with about [appropriate margin] clear space. [White or supported transparent background suitable for finishing.] No UI, phone frame, ground shadow, extra subjects, unrelated marks, invented personal details or unnecessary text. Produce the artwork itself.

For the accepted Pav family, the material is matte painted paper/plaster, with chunky sculpted depth, irregular edges and mottled cyan/turquoise/teal, pale green/lavender and cobalt details. Do not carry these colors/materials into an unrelated user-specified art direction.

Review the generated image before proceeding. If the subject, silhouette or material is wrong, correct it in Gemini rather than assuming background removal will fix it. Download/retain the actual source output and record the prompt.

## OpenAI final asset

Supply the Gemini output as an image reference. Include the original approved artwork too when a material/style correction needs it. Inspect any local target before editing and follow the image tool’s rules for referenced images.

Adapt the finishing prompt:

> Finalize the supplied Gemini artwork as a production transparent PNG. Preserve its subject, identifying features, silhouette, proportions, angle and [approved texture/palette]. Remove the entire background, including internal openings such as [padlock shackle], ground shadow and white fringe. Refine edges without changing the object or introducing gloss. Center the complete object with [margin], no cropping, UI, additional objects or fake checkerboard.

Set true transparency in the tool. Do not simulate it with a white/checkerboard background. Check alpha and edge quality, including internal holes. Preserve existing transparency on later edits unless the user asks otherwise.

## Verify and record

- Inspect the final image and its native placement: optical size, transparent margin, aspect ratio, title gap and alignment with approved heroes. A square canvas does not guarantee equally sized visible objects.
- Reuse the established artwork container/type treatment where the role matches. Do not stretch the raster to compensate for a bad composition.
- Keep final assets in the app’s asset folder with role-based filenames. Keep provenance in review notes: attached reference, source URL, actual Gemini prompt/output, actual OpenAI prompt/output and final asset path. Distinguish source generations from later edits.
- If Gemini is unavailable or blocked, continue independent UI work and state what remains missing. Do not label an OpenAI-only generation as the completed two-stage workflow. No need to ask for approval again for an already-authorized reversible generation; obtain missing required input only when it blocks the asset.

The registration review README holds the actual envelope, checkmark, padlock and profile-card prompts. Read it when extending those assets; this guide is a reusable prompt structure, not a claim that every subject uses identical wording.

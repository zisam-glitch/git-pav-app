# Shared comparison page

Reuse an existing comparison page when it already supports the review. Do not replace bespoke controls or earlier decision notes simply to use the helper. The bundled script is useful for a new flow or a plain repeatable gallery.

## Folder and spec

Keep evidence under the app’s `docs/visual-review/<flow-and-date>/` or its established equivalent. Copy references and accepted native captures into that folder. Keep public/synthetic data only; serve on loopback unless wider exposure is explicitly authorized.

`build_review.py` uses Python’s standard library. It does not capture UI, generate artwork, redraw screenshots or decide whether a native state is correct. It validates local evidence, writes a paired viewer and records hashes.

Create `review-spec.json` in the evidence folder:

```json
{
  "title": "Appointments comparison",
  "buildLabel": "Native iOS prebuild · target device and OS",
  "note": "Reference content differs; compare the stated interaction and geometry.",
  "pairs": [
    {
      "id": "appointment-details",
      "title": "Appointment details",
      "state": "Resting form",
      "note": "Compare heading, labels, borders and action spacing.",
      "reference": {
        "path": "references/details.webp",
        "scale": 3,
        "role": "Layout reference",
        "sourceUrl": "https://example.com/actual-reference"
      },
      "app": {
        "path": "appointment-details.png",
        "scale": 3,
        "status": "current",
        "capturedAt": "actual ISO capture time",
        "buildId": "actual native build or source revision",
        "sourceCapture": "original native screenshot filename"
      }
    }
  ]
}
```

Replace example values with observed provenance. Scale is source pixels per layout point; determine it from device/capture evidence. The helper reads PNG/WebP widths; provide `pixelWidth` for another format. A current capture requires an actual ISO timestamp and build ID. An earlier capture uses `status: "earlier"` and stays labelled.

Optional top-level `details` is a list of pairs using the same shape, with unique IDs, for real enlarged control crops. Crop using an appropriate non-generative image-analysis tool and retain source image/rectangle/scale in a crop manifest. The helper displays supplied crops; it does not manufacture them. Both crops must preserve their original point scale.

## Build and inspect

```sh
python3 /path/to/pav-native-design-match/scripts/build_review.py /path/to/review-spec.json
python3 -m http.server 8766 --bind 127.0.0.1 --directory /path/to/evidence-folder
```

The helper writes `index.html` and `index-captures.json` beside the spec. Use `--output review.html` to choose another filename. It refuses to overwrite an unrelated custom page. Regenerating its own output refreshes image cache keys from content hashes.

Inspect the served page when browser tools are available. Confirm paired images/labels, zoom, synchronized scrolling, navigation and long notes. The inspector uses equal point scale rather than forcing different phone widths to match. Enlarged crops provide the cleanest comparison of two fields or two buttons at 200–400%.

When browser control is unavailable, check HTTP responses and script syntax and inspect the actual images/contact sheets through available image tools. Report the narrower check when it matters; do not claim interactive controls were exercised.

## Final audit

- Native images show the final implementation and actual requested states.
- References have attributable sources and accurate roles.
- Capture timestamps/revisions and freshness labels are truthful; old motion is separate.
- Text/icon size, weight, corners, border thickness, insets, group gaps and keyboard/sheet states have been inspected.
- PNGs were not retouched to hide mismatches. Crop sources/rectangles remain traceable.
- Gallery, notes and manifests point to the same files; hashes and cache keys update together.

Preserve the final accepted decisions and reversals in the flow’s notes. Link detailed history when useful rather than copying the entire registration history into every new flow.

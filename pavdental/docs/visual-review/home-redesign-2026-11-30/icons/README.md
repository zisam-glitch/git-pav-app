# Shared Wise icon migration

The owner supplied the local Wise icon library and confirmed the target was the Pav Dental mobile app. They approved keeping specialist symbols absent from the library. The shared AppIcon renderer now uses original Neptune SVG path data, viewBoxes and even-odd fill rules. Existing sizes, colors, touch targets, labels and routes stay with their controls. Wise's path geometry determines weight; no outline tracing, stretching or artificial stroke override is applied.

The app vendors only the used source SVGs, license and hashes under assets/icons/wise. There is no runtime reference to the external scratch folder and no new package dependency. The semantic mapping lives in src/components/wise-icon-map.ts. Existing callers and Linear/Bold props stay compatible; available official filled variants are used for checked circles and stars.

The local tab-house SVG, new-booking plus SVG and setup-card path overrides now use the shared renderer. Dashed borders and clinical diagrams remain layout/data graphics. Raster illustrations and the Pav Dental logo are not interface glyphs and remain unchanged.

Specialist exceptions: connectivity and live-call controls, dental/medical subjects, dental van, and the neutral flag have no matching neutral Wise symbol in this set. Their existing glyphs remain explicitly listed in the mapping and provenance. Wise's gift-shaped invite and branded fast-flag were excluded. All original semantic names remain available.

Native verification uses an ignored four-page atlas of the actual AppIcon at 24pt/32pt plus representative actual homepage/profile screens in the iOS prebuild. API/storage data in these review screens is synthetic. It does not establish live backend delivery or exhaustive navigation through every screen. No screenshots are retouched. The atlas's labels use native system text for verification only; product fonts and typography are unchanged.

Native capture timestamps, source filenames and SHA-256 hashes are recorded beside the page. The earlier homepage captures elsewhere are explicitly labelled as predating this global icon change. Normal review startup is restored after verification.

Verification result: eight native captures were inspected and their served bytes/hashes verified. Chrome showed the updated main homepage gallery and its current/earlier labels. The separate icon gallery was checked for served image identity and script syntax; browser focus switched between profiles during its attempted navigation. The four native sheets themselves were all visually inspected in Device Hub. TypeScript, targeted ESLint and the full suite passed after final mapping corrections (49 component suites / 260 tests).

Final optical pass: current homepage/discovery/profile/form previews were refreshed after local Home-tab sizing, carousel cross/inset and overview-gap corrections. Atlas glyph geometry and nominal 24/32pt examples are unchanged. The main gallery now includes 15 fresh native captures plus two traceable close-detail pairs against Wise.

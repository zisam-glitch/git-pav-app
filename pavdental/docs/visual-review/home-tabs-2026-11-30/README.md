# Homepage patient tabs review

Scope: patient bottom tabs only. The owner explicitly approved the homepage top and asked that it remain unchanged.

Changed only `src/app/(patient)/(tabs)/_layout.tsx`: four destinations (Home, Bookings, Records, Messages), an outline home silhouette with roof overhang and square base, the existing outline family for other tab meanings, 24pt glyphs, 12/16pt labels, an 8pt label gap and a 67pt bar body plus native bottom inset, and a 6pt outer horizontal inset (expanded when device side safe areas require it). Selected labels are bold (registered Inter-Bold); inactive labels are regular. Inactive icons use the existing neutral border color; scoped label gray keeps small text readable. Profile uses `href: null` so its route remains reachable from the unchanged top shortcut. The message unread-badge logic is retained.

Saved Wise home is the bottom-tab style reference. Its financial labels and glyph meanings are not copied into dental destinations. Icon candidates were inspected through the existing icon workflow; no dependency or generated raster artwork was added. The home geometry is local to the tab shell, leaving shared/header icons intact.

Native iPhone 17 Pro / iOS 26.5 prebuild verification: all four tab destinations select correctly; Profile opens from the top shortcut and Home returns. The offline preview needed explicit empty clinic/message payloads and router facade initialization before its launch override. These changes live only in the ignored review fixture; production Messages and routing screens are unchanged.

The first 420pt of the before/after homepage are pixel-identical: see `top-preservation.json`. `preserved-source.json` records unchanged homepage and shared-icon source hashes. Captures are synthetic and have source filenames, timestamps and hashes. The gallery contains full-screen reference/app pairs, native before/after, all four active states and enlarged tab/top crops.

Checks: `npx tsc --noEmit`, `npm run test:all` (45 component suites / 231 tests, plus scripted suites), targeted tab-shell lint and diff whitespace checks passed. The installed prebuild is refreshed after verification using the normal review startup.

## Divider and spacing correction

Rechecked ten additional Wise iOS Mobbin frames (home, scrolled home, payments and cards). All originals and source URLs are saved in `references/wise-tab-frames.json`; nine light frames are selectable in `overlay.html`. The dark frame is retained as pattern evidence only.

Light references place the divider at 751pt on an 852pt phone: a 101pt total tab bar, including its 34pt bottom safe area. The shell now has a 67pt body, a 1pt `colors.separator` divider, 8pt top padding and the existing 6pt outer inset. One point of local optical correction aligns the icon with the reference: its visible top is 85pt above the screen bottom. Home label ink sits within 0.33pt of the reference, with the registered 700 weight matching its stronger selected label. Dental destination names and established outline icon meanings are intentionally retained. No global typography or header changes.

The overlay supports opacity, difference blend, side-by-side, 100–400% zoom, and an 80pt Home-slot crop. Full bars align at centre/bottom without resampling: reference width 393–393.33pt versus native 402pt. Crops contain the full top boundary and exclude the Mobbin footer. The earlier four-tab spacing is retained as `home-spacing-before.png`, with original provenance in `spacing-before-source.json`. All five affected current native states were recaptured after the final change. Top 420pt still has zero changed pixels.

Checks: typecheck and all required tests pass (45 component suites / 231 tests plus scripted suites), with targeted lint and whitespace checks. Native navigation was inspected and captured through DeviceHub. Browser control is unavailable in this chat; the served page, linked image files, JavaScript syntax and actual source crops were checked without claiming interactive browser verification. Normal native review startup is restored.

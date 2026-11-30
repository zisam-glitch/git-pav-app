#!/bin/bash
# Run from pavdental/. Simulator-only, ignored fixture; never a release build.
set -euo pipefail
: "${PAV_REVIEW_APP:?Set PAV_REVIEW_APP to a disposable compatible simulator .app}"
: "${PAV_REVIEW_SIMULATOR:?Set PAV_REVIEW_SIMULATOR to a booted simulator UUID}"
entry=${1:-.expo/bookings-review-entry.cjs}
[[ -f "$entry" ]] || { echo "Missing ignored review entry: $entry" >&2; exit 1; }
[[ -d "$PAV_REVIEW_APP" ]] || { echo "Simulator app not found" >&2; exit 1; }
platform=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleSupportedPlatforms:0' "$PAV_REVIEW_APP/Info.plist")
[[ "$platform" == iPhoneSimulator ]] || { echo "Only simulator .app bundles are supported" >&2; exit 1; }
xcrun simctl list devices available | rg -F "$PAV_REVIEW_SIMULATOR" >/dev/null
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$PAV_REVIEW_APP/Info.plist")
EXPO_PUBLIC_API_URL=https://example.test npx expo export:embed --entry-file "$entry" --platform ios --dev false --bundle-output "$PAV_REVIEW_APP/main.jsbundle" --assets-dest "$PAV_REVIEW_APP"
codesign --force --deep --sign - "$PAV_REVIEW_APP"
xcrun simctl terminate "$PAV_REVIEW_SIMULATOR" "$bundle" 2>/dev/null || true
xcrun simctl install "$PAV_REVIEW_SIMULATOR" "$PAV_REVIEW_APP"
xcrun simctl launch "$PAV_REVIEW_SIMULATOR" "$bundle"

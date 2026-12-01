# Isolated native review templates

Read [the handoff](../../HANDOFF.md#native-prebuild-reproduction) first. Run preparation commands from `pavdental/`. These templates are not imported by production source, do not contain real credentials, and must never become a release entry point.

- `prepare-bookings.py STATE` writes `.expo/bookings-review-entry.cjs`. Eight supported states are listed in its assertion. Dates are relative to the capture day. It uses `home-entry.template.cjs` as its synthetic network/storage base.
- `prepare-records.py STATE` writes `.expo/records-review-entry.cjs` for the Records tab: populated, new, loading, error, cached-error or healthy. It shares the same synthetic base and opens `pavdental://records`; an optional second argument picks another route, for example `records/odontogram` for the tooth chart or `profile/emergency-contact` for the profile screens. It also serves a synthetic patient profile and rejects unknown fields on save, as the server does; it also serves three sessions, the consents, two saved cards, one dependant and a referral summary. Set `BEFORE_FIELDS=1` to model the server before it stored an emergency contact's relationship and before it said which session is current.
- `home-entry.template.cjs` and `registration-entry.template.cjs` are archived synthetic templates. Copy them into `.expo/` before bundling so relative imports resolve correctly. Update only isolated synthetic state for a new capture; Home's archived dates may need adjusting.
- `refresh-ios-prebuild.sh ENTRY` bundles into a disposable compatible simulator `.app` selected through `PAV_REVIEW_APP`, installs onto the booted UUID in `PAV_REVIEW_SIMULATOR`, and cold launches. It rejects non-simulator app bundles. Never point it at a physical-device or release build.

The helper does not operate or capture UI. Use the permitted device/computer tools, inspect a settled frame, capture it, and preserve/inspect the saved file before switching state. Record the actual filename, timestamp, build/source hash and screenshot hash. Then update the paired review and restore normal startup. Production `index.ts` must stay unchanged.

For a fresh compatible native development build use the app's existing `npm run ios` workflow. A previous bundle-refresh technique does not replace native rebuilds when native dependencies or splash configuration change. No native binary, dependency directory, local environment file or simulator data is committed here.

Security regression checks: `npm run test:review-tooling` (also part of `npm run test:all`). Templates match the parsed synthetic origin exactly; the registration gallery uses DOM nodes and textContent. Keep those boundaries when extending the tooling.

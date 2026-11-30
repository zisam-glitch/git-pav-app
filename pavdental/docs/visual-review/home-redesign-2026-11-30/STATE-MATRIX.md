# Homepage verification

All examples use synthetic account/API/storage data in an ignored review entry. Native renders are from the compatible iPhone 17 Pro iOS 26.5 prebuild. They verify rendered state, not delivery from production services.

| State or behavior | Evidence |
|---|---|
| New account, required phone/profile work, optional suggestions | Current native capture; setup and store tests |
| Required complete, optional destinations not opened | Current optional-only native capture with a long name; setup/store tests |
| Required complete and all optional destinations opened | Current empty-account native capture; setup tests |
| Maximum three, required first, saved/already-opened items suppressed | Component/store tests |
| Empty appointment list and plus booking card | Current native capture; booking navigation test |
| Confirmed appointment and service list | Current native capture; route/status/date tests |
| Active van / in-progress appointment | Current native capture; active-request routing tests |
| Initial appointment/service loading | Current native loading capture; component tests |
| Initial appointment/service failure and retry | Current native appointment error capture; component retry/recovery tests |
| Cached appointments/services after failed refetch | Current native captures show warnings and retained rows; cache interaction tests |
| Clinic / video / van channels and category filtering | Component navigation/filter tests; existing native route checks retained in earlier evidence |
| Six discovery destinations and independent dismissal | Component interaction tests; current native artwork placement captures |
| Fixed header, lower list and carousel spacing | Current native initial-viewport captures with the same fixed header; actual production components |

The isolated initial-viewport wrapper positions native ScrollViews for lower/carousel captures because Device Hub's coordinate drag and wheel control are unreliable. It does not change production layouts or routes. Swipe physics have not been newly certified through this wrapper. No screenshot pixels were retouched.

Current captures have source filenames, timestamps and SHA-256 values in native-captures-v2.json and index-captures.json. Earlier captures are explicitly archived; they do not establish freshness after the final 32pt bottom-gap correction.

Checks: TypeScript and targeted ESLint passed. npm run test:all passed: 49 component suites, 260 tests. Existing required checks were retained. These checks cover representative domain states, not every possible backend/network/device combination. Live backend verification, message delivery and consent submission are outside this offline visual review.

Final icon optical refresh: native-captures-optical.json supersedes the prior v2 current-state evidence. All homepage pairs in the main comparison were refreshed after the final local sizing/inset corrections. Actual capture times span the completed review sessions; no timestamps were synthesized.

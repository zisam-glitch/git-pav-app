# Native prebuild verification

## Identify the correct build

Confirm the worktree, package, app identity and installed app before relying on its UI. Read the folder’s instructions and use its existing build/run workflow. Pav mobile checks are `npx tsc --noEmit` and `npm run test:all`; use the current repository’s commands if they change.

Use the native prebuild, not Expo Go. Rebuild native code when dependencies/configuration require it. For JS/assets-only changes an existing compatible native shell can be refreshed with the project’s supported bundling/install process.

A simulator-only offline review may export a JS bundle into an existing `.app`, copy assets, sign that simulator app, install it, then terminate/launch the package. Discover the real `.app`, simulator ID and bundle ID; do not hardcode the registration session’s temporary path/UUID into a new workflow. Do not apply simulator ad-hoc signing to a physical device or release build.

Installing a new bundle can leave an older in-memory app session active. Cold-restart it and confirm the expected change before capturing.

## Isolated review state

Prefer the real reachable flow with synthetic data. Use an existing review fixture for hard-to-reach states when appropriate. A temporary fixture must stay ignored/local, target synthetic services and preserve production entry points, validation and navigation. Do not add production backdoors or disable security to simplify screenshots.

Keep auth/storage/network fixtures distinct from real native capabilities. Verify native keyboards, geocoding and device-authentication behavior with their real modules where relevant. Synthetic mocks must not be reported as live backend delivery or completed legal/financial actions.

Startup routing can race authenticated redirects. Observe the actual route, then adjust only the isolated preview setup if needed. Restore original startup overrides after capture. Do not broadly rewrite production routing to make a review route convenient.

## Inspect states and interaction

Use the permitted computer-use or dedicated device tools for UI interaction and capture. Follow their current documentation; this skill does not authorize shell-based UI automation that the environment prohibits. CLI build/install/launch/log operations and UI interaction are different activities.

Use fresh accessibility/visible state after actions; do not reuse stale control indices. When coordinate interaction fails, use supported accessible controls or a documented preview route. Do not blindly repeat clicks through unknown states.

Check the states relevant to the change:

- Resting versus focused controls, real text centering and changing outlines.
- Keyboard open/closed, numeric/default input, action placement and safe-area clipping.
- Loading, results, clear/edit, stale search response and error recovery.
- Sheets opening/closing, long text, draft Save versus Close and relevant inputs.
- Native authentication/permission state when the flow depends on it.
- Reduce Motion or other supported settings when the change affects them.

Use synthetic details such as preview@example.test. Do not submit final consent, payments or real clinical data to obtain a success screenshot. Respect current action-time confirmation requirements; use an isolated preview for the visual success state when appropriate.

## Capture trustworthy evidence

Wait until the requested state is visibly present. A keyboard can affect layout before its keys finish rendering; a sheet can still be moving when an action returns. Inspect the settled frame and retake incomplete captures. Do not edit a screenshot to conceal a broken state or add a keyboard that was not captured.

Record device, OS, native build/revision, capture time, source screenshot filename and hash. Associate each screenshot with its actual state. “Empty-code validation” is not “server-rejected code.” Hashes prove file identity, not screenshot freshness or correct UI behavior.

Refresh affected screenshots after the last visible change. If a shared font/control changes many screens, capture the complete relevant flow. Recheck previously accepted registration states that use the shared primitive. Label retained earlier video/screenshots rather than implying they were recaptured.

Run required checks once the implementation is ready. Repeat or broaden when later changes, failures or unresolved concerns justify it. Record actual results and distinguish baseline lint warnings from introduced errors.

Restore preview startup and verify normal entry. Keep a concise review note describing the final behavior, important reversals, tests and intentional product/OS differences.

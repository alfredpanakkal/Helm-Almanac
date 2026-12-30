# Android implementation plan — Helm Almanac

**Status:** Phases 0–3 complete; Phase 4 implementation underway; verification pending  
**Target:** Android application alongside the existing web application  
**Repository:** `alfredpanakkal/Helm-Almanac`  
**Baseline:** `main` at `0f26e9d40f1eb3425fec20a2767f611c0641994a`  
**Production strategy:** Implement and verify all phases on this pull request. Do not merge until the release gates pass and the owner approves.

## 1. Objective

Deliver Helm Almanac as an installable Android application by packaging the existing React 19 + TypeScript + Vite application with Capacitor. Reuse the current UI and calculation code wherever possible.

Android is an additional deployment target. The existing web application at `almanac.helmology.com` must remain independently buildable and deployable through the existing Cloudflare Workers Static Assets configuration.

## 2. Non-negotiable constraints

1. Do not change astronomical, sight-reduction, compass, or navigation formulas as part of platform integration.
2. Preserve public calculation exports, input/output contracts, rounding behaviour, and established results.
3. Preserve every existing local-storage key and record shape:
   - `helm_observer_cache`
   - `helm_active_tab_cache`
   - `helm_saved_waypoints_cache` (legacy source)
   - `helm_positions_cache`
   - `helm_calculations_cache`
   - `helm_history_cache`
   - `helm_vessels_cache`
   - `helm_preferences_cache`
   - `helm_sight_calculation_defaults`
   - `helm_deviation_cards`
4. Preserve backup format v1 import/restore compatibility. Any future backup expansion requires an explicit versioned, backward-compatible design and tests; do not silently change v1.
5. Preserve the legacy waypoint migration: copy validated records to the current positions key and retain the legacy source key.
6. Keep browser persistence synchronous for existing web callers. Do not convert storage call sites wholesale to asynchronous APIs.
7. Preserve the existing web service-worker caching, offline startup, lazy-feature loading, and recovery behaviour. Make native lifecycle handling additive and isolated.
8. Do not add a backend, account requirement, or cloud-sync dependency. Calculations and user data remain local unless the owner separately approves a future feature.
9. Keep Capacitor/Android-specific code out of the shared calculation core and web-only runtime paths.
10. Keep Vite output and Wrangler/Cloudflare deployment working without requiring Android tooling.

## 3. Target architecture

- **Shared application:** existing React UI, state, validation, and TypeScript calculation modules.
- **Calculation core:** deterministic, platform-independent functions. It must not import Capacitor, Android APIs, browser storage, or UI modules.
- **Platform service boundary:** small interfaces only for capabilities that differ by platform (backup file I/O, sharing, device location/time where needed, lifecycle/system UI).
- **Web adapter:** current browser implementation remains the default and preserves synchronous storage semantics.
- **Android adapter:** Capacitor implementations for native-only capabilities. Do not introduce a second source of truth for application data.

Prefer compatibility re-exports and narrow adapters over bulk file moves or broad rewrites.

## 4. Phased implementation

### Phase 0 — Baseline and repository reconnaissance

**Tasks**
- Confirm the PR branch starts from current `main`; inspect current package scripts, Vite config, Wrangler config, app entry points, storage/backup modules, service worker, and existing test workflows.
- Record the current test/build/browser-verification baseline before editing.
- Inventory browser API usage and determine which calls actually need native adaptation.
- Confirm the Android application ID/package namespace with the owner before release configuration.

**Acceptance**
- Baseline checks and known failures are recorded.
- No source or production configuration changes are made merely for speculative future needs.
- Existing web build and deployment configuration are understood.

### Phase 1 — Calculation-core boundary and regression lock

**Tasks**
- Map public calculation entry points and imports for astronomy, sight calculations, compass error, celestial-navigation geometry, and validation.
- Identify accidental platform coupling, particularly device-time helpers re-exported from astronomy utilities.
- Add or strengthen known-answer regression vectors for each calculation family before changing imports.
- Separate only the platform-dependent helper(s) needed to establish the boundary; retain compatibility exports.
- Compare results with existing expected values and tolerances. Do not modify formulas to make tests pass.

**Acceptance**
- Calculation modules can be imported and tested without DOM, localStorage, navigator, or Capacitor.
- Existing callers continue to compile through stable exports.
- Regression vectors pass unchanged.
- No unexplained numerical output differences.

### Phase 2 — Platform services and data compatibility

**Tasks**
- Define the smallest necessary interfaces for backup file selection/read/write, sharing, geolocation, device time, and app lifecycle.
- Keep current web localStorage implementation synchronous and behaviour-compatible.
- Add an Android file adapter behind the backup interface without changing the backup data schema.
- Preserve backup v1 import and restore, including validation and replacement semantics.
- Surface storage/file errors to callers; never show a success state after a failed write.
- Add tests for empty, malformed, unsupported-version, interrupted, and valid backup operations where applicable.

**Acceptance**
- Existing browser persistence tests pass.
- Existing storage keys and record shapes are unchanged.
- Backup v1 fixtures restore correctly on web and Android.
- Web code does not need Capacitor to run.

### Phase 3 — Mobile web and accessibility

**Tasks**
- Audit the current UI at narrow Android viewport sizes and on a representative large phone.
- Fix only reproducible issues involving viewport/safe areas, scrolling, keyboard overlap, touch targets, focus, or orientation.
- Verify light, dark, system-following, and Bridge Dark theme behaviour.
- Keep established navigation and calculator workflows intact.

**Acceptance**
- Key screens remain usable on narrow and large phone viewports.
- No horizontal overflow or obscured critical actions.
- Keyboard open/close does not make primary inputs or results inaccessible.
- Theme and accessibility checks pass on web.

### Phase 4 — Offline and lifecycle reliability

**Tasks**
- Retain existing service-worker precache, lazy-feature caching, and offline root-shell behaviour.
- Add or extend tests for app restart, offline relaunch, first visit to lazy features, update activation, failed installation, and recovery.
- Verify that Android WebView asset loading works from the packaged local bundle and does not depend on the hosted website.
- Ensure native resume/pause/back handling does not interfere with service-worker updates or stored data.

**Acceptance**
- Existing Playwright offline and constrained-network tests pass.
- Core calculators and already-cached features work offline after initial installation/load.
- Upgrade and recovery tests show no loss of saved user data.
- Web service-worker behaviour remains unchanged unless a demonstrated defect requires a separately tested fix.

### Phase 5 — Capacitor and Android project

**Tasks**
- Select a Capacitor major version compatible with the repository's Node/toolchain and install matching versions of Capacitor core, CLI, Android platform, and official plugins.
- Add isolated Capacitor configuration pointing at the existing Vite `dist/` output.
- Create the Android project and configure app identity, minimum/target SDK, versioning, orientation policy, and required permissions.
- Add Android build/sync scripts without changing the existing web build contract.
- Confirm `npm run build` (or the repository's existing equivalent) still produces the same Cloudflare-compatible static output.
- Add CI checks for web build and Android debug compilation where runner/toolchain support permits.

**Acceptance**
- Android project builds from a clean checkout using documented commands.
- Packaged app loads local bundled assets; it does not simply wrap the production website URL.
- Existing Cloudflare build/deploy remains independent.
- No secrets or signing keys are committed.

### Phase 6 — Native Android integration

Use official Capacitor plugins only where they solve a concrete platform requirement. Keep plugin versions aligned with the chosen Capacitor major.

**Expected plugin set**
- `@capacitor/app`: lifecycle and system back handling.
- `@capacitor/filesystem`: cache-backed backup export file writes; preserve the existing HTML file input for import so Android WebView opens the native file chooser.
- `@capacitor/share`: native share sheet.
- `@capacitor/core` SystemBars API: status/navigation bar styling (built into Capacitor 9; do not add the legacy separate `@capacitor/status-bar` package).
- `@capacitor/splash-screen`: launch screen.
- `@capacitor/keyboard`: only if WebView keyboard behaviour needs it.
- `@capacitor/geolocation`: only if existing geolocation needs a native adapter.
- `@capacitor/network`: only if browser online/offline events prove insufficient.

**Tasks**
- Implement Android backup import/export using the platform file picker and filesystem adapter.
- Implement native sharing for supported export flows.
- Handle Android back navigation without unexpectedly exiting active workflows or losing unsaved input.
- Configure status/navigation bars and splash screen to match the existing Helm Almanac visual identity and system theme.
- Request permissions just in time, explain why they are needed, and handle denial gracefully.
- Add no unrelated native feature or plugin.

**Acceptance**
- Backup import/export round-trips valid data and preserves v1 compatibility.
- Share action opens the Android share sheet.
- Back handling is predictable across app tabs, dialogs, and active forms.
- Permission denial does not crash or block unrelated functionality.
- No Capacitor dependency leaks into the browser build path.

### Phase 7 — Device verification

**Tasks**
- Test on at least one physical Android device and one emulator/API level supported by the project.
- Verify clean install, first launch, app restart, force-close/reopen, upgrade install, offline relaunch, and low-storage/write-failure handling where testable.
- Verify calculations against the same known-answer vectors used by web tests.
- Verify persistence, backup import/export, restore, legacy waypoint migration, theme, keyboard, orientation, geolocation (if retained), share, and back handling.
- Record device model, Android version, app build, test result, and defects.
- Fix defects and repeat affected tests.

**Acceptance**
- No critical or high-severity data-loss, calculation, offline, or navigation defects remain.
- Calculation outputs match the web baseline.
- Saved user data survives supported app update scenarios.
- Device verification evidence is attached to the PR.

### Phase 8 — Release engineering

**Tasks**
- Finalise app name, application ID, icons, splash assets, versionCode/versionName, and store-facing metadata.
- Configure signing through local secure configuration or CI secrets; never commit keystores, passwords, or signing material.
- Generate a release-signed Android App Bundle (AAB).
- Verify the AAB can be installed/tested through an appropriate internal testing route.
- Document repeatable build, signing, version bump, and release steps.
- Prepare Play Store screenshots, description, privacy disclosures, and release notes if Play Store publication is intended.

**Acceptance**
- Release AAB is generated and its signature verified.
- Release build passes smoke tests.
- Signing material is not present in the repository or PR artifacts.
- Web production deployment remains independently releasable.
- Store publication is not performed without explicit owner approval.

## 5. CI and verification gates

Run the repository's existing checks and add Android-specific checks only as required:

1. Existing SEO validation.
2. TypeScript type-check.
3. Unit/regression tests.
4. Production Vite build.
5. Existing Playwright browser, offline, and constrained-network tests.
6. Mobile Lighthouse audit where currently configured.
7. Capacitor sync and Android debug build.
8. Backup compatibility and data-preservation tests.
9. Physical-device test report before release approval.

A failed existing check must be investigated; do not delete, weaken, or skip tests to obtain a green PR.

## 6. Delivery and PR workflow

- Keep all implementation work on this PR branch, grouped into phase-specific commits.
- Update this plan's checkboxes and add concise evidence/results as phases complete.
- Update `PROGRESS.md` with completed work, verification, known issues, and next steps.
- Do not create parallel implementation PRs unless a concrete repository/tooling constraint requires it and the owner agrees.
- Keep the PR in draft while implementation or mandatory verification remains incomplete.
- Do not merge, publish to Play Store, or deploy production Android artifacts without owner approval.

## 7. Estimated effort

Planning estimate: **9–14 working days**, assuming Android tooling and a physical test device are available.

| Phase | Estimate |
|---|---:|
| Baseline and reconnaissance | 0.5 day |
| Calculation boundary and regression lock | 1–2 days |
| Platform services and data compatibility | 1–2 days |
| Mobile web and accessibility | 1 day |
| Offline and lifecycle reliability | 1–2 days |
| Capacitor and Android project | 1 day |
| Native integration | 1–2 days |
| Device verification | 2–3 days |
| Release engineering | 1 day |

This estimate excludes Play Store review time, account setup, and any unexpected defects in existing Android/WebView behaviour.

## 8. Risks and explicit non-goals

**Critical risks**
- User data loss from changing keys, schemas, migration behaviour, or backup semantics.
- Calculation drift from refactoring or changing numerical code.
- Offline regressions caused by remote-hosted assets or service-worker lifecycle changes.
- Native file operations falsely reporting success after failed writes.

**Non-goals for this programme**
- Rewriting the app in Kotlin or another UI framework.
- Replacing Cloudflare hosting.
- Introducing user accounts, cloud sync, or a backend.
- Replacing localStorage wholesale with asynchronous native storage.
- Changing navigation formulas or calculation methodology.
- Adding unrelated product features or redesigning the entire interface.

## 9. Phase tracking

- [x] Phase 0 — Baseline and repository reconnaissance
- [x] Phase 1 — Calculation-core boundary and regression lock
- [x] Phase 2 — Platform services and data compatibility
- [x] Phase 3 — Mobile web and accessibility
- [ ] Phase 4 — Offline and lifecycle reliability
- [x] Phase 5 — Capacitor and Android project
- [x] Phase 6 — Native Android integration
- [ ] Phase 7 — Device verification
- [ ] Phase 8 — Release engineering

**Overall completion rule:** The programme is complete only when all phase acceptance criteria and CI gates pass, the Android release AAB is verified, web deployment remains healthy, and the owner approves release.


## Phase 1 completion evidence

- Added `tests/calculation-core-boundary.test.ts`, which launches a fresh Node/tsx process with `window`, `document`, `localStorage` and `navigator` unavailable and imports the astronomy, sight-calculation, compass, celestial-geometry and input-validation modules.
- The boundary test passed in CI. No calculation module required browser globals at import time.
- Existing known-answer coverage was retained: USNO/J2000 astronomy vectors; worked sight-reduction/intercept and reverse/round-trip examples; compass sign/wrap-around examples; and independent spherical geometry cross-checks.
- The `deviceTime.ts` re-export from `astronomy.ts` was retained: its implementation uses JavaScript `Date` and `Intl` only and has no browser-global dependency. Removing the compatibility export would add churn without improving the boundary.
- No calculation formulas, result contracts, or production calculation imports were changed.
- Exact-head CI: run #52062652703 passed 599 unit tests, TypeScript, production build/SEO, all 41 Playwright tests, Lighthouse configured assertions, and report upload.
- Vercel preview reported Ready; Cloudflare preview deployed exact commit `4d502e701bdcf595af024d11a90a067990f77be4` at `https://3efa636c-helm-almanac.alfredpanakkal.workers.dev`. Interactive manual preview was unavailable in this runtime; automated browser tests passed.
- Outcome: Phase 1 complete. Proceed to Phase 2.


## Phase 2 completion evidence

- Added typed platform contracts in `src/platform/types.ts` and a replaceable service registry in `src/platform/index.ts`.
- Added the default browser adapter in `src/platform/web.ts`: synchronous localStorage, existing device-time helper, Promise-based geolocation, backup File reading/download, Web Share API, and browser visibility lifecycle events.
- Routed `localStore.ts`, `storage.ts`, `backup.ts`, `HeaderControls.tsx` and `MyHelmTab.tsx` through the platform service boundary. Existing synchronous storage call signatures and the original My Helm file-input UI are preserved.
- Preserved backup v1/v2/v3 validation, restore key sets, rollback behaviour, legacy waypoint retention and the 5 MB import limit. Existing backup/storage tests passed; no backup schema or storage key changed.
- Added `tests/platform-services.test.ts` for synchronous storage, geolocation success/unavailable behaviour, backup read/size/export, Web Share delegation and app visibility events.
- No new dependencies were added. Native service registration is reserved for Android bootstrap in Phase 6; no Capacitor imports are present in the web runtime.
- Initial CI run #52064012726 exposed one existing Playwright selector regression caused by changing the import label to a button. The original label and hidden file input were restored; the test was not weakened.
- Exact-head CI #52064353258 passed: 606 unit tests (606 passed, 0 failed), TypeScript, SEO/production build, 41 Playwright tests, Lighthouse assertions and report upload.
- No calculations, service-worker code, Cloudflare configuration, backup formats or storage schemas were changed.
- Outcome: Phase 2 complete. Proceed to Phase 3.


## Phase 3 completion evidence

- Audited the existing responsive shell, observer editor, mobile navigation, My Helm actions, calculator controls, almanac table overflow, safe-area padding, keyboard focus behaviour, reduced-motion rules and light/dark themes.
- Existing Playwright coverage verifies 320, 390, 768, 1024 and 1440 px widths; no horizontal document overflow; visible mobile/desktop navigation; form and touch target heights of at least 44 px; table horizontal scrolling on narrow screens; light/dark rendering; and reduced-motion preferences.
- Additional E2E coverage verifies 44 px My Helm backup/section actions, navigation selectors, keyboard focus trapping, Escape handling and observer editor access.
- Exact-head CI #52064933380 passed 606 unit tests, TypeScript, SEO/production build, all 41 Playwright tests and Lighthouse configured assertions.
- Vercel preview reported Ready. Cloudflare preview deployed exact Phase 2 commit at `https://5ec8d2da-helm-almanac.alfredpanakkal.workers.dev`.
- No reproducible mobile/accessibility defect was found in the audited flows, so no UI/CSS changes were justified. This avoids unrelated redesign and preserves the existing design system.
- Manual interactive preview testing remains unavailable in this runtime; automated Playwright and Lighthouse verification passed.
- Outcome: Phase 3 complete. Proceed to Phase 4.


## Phase 5 completion evidence

- Capacitor core, CLI and Android platform are pinned to 9.2.1. Android uses Node 24, JDK 21, Gradle 9.8.2, AGP 9.4.1 and min SDK 26. Capacitor 9's Android template requires compile/target SDK 37; the Android 17 SDK is currently preview and is installed from SDK Manager channel 3 for CI. This is build compatibility evidence, not a claim that Android 17 is stable.
- AndroidX Core is aligned to 1.19.1, matching the Capacitor 9 Android template. The former 1.17.0/API 36 workaround did not resolve the full transitive graph: the Geolocation plugin's `iongeolocation-android:4.1.2` and Compose dependencies also require API 37.
- The native shell uses the local Vite dist bundle; no production website URL or remote server.url is configured.
- `bun.lock` was regenerated with Bun 1.4.4 to include all five Capacitor plugins (`app`, `filesystem`, `geolocation`, `share`, `splash-screen`) and committed. Clean-checkout CI and Cloudflare Workers Builds can continue using frozen-lockfile installs.
- Exact-head CI run #971 passed 609 unit tests, TypeScript, production build, 41 Playwright tests, Lighthouse assertions and Android debug APK compilation.
- The APK uses the repository-owned transparent Helm monogram PNG. No external icon/image licence dependency was introduced.
- Provisional application ID: com.helmology.almanac; owner confirmation is required before public release.
- Android OS backup is disabled; existing user-controlled backup/import remains unchanged.
- No signing key or release credential is committed. No production deploy or hosting configuration was changed.


## Phase 6 completion evidence

- Implemented the Capacitor-native adapter in `src/platform/capacitor.ts` and the native plugin binding in `src/platform/native.ts`. Native services are registered only when `Capacitor.isNativePlatform()` is true; browser services remain the default.
- Geolocation requests permission only when the user invokes Get GPS. Both precise and approximate grants are accepted; denial returns a clear manual-coordinate fallback and does not block other app features.
- Backup import continues to use the existing HTML file input and the shared backup validation/restore path. On Android, the native file chooser supplies the file; backup export writes the existing serialized backup to the app cache and opens the native share sheet. No backup format or storage key changed.
- Native sharing uses the official Share plugin. SystemBars maps the resolved app theme to the appropriate icon contrast, and the splash screen is hidden after React mounts.
- Android Back priority is: blur an active form control, close an open modal dialog, navigate WebView history, then minimize the app at the root. App foreground/background events are wired to the existing lifecycle port, with listener cleanup on unmount.
- Added `tests/capacitor-platform.test.ts` covering approximate/precise/denied location permissions, position options, backup cache write and share handoff, native sharing, SystemBars theme mapping, splash dismissal, back-button routing, app-state listener cleanup and back priority.
- Exact-head CI #983 on `c9be052adf60b6c01390b63a79486afdb45d91d7` passed: 622 unit tests, TypeScript, production/SEO build, all 41 Playwright offline/constrained-network tests, Lighthouse assertions and Android debug APK build. Cloudflare preview build also passed for the same head.
- Outcome: Phase 6 implementation and automated verification complete. Phase 7 must still verify these flows on an emulator and physical Android device; automated adapter tests are not a substitute for device testing.


## Phase 7 — emulator smoke-test preparation

- Replaced the generated placeholder Android instrumentation test, which asserted the unrelated package ID `com.getcapacitor.app`, with project-specific checks for `com.helmology.almanac` and successful mounting of the packaged React application inside the Capacitor WebView.
- Added an Android emulator CI step using an API 36 Google APIs x86_64 emulator to run `:app:connectedDebugAndroidTest` after the debug APK build. The Android compile SDK remains API 37; the runtime emulator uses API 36.
- This is automation preparation only. Phase 7 remains incomplete until the emulator instrumentation job passes and a physical Android device test report is recorded.

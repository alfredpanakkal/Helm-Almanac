# Helm Almanac — Build Progress

Last updated: 2026-12-30 (UTC)
Repository: https://github.com/alfredpanakkal/Helm-Almanac
Working branch: build/integration
Implementation PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/120 (open, draft)
Authoritative plan: docs/ANDROID-MIGRATION-PLAN.md

## Plan authority and scope

docs/ANDROID-MIGRATION-PLAN.md is the single source of truth for this Android migration. The separate plan.md in PR #121 is the sight-calculation plan and is outside this build. Older mobile-web phase tables from earlier versions of this progress log are historical; the current phase table below follows the Android plan's Phase 0–8 numbering.

Constraints preserved:
- Keep calculations and astronomy logic unchanged.
- Preserve local-first storage, existing keys, migration paths and backup v1/v2/v3 compatibility.
- No accounts, remote database, sync, analytics or app API.
- Keep Cloudflare hosting/deployment configuration independent; no hosting, domain or environment changes.
- Do not commit signing secrets or release credentials.
- Do not delete unmerged work or create duplicate phase branches/PRs.

## Step 0 — repository and build baseline

- Main baseline: 0f26e9d40f1eb3425fec20a2767f611c0641994a.
- Integration head at Phase 5 completion: b9b35a307b53620703b13ef4a60049ded9405f1d.
- PR #120 is the single Android implementation PR. Its existing head branch is build/android-capacitor-plan; it is kept mirrored to build/integration so the existing PR can be reused.
- PR #121 is a separate sight-calculation planning PR and remains untouched.
- Earlier mobile-web PRs #93–#97 are historical and already incorporated into main.
- AGENTS.md and README.md were read; CLAUDE.md is absent. Architecture, storage, deployment, testing, package scripts and CI workflows were inspected.
- Package manager: Bun 1.4.4. Web CI uses Node 22; the isolated Android job uses Node 24 and JDK 21.
- This runtime has no local repository checkout, adb or Android emulator; outbound GitHub DNS is unavailable from the shell. Local test/build commands are not claimed. GitHub Actions and hosted preview checks are the executable evidence.

### Baseline and Phase 4 browser verification

- Main CI baseline run #946 passed dependency installation, unit tests, type-check, production build, offline/constrained-network Playwright and Lighthouse.
- PR CI #959 initially exposed one offline E2E test setup issue: Compass Error had not been visited/cached before the offline assertion. The test precondition was corrected without weakening the offline persistence assertions.
- Phase 4 browser verification commit: fdd1c5bade54ff2ddc2e5d8c2adb2019dcd2a7ca.
- Exact-head CI #963 passed the unit suite, TypeScript, production build, Playwright 41/41 and Lighthouse assertions.
- Phase 4 remains Partial only for Android runtime offline relaunch/lifecycle checks; these require an emulator/device and will be completed with Phase 7 verification.

## Current phase status

| Phase | Status | Evidence / remaining work |
|---|---|---|
| 0 — Baseline and repository reconnaissance | Done | Main/integration refs, open PRs, guidance, plan, scripts and CI baseline recorded. |
| 1 — Calculation-core boundary and regression lock | Done | Boundary regression suite; no calculation formulas changed. |
| 2 — Platform services and data compatibility | Done | Typed platform ports, browser adapter and backup/storage compatibility tests. |
| 3 — Mobile web and accessibility | Done | Responsive, theme, accessibility and browser regression checks passed. |
| 4 — Offline and lifecycle reliability | Partial | Browser/offline CI passed 41/41; packaged local assets are verified. Runtime Android offline relaunch and lifecycle checks remain for emulator/device verification. |
| 5 — Capacitor and Android project | Done | Bun frozen-lock install and API 37 preview SDK debug build pass. Latest exact-head CI #983 and Cloudflare preview build pass. |
| 6 — Native Android integration | Done | Native geolocation, backup export/share, app lifecycle/back, splash and SystemBars adapters implemented; automated adapter tests pass. Emulator/physical-device verification remains in Phase 7. |
| 7 — Device verification | In progress | Replaced the incorrect placeholder instrumentation test with package-ID and packaged-WebView smoke tests; added an API 36 emulator CI step. Emulator result and physical-device evidence are still pending. |
| 8 — Release engineering | Not started | Signed release AAB, signing configuration and release verification remain; no signing credentials are available here. |

## Phase 5 — Capacitor and Android project (complete)

### Implementation

- Capacitor core, CLI and Android platform: 9.2.1.
- Android toolchain: Node 24, JDK 21, Gradle 9.8.2, Android Gradle Plugin 9.4.1, min SDK 26, compile/target SDK 37 (Android 17 preview SDK installed from SDK Manager channel 3, as required by Capacitor 9).
- AndroidX Core aligned to 1.19.1, matching the Capacitor 9 Android template. The earlier 1.17.0 pin was insufficient because the Geolocation plugin's `iongeolocation-android:4.1.2` and Compose transitive dependencies also require API 37.
- Provisional application ID: com.helmology.almanac. Owner confirmation is required before public release.
- The native shell loads the local Vite dist bundle; no remote server.url is configured.
- Android OS auto-backup is disabled. Existing user-controlled backup/import remains the backup path.
- Launcher and splash use the repository-owned public/branding/monogram-white.png. The oversized SVG VectorDrawable was removed after AAPT2 warned that its path string was too large; the final build has no such warning.
- `bun.lock` was regenerated with Bun 1.4.4 and now includes all five Capacitor plugins. Capacitor-generated Gradle integration files are committed.
- Android Bootstrap run #12 passed SDK setup, lockfile generation, Capacitor sync and `:app:assembleDebug`; artifact ID `18249446569` contains the 15.3 MB unsigned debug APK (1-day retention).
- Temporary Android bootstrap workflow was removed after lock generation and native sync files were committed.
- No signing key or release credential is committed. No production deploy or hosting setting was changed.

### Verification

- Historical exact-head PR CI run #971: 52743192306 passed 609 tests, TypeScript, production build, Playwright 41/41 and Lighthouse.
- Latest exact-head CI #983 on commit `c9be052adf60b6c01390b63a79486afdb45d91d7`: frozen-lock install, 622 unit tests, TypeScript, production build, Playwright 41/41 and Lighthouse all passed. Android debug build and Cloudflare preview checks also passed.
- Cloudflare preview build succeeded for lockfile-synced commit `2fface4` and follow-up commit `c8714d1`; production was not deployed.
- Android debug build job: frozen-lock dependency install, local Vite build, cap sync android, local-bundle verification and Gradle :app:assembleDebug all passed.
- Android artifact: helm-almanac-android-debug, artifact ID 18236679146, 4,725,478 bytes, 7-day retention. This is an unsigned debug APK, not a release build.
- Vercel preview was Ready. Mobile-mode page load succeeded; desktop interactive checks opened My Helm and Compass Error. Mobile interactive verification was not completed.
- Cloudflare production deployment was not triggered or changed. The web CI job passed the frozen-lock install and production build; Cloudflare deployment remains on its separate main-branch process.

### Bootstrap issues and resolutions

1. The first Android bootstrap attempt failed because android-actions/setup-android@v3 tried to install the retired SDK package tools. Replaced it with the runner's preinstalled sdkmanager.
2. The licence-acceptance pipeline failed under pipefail when yes received the expected SIGPIPE. Disabled pipefail only around that pipeline.
3. Capacitor 9's dependency graph requires Android API 37. Android 17 is currently preview, so CI installs its SDK from SDK Manager channel 3. This is not a stable public-release validation.
4. Aligned AndroidX Core to 1.19.1, matching the Capacitor 9 Android template; kept the full AndroidX and Geolocation dependency graph on API 37.
5. AAPT2 warned about the oversized SVG VectorDrawable path. Replaced it with the existing project-owned 512×512 transparent monogram PNG. Final CI build contains no string-too-large warning.

## Phase 6 — native integration (complete)

- Implemented the Capacitor adapter in `src/platform/capacitor.ts` and plugin bindings in `src/platform/native.ts`; native registration remains isolated behind the platform check in `src/main.tsx`.
- Foreground geolocation permission is requested just in time; approximate permission is accepted and denial falls back to manual coordinates.
- Backup import keeps the existing file input and shared validation/restore flow. Android export writes the unchanged serialized backup to cache and opens the native share sheet.
- Native share, SystemBars theme mapping, splash dismissal, app-state events and Android Back priority are wired to the shared platform ports.
- `tests/capacitor-platform.test.ts` covers permissions, backup export/share, lifecycle cleanup, SystemBars, splash and Back behaviour.
- Exact-head CI #983 passed 622 unit tests, TypeScript, production build, Playwright 41/41, Lighthouse and Android debug build; Cloudflare preview passed.

Phase 4's remaining Android offline relaunch check is deferred until the emulator/device verification phase. Do not claim it passed until tested.

## Release and user actions still required

- Physical Android device verification is not available in this runtime. Provide the debug APK for owner testing and use an emulator CI job if supported.
- Confirm the provisional application ID before public release.
- Release signing and Play Store publishing require owner-provided credentials/approval. No release signing or publishing will be attempted without them.


### Phase 6 completion
- Native implementation and adapter tests are now present on the PR head. The earlier test-first checkpoint is superseded.
- Phase 6 is complete at the code and automated-test level. Phase 7 device verification remains mandatory.


## Phase 7 — emulator smoke-test preparation

- Corrected the generated Android instrumentation test's placeholder package assertion to `com.helmology.almanac`.
- Added a launch smoke test that starts `MainActivity`, locates the Capacitor WebView and waits for the packaged React root to mount.
- Added an API 36 Google APIs x86_64 emulator job to run `connectedDebugAndroidTest` after the API 37 compile/debug build.
- The emulator job has not yet been verified. Physical-device checks remain required and must not be inferred from the APK build.

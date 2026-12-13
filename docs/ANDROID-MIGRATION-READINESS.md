# Android migration readiness — Phase 1 audit

Audit date: 2026-12-13  
Repository: `alfredpanakkal/Helm-Almanac`  
Baseline branch: `main`  
Baseline commit: `4cd92be0c4de45dea29917d300f4e0f1387be484`

## Scope and result

This phase is a read-only architecture and regression-risk audit. No application source, calculation, storage, service-worker, Vite, or Cloudflare configuration was changed.

The repository is a React 19 + TypeScript + Vite application. It builds static assets into `dist/`; Cloudflare Workers Static Assets serves that output. Astronomy and navigation calculations run in the client. No Capacitor configuration or Android project was found at the audited baseline.

## Baseline checks

- Open pull requests: none found.
- Latest commit on `main`: `4cd92be` — method-driven reverse sight calculation.
- CI for that commit (push run #587): completed successfully.
- Build command: SEO check, TypeScript check, then Vite production build.
- Unit tests: Node test runner through `tsx`.
- Browser verification: Playwright offline/constrained-network suite and mobile Lighthouse audit are part of CI.
- This audit did not run a local build, browser suite, physical-device test, or Cloudflare deployment.

## Current module map

| Concern | Current location | Migration observation |
| --- | --- | --- |
| App shell and navigation | `src/App.tsx` | React/browser UI; keep in the web presentation layer. |
| Astronomy calculations | `src/utils/astronomy.ts` | Primarily calculation logic using `astronomy-engine`; currently also re-exports device-time helpers. |
| Sight calculations | `src/utils/sightCalculations/` | Method-specific calculation modules; preserve formulas and public behaviour. |
| Compass calculations | `src/utils/compassError.ts` | Pure TypeScript calculation module. |
| Celestial navigation geometry | `src/utils/celestialNavigation.ts` | Pure TypeScript geometry helpers. |
| Input validation | `src/utils/inputValidation.ts` | Pure validation helpers. |
| Browser persistence | `src/utils/localStore.ts`, `src/utils/storage.ts` | Direct `localStorage` usage and compatibility/migration logic. |
| Backup validation/restore | `src/utils/backup.ts` | Browser storage coupled; version 1 restore replaces supported keys. |
| Device time | `src/utils/deviceTime.ts` | Uses JavaScript Date/Intl; suitable for a platform adapter boundary later. |
| Geolocation and online state | `src/components/HeaderControls.tsx` | Uses browser `navigator`, geolocation and online/offline events. |
| Offline cache | `public/sw.js`, `src/main.tsx` | Service-worker lifecycle and Cache API are browser-specific. |
| Build/deploy | `vite.config.ts`, `wrangler.jsonc` | Keep the existing static Cloudflare deployment working independently. |

## Storage baseline — do not change during preparation

The existing local-storage keys include:

- `helm_observer_cache`
- `helm_active_tab_cache`
- `helm_saved_waypoints_cache` (legacy source retained during migration)
- `helm_positions_cache`
- `helm_calculations_cache`
- `helm_history_cache`
- `helm_vessels_cache`
- `helm_preferences_cache`
- `helm_sight_calculation_defaults`
- `helm_deviation_cards`

The current backup format is version 1. Its supported key list includes observer, legacy waypoints, positions, calculations, history, vessels and preferences. It does not currently include active tab, sight-calculation defaults or deviation cards. Do not silently alter this existing format as part of Android preparation. Before changing backup coverage, design and test an explicit backward-compatible backup-version strategy.

Legacy waypoint migration copies validated legacy records to the current positions key and retains the legacy source key. Preserve this behaviour.

Storage writes are not uniformly surfaced to the UI: some helpers catch and log storage errors. Android storage work must not mask failed writes or claim data was saved when it was not.

## Offline baseline

The service worker:
- precaches the application shell and the core Almanac asset graph;
- defers other lazy feature assets until first visit or optional prefetch;
- caches same-origin static resources, not dynamic JSON/API responses;
- serves the cached root shell when offline;
- removes older `helm-almanac-*` caches on activation.

The Playwright suite checks first-visit caching, offline reload, lazy-feature first-download behaviour, Sight Calculation and reverse-sight use offline, and constrained-network startup. Preserve these behaviours and test update/recovery paths before changing service-worker lifecycle code.

## Risk register

| Risk | Level | Required control |
| --- | --- | --- |
| Changing storage keys or record shapes | Critical | No changes without explicit migration and legacy-data tests. |
| Changing backup version 1 semantics | Critical | Preserve v1 restore; introduce and test a versioned compatibility path if coverage changes. |
| Rewriting or relocating calculation functions | High | Avoid broad moves; add independent regression vectors first and compare exact outputs/tolerances. |
| Introducing async storage across current synchronous callers | High | Do not convert call sites wholesale. Keep current web adapter and migrate behind narrow interfaces only when necessary. |
| Service-worker/cache lifecycle changes | High | Preserve existing offline tests; add upgrade, failed-install and recovery coverage. |
| Browser API calls in shared modules | Medium | Keep browser APIs in platform adapters and UI; calculation core must not import them. |
| Responsive UI changes | Medium | Verify mobile and desktop, both themes, touch, keyboard and safe-area behaviour. |
| Capacitor/Vite configuration | Medium | Add Android configuration separately; keep the existing Vite output and Wrangler static deployment unchanged. |
| Package metadata still named `react-example` at version `0.0.0` | Low | Cosmetic metadata cleanup only if separately justified; not required for Android readiness. |

## Phase 1 decisions

1. Do not move or rewrite calculation files in this phase.
2. Treat the existing calculation modules as the initial shared calculation core; isolate browser-only exports/imports incrementally only when needed.
3. Keep web persistence synchronous and preserve every current storage key and record shape.
4. Keep backup version 1 readable and restorable.
5. Do not change the service worker or Cloudflare deployment as part of the initial Android setup.
6. Keep Capacitor and Android-specific code out of the web runtime.
7. Require CI and the existing offline/browser suite on every implementation PR.

## Next phases

- **Phase 2 — Calculation-core boundary:** map and test pure calculation entry points; remove only accidental platform coupling without changing formulas or result contracts. Prefer compatibility re-exports over bulk file moves.
- **Phase 3 — Platform services:** define a narrow adapter boundary around persistence, backup file I/O, device time, geolocation and sharing. Keep the current web implementation as the default.
- **Phase 4 — Mobile web:** make targeted responsive/accessibility improvements only where verified issues exist.
- **Phase 5 — Offline/lifecycle:** add upgrade and failure-recovery tests before any service-worker changes.
- **Phase 6 — Capacitor:** add isolated Capacitor configuration and Android project while preserving Vite/Cloudflare output.
- **Phase 7 — Native integration:** add Android-only file picker/export, share sheet, back handling and system-bar integration.
- **Phase 8 — Device/release verification:** test supported Android WebView/device versions, offline persistence, backup compatibility, calculations, app updates and signed AAB generation.

## Completion criteria

The web app remains independently deployable to Cloudflare, calculations remain browser-local and deterministic, all existing user data remains readable, backup v1 remains compatible, and offline behaviour remains covered by CI. Android is an additional target, not a replacement.

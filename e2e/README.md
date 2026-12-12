# Phase 5 browser verification

These checks exercise the production Vite build, not the development server.

## Install the verification tools

The browser and Lighthouse tools are installed ephemerally in CI so they do not enlarge the app dependency graph or require changes to the Bun lockfile:

```sh
npm install --no-save --package-lock=false @playwright/test@1.66.0 @lhci/cli@0.16.1
npx playwright install --with-deps chromium
```

## Run

```sh
bun run build
bun run test:e2e
bun run perf:lighthouse
```

The Chromium suite checks:

- First-install shell and core Almanac precaching without downloading untouched lazy features.
- Reloading the app offline after its first successful visit.
- The first-use offline error for an uncached feature.
- Lazy-feature caching after an online visit and subsequent offline use.
- First-visit rendering with a repeatable 2G-like Chromium CDP profile (256 Kbit/s down, 64 Kbit/s up, 800 ms latency).

The 2G-like test writes measured time-to-Almanac, first contentful paint, transferred bytes and resource count to `test-results/` and attaches the same JSON to the Playwright report. It is a controlled lab profile, not a claim that all real 2G networks behave identically.

Lighthouse CI writes its report to `lighthouse-report/`; CI uploads both browser and Lighthouse reports as an artifact. Lighthouse is diagnostic in this phase: no score threshold is imposed until a trustworthy baseline has been collected.

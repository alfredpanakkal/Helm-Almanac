# Performance Baseline — Helm Almanac

Measured from `bun run build` with Vite 6 / Bun 1.4 on the current main branch.

## 1. Bundle & Asset Performance

| Asset | Raw | Gzipped |
| --- | --- | --- |
| `index-*.js` (main chunk: React, astronomy-engine, header + almanac) | 318.2 kB | 104.0 kB |
| `MyHelmTab-*.js` (lazy) | 34.9 kB | 7.5 kB |
| `CompassTab-*.js` (lazy) | 32.8 kB | 5.5 kB |
| `AccuracyTab-*.js` (lazy) | 20.2 kB | 5.8 kB |
| `StarChartTab-*.js` (lazy) | 9.9 kB | 3.1 kB |
| `AboutTab-*.js` (lazy) | 8.7 kB | 2.5 kB |
| `index-*.css` | 34.3 kB | 7.5 kB |
| **Total JavaScript** | ~425 kB | **~129 kB** |

- All five feature tabs are code-split and lazy-loaded.
- Ephemeris computation overhead: < 15 ms per almanac calculation cycle via `astronomy-engine`.

## 2. Fonts

- The app uses Geist (400/500/600/700) and Geist Mono (400/500/600/700), loaded from Google Fonts with `display=swap` and preconnects.
- An unused Cinzel 600 request was removed; the Geist 800/900 weights were dropped as unused.
- The font stylesheet is referenced from `index.html` instead of a CSS `@import`, removing one sequential render-blocking round trip.

## 3. Network & Caching

- No API calls: all calculations are local. `localStorage` persistence gives instant startup and zero network latency for calculations.
- The service worker precaches the app shell and hashed build assets (`docs/STORAGE-MAP.md`, `public/sw.js`).
- Static assets are content-hashed by Vite, so they can be cached aggressively; Cloudflare Workers assets serve them with default caching headers (deployment configuration intentionally unchanged).

## 4. Mobile Core Web Vitals

Measured value: pending a field run (PageSpeed Insights on `https://almanac.helmology.com/` after deployment). Lab expectations from the measured budgets above: main-chunk gzip ~104 kB keeps LCP well inside budget on mid-range mobile; no layout-shifting webfont behaviour (`display=swap`, two families only).

## 5. Regression Guards

- `bun run build` must stay green in CI.
- Bundle sizes above are the reference point; large deviations should be investigated before merging dependency changes.

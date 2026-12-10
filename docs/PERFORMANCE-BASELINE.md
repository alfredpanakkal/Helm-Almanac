# Performance Baseline — Helm Almanac

Measured on the SEO optimisation branch (production build, Bun 1.4.4, Vite 6).

## 1. Bundle & Asset Performance
- **Main JS chunk**: 318.09 kB (103.98 kB gzip) — `dist/assets/index-*.js`
- **Lazy chunks** (code splitting preserved): MyHelmTab 34.87 kB, CompassTab 32.80 kB, AccuracyTab 20.24 kB, StarChartTab 9.90 kB, AboutTab 8.65 kB, shield-alert 0.53 kB
- **CSS bundle**: 34.41 kB (7.54 kB gzip)
- **Static SEO pages**: single HTML file each (≈10–16 kB uncompressed, self-contained inline CSS; only external request is the Inter font stylesheet with `preconnect` + `display=swap`)
- **Ephemeris computation overhead**: < 15 ms per almanac calculation cycle via `astronomy-engine`

## 2. Font loading
- **Removed**: the Cinzel Google Fonts request in `index.html` (two `preconnect` links + one render-blocking stylesheet). Cinzel was not used by any application CSS — the request was dead weight on every app-shell load.
- **App fonts**: Geist / Geist Mono load via `src/index.css` (unchanged); system-ui fallbacks render immediately.
- **Static pages**: Inter via Google Fonts with `preconnect` and `font-display: swap`; headings fall back to Georgia serif, so text renders immediately with no invisible-text period and no font-induced layout shift.

## 3. Core Web Vitals (static SEO pages)
- **LCP**: the `<h1>` renders from inline CSS with no image or web-font dependency → expected well under 1.8 s on 4G.
- **CLS**: ≈ 0 — no images in the content flow, no dynamic layout, `font-display: swap` with metric-compatible fallbacks.
- **INP**: static pages ship no JavaScript; the app shell is code-split as above.
- **Account-side**: record field LCP/INP/CLS from PageSpeed Insights / Search Console Core Web Vitals after deployment; lab values from this sandbox are not representative.

## 4. Network & Caching
- **API calls**: none required at runtime — the app is local-first.
- **Offline storage**: local-first `localStorage` caching; the service worker caches the app shell and build-manifest assets (`helm-almanac-shell-v3`).
- **Hosting**: static assets on Cloudflare Workers with default asset caching (ETag revalidation); no caching configuration was changed.

## 5. Accessibility & crawler visibility
- Static pages: single `<h1>`, ordered `<h2>/<h3>` hierarchy, `lang="en"`, descriptive nav landmarks, semantic tables with headers.
- App shell: server-rendered `<h1>`, description and link list inside `<div id="root">` remain visible to crawlers and no-JS visitors.

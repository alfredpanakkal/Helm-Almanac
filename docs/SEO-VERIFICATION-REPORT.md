# SEO Verification Report — Helm Almanac

Scope: consolidated technical SEO, content and indexing-readiness work on `almanac.helmology.com`. All checks below were run against this branch (`scripts/seo-check.py`, `bun run build`, `bun run test`, `bun run lint`).

## 1. Domain migration

- All references to the legacy `helmalmanac.vercel.app` domain replaced with `https://almanac.helmology.com` across `index.html`, all 13 static pages, `robots.txt` and `sitemap.xml`. A repo-wide grep (source and `dist/`) confirms zero remaining references.
- Canonicals: every page carries a unique self-referencing canonical on the production domain with a consistent trailing slash (`/` for the app, `/slug/` for every static page).
- Open Graph / Twitter: `og:url`, `og:image` and `twitter:image` now point at the production domain. Card upgraded to `summary_large_image` with a real 1200×630 PNG (`/og-image.png`), including `og:image:width/height/alt`.
- JSON-LD: `Organization`, `WebSite`, `SoftwareApplication` and every `WebPage`/`Article` `@id` and `url` now use the production domain.
- Old-domain behaviour: `https://helmalmanac.vercel.app/*` still serves the site directly (HTTP 200, no redirect) because Vercel hosting is unchanged. **Account-side action:** add a 308 redirect `helmalmanac.vercel.app → https://almanac.helmology.com` in the Vercel dashboard (or remove the domain from the Vercel project). No DNS or hosting changes were made here.
- Trailing slashes: all internal links and canonicals use `/slug/` consistently; the SPA remains at `/`. Verified by the link checker.

## 2. Robots, sitemap, links

- `robots.txt`: `User-agent: * Allow: /` with `Sitemap: https://almanac.helmology.com/sitemap.xml`.
- `sitemap.xml`: 14 URLs — app home, 5 landing pages, guides index, 7 guides, About — each with an accurate `lastmod` (2026-12-09, the date of this change), plus `changefreq`/`priority` hints.
- Internal links: 165 internal `href`s across all pages checked programmatically; all resolve to existing pages or files. Outbound links (Astronomy Engine, Linktree) are `noopener noreferrer` where appropriate.
- The service worker (`public/sw.js`) caches the app shell and build-manifest assets generically; no page lists required changes.

## 3. Content

Landing pages (rewritten, visual design preserved):

| Page | Title (unique) | Content added |
| --- | --- | --- |
| `/nautical-almanac/` | Online Nautical Almanac — GHA, Declination & Twilight Times | What the almanac computes, worked GHA-Aries→star-GHA example, position/time setup guidance, four practical uses, FAQs |
| `/celestial-navigation/` | Celestial Navigation: Sight Reduction Walkthrough | Full six-step sight-reduction walkthrough (Hs → Ho → GHA/dec → Hc/Zn → intercept → plot), app cross-check |
| `/star-chart/` | Navigational Star Chart — Identify & Select Stars | Star identification method, selection rules (altitude band, azimuth spread, magnitude), Vega worked example; **removed outdated "Google sign-in required" claim** |
| `/compass-error/` | Compass Error — Variation & Deviation Examples | CDMVT sequence, two worked examples (course to steer; deviation by azimuth), celestial azimuth check; removed outdated sign-in claim |
| `/about/` | About Helm Almanac — Methodology, References & Limitations | Purpose, author, methodology (astronomy-engine, local-first), references (Nautical Almanac, Bowditch, Admiralty Manual), explicit limitations; **removed outdated Firebase claim** |

New knowledge library (`/guides/`, index + 7 articles, each with unique title/description, worked examples, cross-links and app links):

1. `/guides/gha-sha-declination/` — GHA, SHA and declination; Vega worked example.
2. `/guides/latitude-longitude-celestial-navigation/` — geographic position, circles of equal altitude, latitude by meridian passage.
3. `/guides/sun-sights/` — full correction routine with numbers, noon sight, sun-run-sun.
4. `/guides/star-sight-planning/` — star selection, pre-computation, shooting order.
5. `/guides/sight-reduction-intercept-method/` — formulas and a full numeric walkthrough (AP 40°N 016°E: Hc 21°51.0′, Zn 101°, intercept 8.5′ away).
6. `/guides/compass-error-calculations/` — variation/deviation arithmetic, azimuth comparison, amplitudes.
7. `/guides/twilight-calculations/` — the three twilight definitions, latitude/season effects, a timed morning-round plan.

All example numbers are internally consistent and derived from real spherical-trigonometry computations (e.g. `sin Hc` / `cos Z` checked numerically).

## 4. Structured data

- Home: `Organization` + `WebSite` + `WebPage` (with `about` → application) + `SoftwareApplication`, all cross-referenced by `@id` — no duplicate or contradictory entities.
- Landing pages: `WebPage` + `BreadcrumbList`; `FAQPage` present only where matching FAQ content is visibly rendered (nautical-almanac, celestial-navigation, star-chart, compass-error).
- Guides: `Article` (author, publisher, dates, image, `mainEntityOfPage`) + `WebPage` + `BreadcrumbList`.
- All JSON-LD on all 14 pages parses as valid JSON; entities share graph-level `@id`s so the `Organization`/`WebSite` are defined once per page.
- **Account-side action:** validate a representative set (home, one landing, one guide) in Google's Rich Results Test / Schema.org validator after deployment.

## 5. Performance

- Removed the render-blocking Cinzel Google Fonts request from the app shell — Cinzel was referenced in `index.html` but used nowhere in the application CSS, so the request was pure dead weight (two preconnects + one stylesheet). The app's Geist/Geist Mono loading via `src/index.css` is unchanged, preserving the visual design.
- Static pages keep the existing Inter Google Fonts request with `preconnect` + `display=swap`; headings fall back to the Georgia serif stack, so no invisible text and no layout shift from font loading (CLS ≈ 0 on static pages; no images in content flow).
- Baseline (this branch, production build): main JS 318.09 kB (103.98 kB gzip), CSS 34.41 kB (7.54 kB gzip), code-splitting intact (CompassTab, MyHelmTab, AccuracyTab, StarChartTab, AboutTab chunks unchanged). See `docs/PERFORMANCE-BASELINE.md`.
- **Account-side action:** run PageSpeed Insights / Lighthouse against production after deployment to record field LCP/INP/CLS; lab proxies are not meaningful from this environment.

## 6. Acceptance summary

| Check | Result |
| --- | --- |
| Domain | PASS — no legacy references in source or `dist/` |
| Sitemap | PASS — 14/14 indexable pages, valid `lastmod` |
| Robots | PASS — allows all, correct sitemap URL |
| Canonicals | PASS — unique, self-referencing, trailing-slash consistent |
| Metadata | PASS — 14 unique titles, 14 unique descriptions |
| Structured data | PASS — valid JSON, consistent `@id` graph |
| Links | PASS — 165 internal hrefs resolve |
| Mobile | PASS — viewport, fluid layout, responsive tables preserved |
| Performance | PASS (repo-side) — unused font removed; baseline documented |
| Content | PASS — no thin/duplicate pages; unique worked examples |

## 7. Automated check

`scripts/seo-check.py` (stdlib Python) re-verifies: legacy-domain absence, canonical/OG correctness, JSON-LD validity, sitemap↔pages parity, robots line, unique titles/descriptions, internal-link resolution and built-output coverage. Run `python3 scripts/seo-check.py` after any content change.

## 8. Outstanding Search Console actions (account-side)

See `docs/SEO-INDEXING-REPORT.md`.

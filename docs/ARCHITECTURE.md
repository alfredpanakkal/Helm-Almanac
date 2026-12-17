# Architecture

Helm Almanac is a React single-page application. Vite builds the browser assets; Cloudflare Workers serves the files from `dist/`. There is no application server or remote data store.

## Runtime flow

`src/main.tsx` mounts `App` inside React Strict Mode and loads the global stylesheet. Outside localhost, it registers `public/sw.js` after the page loads. The worker precaches the app shell and Almanac during installation, then downloads lazy workspace assets in the background when the browser is online and does not explicitly request data saving. My Helm → Preferences shows per-file progress and supports pause, resume and retry. Browsers reporting 2G or data-saving mode can start the download manually.

`src/App.tsx` owns the active tab, selected star and observer position. It reads the initial tab and observer from browser storage, then saves changes. It also applies the saved theme preference and updates the UTC clock.

The header controls edit the observer's coordinates, date, time and UTC offset. The active view receives the observer object as a prop, so the almanac, star chart and compass tools use the same observation context.

## Main components

| File | Responsibility |
| --- | --- |
| `src/App.tsx` | Application shell, shared state, tab navigation and theme |
| `src/components/HeaderControls.tsx` | Observer inputs, browser geolocation and saved waypoints |
| `src/components/AlmanacTab.tsx` | Daily ephemeris and event times |
| `src/components/StarChartTab.tsx` | Polar sky chart and star list |
| `src/components/CompassTab.tsx` | Amplitude, azimuth and intercept calculations |
| `src/components/MyHelmTab.tsx` | Local records, vessel profiles, preferences and backups |
| `src/components/AccuracyTab.tsx` | Reference cases and live comparison |
| `src/components/AboutTab.tsx` | Project information, disclaimer and feedback link |

The almanac tab is imported directly. The star chart, compass, About, Accuracy and My Helm tabs are lazy-loaded and share a loading fallback.

## Calculation and data modules

- `src/utils/astronomy.ts` contains date conversion, ephemeris access, GHA/declination conversion, altitude/azimuth and rise/set calculations.
- `src/types.ts` defines observer, celestial body, saved record and preference types. It also contains the bundled navigational-star catalogue.
- `src/utils/inputValidation.ts` checks coordinates, UTC offsets, date/time strings and bounded numeric input.
- `src/utils/storage.ts` stores the observer, active tab and compatibility waypoint access.
- `src/utils/localStore.ts` stores positions, calculations, history, vessels and preferences, and notifies subscribed components after changes.
- `src/utils/backup.ts` validates, exports and restores versioned local JSON backups.

See [Calculations](CALCULATIONS.md) and [Data and storage](DATA-AND-STORAGE.md) for details.

## Styling

Tailwind CSS v4 is compiled through the Vite plugin. Shared theme tokens and utility classes live in `src/index.css`; the visual rules and current token values are documented in [design.md](../design.md). The sans font stack prefers locally available Inter or Roboto and falls back to system sans-serif fonts. Numeric output uses a platform monospace stack. No remote web-font import is configured.

## Browser and network boundaries

The browser provides geolocation, local storage, the system colour preference and service-worker support. Geolocation uses the browser API and requires permission. The application does not call an IP location service.

The application makes no calculation API requests. Its configured font stacks use locally available/system fonts and do not require a font service. The service worker caches only same-origin static application resources; it does not cache API responses, JSON data or guide pages. Offline download progress counts cached files rather than bytes because reliable byte totals are not guaranteed by the Cache API. The About and feedback views link to GitHub, but do not send local observer or saved-record data.

## Build and hosting

Vite emits a static build to `dist/`. `wrangler.jsonc` points the Worker asset binding at that directory and configures the single-page application fallback. The CI workflow checks tests, TypeScript and the production build on pull requests and pushes to `main`.

See [Deployment](DEPLOYMENT.md) for the hosting steps.

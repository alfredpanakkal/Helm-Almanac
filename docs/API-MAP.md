# Browser API and network map

Helm Almanac has no application API or backend service.

## Browser capabilities

- **Geolocation:** `HeaderControls.tsx` requests coordinates through the browser Geolocation API. The browser controls permission. If location access is unavailable or denied, the user can enter coordinates manually.
- **Local storage:** Observer state, active tab, positions, calculations, history, vessel profiles and preferences are stored in the current browser profile.
- **System appearance:** The app reads `prefers-color-scheme` when the saved theme preference is `system`.
- **Service worker:** `public/sw.js` caches the app shell and same-origin build assets for return visits. It does not provide server-side calculations or remote data sync.
- **Feedback:** The About view links to the public GitHub issue tracker. The app does not submit a form or attach observer data.

## External requests

- Google Fonts may serve Geist and Geist Mono.
- GitHub opens when a visitor follows the issue-tracker link.

The application does not use Firebase, Firestore, analytics, telemetry, IP geolocation, account services or an app-owned API endpoint. Astronomical calculations run in the browser.

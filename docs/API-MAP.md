# Application API Map — Helm Almanac

Helm Almanac has no application API or backend.

## Browser capabilities

- **Geolocation:** The user can request their device's location through the browser Geolocation API. Permission is handled by the browser. If unavailable or denied, coordinates can be entered manually.
- **Local storage:** Observer settings, waypoints, saved calculations, history, vessels and preferences stay in the current browser profile.
- **Service worker:** After the first successful load, same-origin application assets are cached for subsequent offline visits.
- **Feedback:** The About tab links to the public GitHub issue tracker. The app does not submit feedback or attach observer data.

## External requests

- Google Fonts may be requested for typography; system font fallbacks are used if unavailable.
- No Firebase, Firestore, analytics, telemetry, IP geolocation service, account service or app-owned API endpoint is used.

# Feature Inventory — Helm Almanac

All application features are public. No login, account, server API or cloud database is required.

## 1. Observer Controls
- **Component:** `src/components/HeaderControls.tsx`
- **Features:** Latitude/longitude entry, date/time and UTC offset, device-clock reset, browser GPS permission, saved waypoints and nautical presets.
- **Data:** Local browser storage.
- **Network:** GPS uses the browser Geolocation API only. No IP-based location fallback.

## 2. Celestial Almanac
- **Component:** `src/components/AlmanacTab.tsx`
- **Features:** Daily celestial coordinates and rise/set/twilight calculations.
- **Data source:** Local astronomy calculations.

## 3. Interactive Star Chart
- **Component:** `src/components/StarChartTab.tsx`
- **Features:** Search and inspect navigational stars and their positions.
- **Data source:** Local astronomy calculations and bundled star data.

## 4. Compass Calculations
- **Component:** `src/components/CompassTab.tsx`
- **Features:** Amplitude, azimuth and intercept methods.
- **Safety:** Input ranges and singular calculation geometry are checked before results are displayed.

## 5. My Helm
- **Component:** `src/components/MyHelmTab.tsx`
- **Features:** Saved positions, calculation snapshots, recent history, vessel profiles and preferences.
- **Storage:** Browser local storage.
- **Backup:** Versioned JSON export and validated import.

## 6. Accuracy
- **Component:** `src/components/AccuracyTab.tsx`
- **Features:** Public calculation benchmark cases and comparison against reference values.
- **Access:** Available to every visitor.

## 7. About and Feedback
- **Component:** `src/components/AboutTab.tsx`
- **Features:** Project information, navigational disclaimer and public GitHub issue tracker link.
- **Data:** Static content; no remote visitor counter or feedback submission.

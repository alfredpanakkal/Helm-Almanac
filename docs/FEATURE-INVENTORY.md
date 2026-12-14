# Feature inventory

All six application views are available without login. Calculations and saved records run in the browser.

## Observer controls

**File:** `src/components/HeaderControls.tsx`

The shared observer controls accept latitude, longitude, date, clock time and UTC offset. Users can request browser geolocation, restore the device clock, choose a preset location and save named positions. If geolocation is unavailable or denied, coordinates can be entered manually.

The device timezone is not a reliable substitute for the timezone at every coordinate. The current helper estimates an offset from longitude, with a few regional half-hour cases; users can edit the offset.

## Celestial Almanac

**File:** `src/components/AlmanacTab.tsx`

Shows GHA and declination for the Sun, Moon, planets and selected navigational stars, along with sunrise, sunset, civil and nautical twilight, moonrise, moonset, meridian passage and moon phase. A snapshot can be saved to My Helm.

## Interactive Star Chart

**File:** `src/components/StarChartTab.tsx`

Plots the bundled navigational-star list and selected solar-system bodies on a polar sky view. The list can be searched and filtered to bodies above the horizon. Selecting a star shares the selection with the almanac and compass views.

## Compass Error Calc

**File:** `src/components/CompassTab.tsx`

Provides Quick Compass Error, Amplitude and Azimuth methods. Each method has an optional chart-based magnetic variation helper below its existing variation input; manual entry remains available and calculated values are transferred only when requested. It uses the shared observer position and current ephemeris values to prefill selected body data. Users can save calculation results to My Helm.

## My Helm

**File:** `src/components/MyHelmTab.tsx`

Stores named positions, calculation snapshots, recent history, vessel profiles and preferences in browser storage. It includes versioned JSON backup export and restore.

Saved calculations are capped at 50 records; recent history is capped at 15.

## Accuracy

**File:** `src/components/AccuracyTab.tsx`

Provides a fixed set of reference cases and a form for comparing selected values. The automated astronomy tests provide additional reference and geometry checks. The page does not certify all possible inputs or guarantee a universal accuracy limit.

## About and feedback

**Files:** `src/components/AboutTab.tsx`, `src/components/FeedbackSection.tsx`

Shows project information and the navigational disclaimer. The issue-tracker link opens GitHub; no feedback data is posted by the app.

## Offline use

The service worker caches the app shell and same-origin assets after a successful online load. Calculations and saved data remain local. First-time loading, Google Fonts and external links still need a network connection.

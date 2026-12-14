# Regression checklist

Use this checklist when changing observer controls, calculations, storage or the main interface. Mark only checks that were actually run.

## Observer controls

- [ ] Enter latitude and longitude in degrees and minutes for both hemispheres.
- [ ] Reject latitude outside -90° to +90° and longitude outside -180° to +180°.
- [ ] Enter a valid date, time and UTC offset, including half-hour offsets.
- [ ] Restore the device clock and check the displayed offset.
- [ ] Allow browser geolocation when permission is granted.
- [ ] Check the manual-entry path when geolocation is denied or unavailable.
- [ ] Save, select and delete a named position.
- [ ] Reload and confirm observer state persists.

## Almanac and astronomy

- [ ] Check Julian Date at J2000.0 and at a leap-day boundary.
- [ ] Check GHA Aries, Sun coordinates and selected Moon/planet values against reference cases.
- [ ] Check LHA wrap-around around 0° and 360°.
- [ ] Check altitude and azimuth in northern and southern latitudes.
- [ ] Check azimuth handling at the geographic poles and zenith.
- [ ] Check sunrise, sunset, twilight and meridian passage at a mid-latitude site.
- [ ] Check a polar-day or polar-night case where an event may not occur.
- [ ] Check Moon rise/set and the no-event display.

## Compass calculations

- [ ] Check amplitude for rising and setting bodies, in both hemispheres.
- [ ] Reject circumpolar or invalid amplitude geometry.
- [ ] Check azimuth quadrant selection and invalid geometry.
- [ ] Check intercept Toward/Away sign using Ho minus Hc.
- [ ] Check east/west variation and deviation sign handling.
- [ ] Confirm the optional chart-based variation helper is collapsed by default in Quick, Amplitude and Azimuth.
- [ ] Check a 2°30′ E chart variation with 5′ E/year over 18 months gives 2°37.5′ E.
- [ ] Change angular display format between DMS, DDM and decimal degrees; confirm coordinates, almanac values, compass results and sight results update without changing stored values.
- [ ] Import a backup with the legacy `coordinateFormat: "dms"` preference and confirm it retains its previous DDM display.
- [ ] Check initial variation and annual-change directions are independent, including E-to-W and W-to-E zero crossings.
- [ ] Confirm the result does not replace manual variation until **Use value** is selected.
- [ ] Confirm the transferred value is used by the existing method without changing its formula.
- [ ] Save a result and confirm the record appears in My Helm.

## Star chart and shared state

- [ ] Search the star list and toggle the above-horizon filter.
- [ ] Select a star from the chart and check the shared selection.
- [ ] Check chart labels and point focus with keyboard input.
- [ ] Check the chart at narrow and wide viewport sizes.

## Local data and backup

- [ ] Save, edit and delete positions, calculations and vessel profiles.
- [ ] Confirm recent history is limited to 15 records.
- [ ] Confirm saved calculations are limited to 50 records.
- [ ] Export a backup and inspect its version and data keys.
- [ ] Reject malformed JSON, unsupported versions and invalid records.
- [ ] Restore a valid backup and confirm it replaces supported local records.
- [ ] Simulate a failed storage write and check rollback behaviour.
- [ ] Confirm legacy waypoints migrate without deleting the old key.

## Theme, accessibility and offline

- [ ] Check system, light and dark theme preferences.
- [ ] Check visible keyboard focus and accessible control names.
- [ ] Check reduced-motion preferences.
- [ ] Check horizontal tab navigation on a 320px-wide viewport.
- [ ] After a successful online visit, reload offline and check the app shell and local calculations.
- [ ] Confirm a first visit without a network connection is not treated as supported offline setup.

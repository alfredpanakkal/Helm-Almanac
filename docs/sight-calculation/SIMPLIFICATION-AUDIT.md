# Simplified sight calculation — Phase 1 audit

**Status:** Phases 1–4 implemented. Phase 4 adds a separate UK body-specific formula workflow; independent validation and US regression protection remain in the later phases.
**Base:** `main` at `407aa1bb0181ec03525e9d0b3b5fa4448adef45e`.

## Objective

Reduce manual entry in Sight Calculation while preserving the existing US correction workflow and adding a separately validated UK Total Correction workflow in later phases.

## Existing implementation

### Astronomical data

- `src/utils/astronomy.ts` uses Astronomy Engine for geocentric GHA and declination of the Sun, Moon and planets.
- `getGeoCoords()` obtains a geocentric vector internally. Phase 2 now exposes its vector magnitude as `distanceAu` from Sun, Moon and planet coordinate functions.
- Astronomy Engine documents geocentric vector components in astronomical units (AU). The vector is generated with light-time correction and aberration enabled (`GeoVector(..., true)`); rotation from J2000 to equator-of-date preserves its magnitude. This is geocentric centre-to-centre distance, not a topocentric observer-to-body range.
- Distance is carried as an optional `BodyData.distanceAu` field for solar-system bodies; stars have no distance value. The sight UI displays it and Phase 3 uses it for geocentric SD/HP.
- Star SHA/declination are selected from a rounded static catalogue unless both date-specific Nautical Almanac values are entered.
- `SightCalculationTab.tsx` derives corrected UTC and uses it to populate GHA and declination.

### Altitude corrections

- `src/utils/sightCalculations/altitudeCorrections.ts` already centralizes signed index correction, dip, refraction, parallax, semidiameter, lunar semidiameter augmentation and additional corrections.
- Each correction carries a source/provenance label and explanatory note.
- Dip is calculated from height of eye using the current marine approximation.
- Refraction uses Bennett's approximation when no tabular correction is supplied; the engine emits approximation and low-altitude warnings.
- Parallax in altitude can be calculated from horizontal parallax and apparent altitude.
- Sun and Moon limb sights calculate geocentric semidiameter automatically; manual and Nautical Almanac overrides remain available.
- Horizontal parallax is calculated automatically for the Sun, Moon and supported planets. Moon limb sights use this HP in the existing geometric augmentation path.
- Phase 4 adds an explicit US/UK convention selector. The UK profile calculates the main Ha-to-Ho correction from the visible signed components; it does not reproduce printed correction-table lookups or embed table data.

### User interface

- `src/components/SightCalculationTab.tsx` asks for index correction, height of eye, limb and optional SD/HP overrides. Geocentric distance and computed SD/HP are displayed when ephemeris data is available.
- Pressure and temperature are populated with standard defaults; the advanced panel can expose manual/tabular refraction.
- Height of eye and index correction load from device-local saved defaults; first-use fallbacks remain 15 m and 0′. The user can save updated values on the device.
- The correction worksheet already displays signed components, sources and the total.
- SD/HP fields are optional overrides; blank fields use computed values. When an override is entered, its source selector defaults to Manual and can be changed to Nautical Almanac.
- Refraction source also defaults to Manual, avoiding an unsupported Nautical Almanac provenance claim. Blank refraction still uses the explicitly labelled Bennett approximation.

### Existing manual-input inventory

| Observation input | UI state / engine field | Current requirement and fallback |
|---|---|---|
| UTC date and time | `utcDate`, `utcTime` → ephemeris Julian date | Required for normal sight reduction; chronometer error is subtracted from the reading. |
| Celestial body | `body` → body-specific ephemeris | Required. Stars use the built-in rounded catalogue unless both SHA and Dec overrides are entered. |
| DR latitude/longitude | `observer.lat`, `observer.lon` | Required by the sight-reduction calculation; supplied by the shared observer controls, not this tab. |
| Sextant altitude | `hsDegrees` → `hsDegrees` | Required for forward correction; current UI default is 30°. |
| Index correction | `indexCorrectionMinutes` → `indexCorrectionMinutes` | Required; loaded from the saved local default, falling back to 0′. Signed correction is applied as entered. |
| Height of eye | `heightOfEyeMeters` → `heightOfEyeMeters` | Required; loaded from the saved local default, falling back to 15 m. Dip is calculated by the correction engine. |
| Limb | `limb` → `limb` | Required for Sun/Moon; lower limb is the initial default. Planets use centre; stars use not-applicable. |
| Semidiameter | `semidiameterMinutes` → `semidiameter.magnitudeMinutes` | Automatically calculated for Sun/Moon limb sights from geocentric distance and adopted spherical radius. Optional manual or Nautical Almanac override. |
| Horizontal parallax | `horizontalParallaxMinutes` → `horizontalParallaxMinutes` | Automatically calculated for Sun, Moon and supported planets. Optional manual or Nautical Almanac override; Moon limb sights use it for augmentation. |
| Pressure / temperature | `pressureHpa`, `temperatureCelsius` | Passed with defaults of 1010 hPa and 10°C. Used by the Bennett refraction approximation unless a supplied correction is entered. |
| Tabular/manual refraction | `refractionMinutes` → `refractionCorrection.valueMinutes` | Optional; blank selects Bennett approximation. An entered value defaults to Manual provenance; user may select Nautical Almanac. |

The correction engine's input contract is defined in `src/utils/sightCalculations/types.ts`; validation and correction ordering are in `src/utils/sightCalculations/altitudeCorrections.ts`. The current test/build commands are `bun test`, `bun run lint` and `bun run build` (the latter includes the SEO check, TypeScript check and Vite build).

### Tests and reference material

- `tests/sight-altitude-corrections.test.ts` covers correction signs, dip, Bennett refraction, parallax, limb rules, source provenance, lunar augmentation and input validation.
- `tests/astronomy.test.ts` and the recent USNO reference tests validate selected coordinate and sight-reduction cases.
- `docs/sight-calculation/REFERENCE-CASES.md` records USNO fixtures and a Bowditch ex-meridian case.
- The reference document explicitly identifies a complete date-specific Moon SD/HP worked-example comparison as outstanding.
- Existing reference cases do not yet validate a complete UKHO Total Correction workflow.

## Phase 2 implementation record

- Added `distanceAu` to the return values of `getSunCoordinates`, `getMoonCoordinates` and `getPlanetCoordinates`.
- The value is the magnitude of the existing `GeoVector` after rotation to equator-of-date coordinates. The magnitude is unchanged by that rotation.
- Added a finite/positive guard before returning the distance.
- Added tests comparing the returned value with the Astronomy Engine `GeoVector` magnitude, checking plausible Sun/Moon ranges, and checking a published Sun-distance sanity reference.
- Existing GHA/declination calculations and correction ordering/sign conventions are unchanged. Phase 3 now uses the exposed distance for geocentric SD/HP.

## Phase 4 implementation record

- Added an explicit US/UK correction-convention selector. US remains the default and retains the existing correction sequence.
- The UK profile reports the main correction from apparent altitude (Ha) to observed altitude (Ho) separately from index correction and dip.
- The UK main correction applies refraction to all bodies; semidiameter and parallax are applied only where applicable. Sun and Moon limb signs are handled independently. Venus and Mars receive horizontal parallax; Jupiter and Saturn do not.
- The UK lunar path derives limb semidiameter as 0.2724 × horizontal parallax (both in arcminutes) and uses that same HP for parallax in altitude. A manual HP override therefore drives both UK lunar terms. The US geometric augmentation step is not also applied.
- The correction ledger continues to show each signed component and its provenance. The net Hs-to-Ho correction remains available separately from the UK main correction.
- No correction-table values or reference tables are embedded. The UK profile is calculated from the existing ephemeris and correction formulas; it must not be represented as a lookup of printed table values.
- Venus and Mars phase / centre-of-light corrections remain a disclosed limitation and require independent verification or a supplied correction before a result is treated as complete.

## Gaps to address in later phases

1. **Moon validation:** compare the geometric SD/HP/augmentation path against a complete independent, date-specific worked example.
2. **UK lunar validation:** verify the UK geometric HP/SD path against independent worked cases; do not combine a table-based lunar correction with the geometric HP/SD path.
3. **UK formula validation:** independently verify body applicability, correction signs, refraction assumptions, and rounding before treating the calculated UK profile as a navigationally validated result.
4. **Refraction disclosure:** preserve the distinction between computed approximation and tabular correction; never label the approximation as an official table value.
5. **Regression protection:** keep existing US behaviour and reference cases passing. Add explicit tests for automatic corrections and local defaults.
6. **Planet phase:** Venus phase correction remains unsupported and is disclosed in the UI/result warning.

## Phase 1 conclusion

The safest implementation path is to extend the existing correction engine and preserve its correction ledger. UK Total Correction must be a distinct convention, not merely a renamed sum of the existing correction entries.

## Phase 2 conclusion

Geocentric distance is available in AU for the Sun, Moon and supported planets. It is a model output from Astronomy Engine's geocentric `GeoVector`, with light-time correction and aberration enabled. Phase 3 uses it only with explicitly adopted body/Earth radii and keeps it distinct from topocentric observer-to-body range.

Phase 2 was accepted after CI run #435 passed unit tests, type-check, build, offline/constrained-network browser tests and the Lighthouse mobile audit. Phase 3 verification is tracked by the current PR CI run.

## Phase 3 implementation record

- Added automatic geocentric horizontal parallax for the Sun, Moon and supported planets from the ephemeris distance. The adopted Earth equatorial radius is 6,378.1366 km.
- Added automatic geocentric semidiameter for Sun and Moon limb sights using spherical nominal radii: Sun 695,700 km and Moon mean radius 1,737.4 km. Planet sights continue to observe the centre of light; no planetary semidiameter is applied. Venus phase correction is not automatic and is disclosed in the UI/result warning.
- Both angular quantities use the geocentric centre-to-centre distance in AU converted with 1 AU = 149,597,870.7 km. The calculation is `asin(radius / distance)`; horizontal parallax uses the adopted Earth equatorial radius.
- Blank SD/HP override fields now use the computed values. Entered values remain overrides and are labelled according to the selected source. The default override source is Manual, avoiding an unsupported Nautical Almanac provenance claim. Overrides are cleared when the body or corrected UTC changes so date-specific values cannot silently carry over.
- The existing lunar geometric augmentation remains a separate step and uses the computed geocentric SD, HP and apparent altitude. It must not be combined with UK Nautical Almanac M/L/U table corrections.
- Height of eye and index correction can be saved as device-local defaults. Initial defaults remain 15 m and 0′; stored values are range-checked and do not leave the device.
- Reverse sextant calculations now expose UTC date/time because automatic ephemeris corrections depend on the observation epoch.
- Tests cover the Sun SD against the existing independent Sun fixture, physical-range checks for Moon SD/HP, computed provenance, invalid-distance rejection and local-default persistence.
- The complete independent Moon SD/HP worked-example comparison remains a Phase 5 acceptance item. These calculations are spherical-radius estimates, not a substitute for date-specific almanac values when the highest available precision is required.
- Bennett refraction remains an explicitly labelled approximation. UK Total Correction and the UK lunar table workflow are not implemented in this phase.


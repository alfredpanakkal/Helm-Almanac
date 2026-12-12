# Simplified sight calculation — Phase 1 audit

**Status:** Phase 1 audit retained; Phase 2 distance exposure implemented. Automatic SD/HP and correction-profile work remain out of scope.
**Base:** `main` at `407aa1bb0181ec03525e9d0b3b5fa4448adef45e`.

## Objective

Reduce manual entry in Sight Calculation while preserving the existing US correction workflow and adding a separately validated UK Total Correction workflow in later phases.

## Existing implementation

### Astronomical data

- `src/utils/astronomy.ts` uses Astronomy Engine for geocentric GHA and declination of the Sun, Moon and planets.
- `getGeoCoords()` obtains a geocentric vector internally. Phase 2 now exposes its vector magnitude as `distanceAu` from Sun, Moon and planet coordinate functions.
- Astronomy Engine documents geocentric vector components in astronomical units (AU). The vector is generated with light-time correction and aberration enabled (`GeoVector(..., true)`); rotation from J2000 to equator-of-date preserves its magnitude. This is geocentric centre-to-centre distance, not a topocentric observer-to-body range.
- Distance is now carried as an optional `BodyData.distanceAu` field for solar-system bodies; stars have no distance value. It is not yet displayed or used to calculate SD/HP.
- Star SHA/declination are selected from a rounded static catalogue unless both date-specific Nautical Almanac values are entered.
- `SightCalculationTab.tsx` derives corrected UTC and uses it to populate GHA and declination.

### Altitude corrections

- `src/utils/sightCalculations/altitudeCorrections.ts` already centralizes signed index correction, dip, refraction, parallax, semidiameter, lunar semidiameter augmentation and additional corrections.
- Each correction carries a source/provenance label and explanatory note.
- Dip is calculated from height of eye using the current marine approximation.
- Refraction uses Bennett's approximation when no tabular correction is supplied; the engine emits approximation and low-altitude warnings.
- Parallax in altitude can be calculated from horizontal parallax and apparent altitude.
- Sun and Moon limb sights currently require a manually supplied semidiameter.
- Moon limb sights require manually supplied horizontal parallax for the existing geometric augmentation path.
- Total correction is currently the algebraic sum of the generic correction engine's entries. It is not a verified UKHO Total Correction implementation. There is no explicit US/UK convention selector or separate UKHO table workflow.

### User interface

- `src/components/SightCalculationTab.tsx` currently asks for index correction, height of eye, limb, SD for Sun/Moon limb sights, and HP where applicable.
- Pressure and temperature are populated with standard defaults; the advanced panel can expose manual/tabular refraction.
- Height of eye defaults to 15 m but is not persisted as a vessel setting.
- Index correction defaults to zero but is not persisted as an instrument setting.
- The correction worksheet already displays signed components, sources and the total.
- Existing UI defaults for SD, HP and refraction source selectors are `nautical-almanac` even while their numeric fields are blank. A manually entered value can therefore be labelled as Nautical Almanac data unless the user changes the selector; this is a provenance/UI defect to correct when those inputs are redesigned.

### Existing manual-input inventory

| Observation input | UI state / engine field | Current requirement and fallback |
|---|---|---|
| UTC date and time | `utcDate`, `utcTime` → ephemeris Julian date | Required for normal sight reduction; chronometer error is subtracted from the reading. |
| Celestial body | `body` → body-specific ephemeris | Required. Stars use the built-in rounded catalogue unless both SHA and Dec overrides are entered. |
| DR latitude/longitude | `observer.lat`, `observer.lon` | Required by the sight-reduction calculation; supplied by the shared observer controls, not this tab. |
| Sextant altitude | `hsDegrees` → `hsDegrees` | Required for forward correction; current UI default is 30°. |
| Index correction | `indexCorrectionMinutes` → `indexCorrectionMinutes` | Required; current UI default is 0′. Signed correction is applied as entered. |
| Height of eye | `heightOfEyeMeters` → `heightOfEyeMeters` | Required; current UI default is 15 m. Dip is calculated by the correction engine. |
| Limb | `limb` → `limb` | Required for Sun/Moon; lower limb is the initial default. Planets use centre; stars use not-applicable. |
| Semidiameter | `semidiameterMinutes` → `semidiameter.magnitudeMinutes` | Required for Sun/Moon limb sights; no numeric default. Source selector currently defaults to `nautical-almanac`, even before a value is supplied. |
| Horizontal parallax | `horizontalParallaxMinutes` → `horizontalParallaxMinutes` | Required for Moon limb augmentation; no numeric default. Source selector currently defaults to `nautical-almanac`. |
| Pressure / temperature | `pressureHpa`, `temperatureCelsius` | Passed with defaults of 1010 hPa and 10°C. Used by the Bennett refraction approximation unless a supplied correction is entered. |
| Tabular/manual refraction | `refractionMinutes` → `refractionCorrection.valueMinutes` | Optional; blank selects Bennett approximation. Source selector currently defaults to `nautical-almanac` when a value is manually entered. |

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
- Existing GHA/declination calculation paths and sight correction calculations are unchanged. The distance is not yet used for automatic SD or HP.

## Gaps to address in later phases

1. **Automatic SD:** derive apparent semidiameter only where the body's physical radius/model and distance support it; keep a clearly labelled manual override.
2. **Automatic HP:** derive horizontal parallax from geocentric distance and the adopted Earth-radius convention where supported; retain manual override and provenance.
3. **Moon validation:** compare the geometric SD/HP/augmentation path against a complete independent, date-specific worked example before making it the default.
4. **Correction profiles:** define separate US and UK workflows. Do not combine UK Nautical Almanac tabular lunar M/L/U corrections with the geometric HP/SD/augmentation path.
5. **UK Total Correction:** establish exact UKHO convention, correction ordering, signs, applicability and rounding from authoritative references before implementation.
6. **Saved defaults:** allow height of eye and instrument index error to be saved locally, while keeping each observation's actual values editable.
7. **Refraction disclosure:** preserve the distinction between computed approximation and tabular correction; never label the approximation as an official table value.
8. **Regression protection:** keep all existing US behaviour and reference cases passing.

## Phase 1 conclusion

The safest implementation path is to extend the existing correction engine and preserve its correction ledger. UK Total Correction must be a distinct convention, not merely a renamed sum of the existing correction entries.

## Phase 2 conclusion

Geocentric distance is now available in AU for the Sun, Moon and supported planets. It is a model output from Astronomy Engine's geocentric `GeoVector`, with light-time correction and aberration enabled. It is suitable as an input to the next SD/HP derivation work only after the body-specific physical-radius and Earth-radius conventions are explicitly defined and independently validated. It must not be treated as a topocentric distance or as proof that automatic corrections are ready.

Validation status is tracked by the PR's current CI run. The required unit tests, type-check, build and offline browser tests must all pass before Phase 2 is accepted.

## Phase 3 implementation record

- Added automatic geocentric horizontal parallax for the Sun, Moon and supported planets from the ephemeris distance. The adopted Earth equatorial radius is 6,378.1366 km.
- Added automatic geocentric semidiameter for Sun and Moon limb sights using spherical nominal radii: Sun 695,700 km and Moon mean radius 1,737.4 km. Planet sights continue to observe the centre of light; no planetary semidiameter is applied.
- Both angular quantities use the geocentric centre-to-centre distance in AU converted with 1 AU = 149,597,870.7 km. The calculation is `asin(radius / distance)`; horizontal parallax uses the adopted Earth equatorial radius.
- Blank SD/HP override fields now use the computed values. Entered values remain overrides and are labelled according to the selected source. The default override source is Manual, avoiding an unsupported Nautical Almanac provenance claim. Overrides are cleared when the body or corrected UTC changes so date-specific values cannot silently carry over.
- The existing lunar geometric augmentation remains a separate step and uses the computed geocentric SD, HP and apparent altitude. It must not be combined with UK Nautical Almanac M/L/U table corrections.
- Height of eye and index correction can be saved as device-local defaults. Initial defaults remain 15 m and 0′; stored values are range-checked and do not leave the device.
- Reverse sextant calculations now expose UTC date/time because automatic ephemeris corrections depend on the observation epoch.
- Tests cover the Sun SD against the existing independent Sun fixture, physical-range checks for Moon SD/HP, computed provenance, invalid-distance rejection and local-default persistence.
- The complete independent Moon SD/HP worked-example comparison remains a Phase 5 acceptance item. These calculations are spherical-radius estimates, not a substitute for date-specific almanac values when the highest available precision is required.
- Bennett refraction remains an explicitly labelled approximation. UK Total Correction and the UK lunar table workflow are not implemented in this phase.


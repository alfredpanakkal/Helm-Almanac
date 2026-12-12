# Simplified sight calculation — Phase 1 audit

**Status:** Phase 1 complete; implementation not started.
**Base:** `main` at `407aa1bb0181ec03525e9d0b3b5fa4448adef45e`.

## Objective

Reduce manual entry in Sight Calculation while preserving the existing US correction workflow and adding a separately validated UK Total Correction workflow in later phases.

## Existing implementation

### Astronomical data

- `src/utils/astronomy.ts` uses Astronomy Engine for geocentric GHA and declination of the Sun, Moon and planets.
- `getGeoCoords()` obtains a geocentric vector internally but returns only GHA and declination. Distance is discarded.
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
- Total correction is currently the algebraic sum of all correction entries. There is no explicit US/UK convention selector or separate UKHO table workflow.

### User interface

- `src/components/SightCalculationTab.tsx` currently asks for index correction, height of eye, limb, SD for Sun/Moon limb sights, and HP where applicable.
- Pressure and temperature are populated with standard defaults; the advanced panel can expose manual/tabular refraction.
- Height of eye defaults to 15 m but is not persisted as a vessel setting.
- Index correction defaults to zero but is not persisted as an instrument setting.
- The correction worksheet already displays signed components, sources and the total.

### Tests and reference material

- `tests/sight-altitude-corrections.test.ts` covers correction signs, dip, Bennett refraction, parallax, limb rules, source provenance, lunar augmentation and input validation.
- `tests/astronomy.test.ts` and the recent USNO reference tests validate selected coordinate and sight-reduction cases.
- `docs/sight-calculation/REFERENCE-CASES.md` records USNO fixtures and a Bowditch ex-meridian case.
- The reference document explicitly identifies a complete date-specific Moon SD/HP worked-example comparison as outstanding.
- Existing reference cases do not yet validate a complete UKHO Total Correction workflow.

## Gaps to address in later phases

1. **Distance data:** expose geocentric distance from the existing Astronomy Engine vector calculation, with units and explicit source/model metadata.
2. **Automatic SD:** derive apparent semidiameter only where the body's physical radius/model and distance support it; keep a clearly labelled manual override.
3. **Automatic HP:** derive horizontal parallax from geocentric distance and the adopted Earth-radius convention where supported; retain manual override and provenance.
4. **Moon validation:** compare the geometric SD/HP/augmentation path against a complete independent, date-specific worked example before making it the default.
5. **Correction profiles:** define separate US and UK workflows. Do not combine UK Nautical Almanac tabular lunar M/L/U corrections with the geometric HP/SD/augmentation path.
6. **UK Total Correction:** establish exact UKHO convention, correction ordering, signs, applicability and rounding from authoritative references before implementation.
7. **Saved defaults:** allow height of eye and instrument index error to be saved locally, while keeping each observation's actual values editable.
8. **Refraction disclosure:** preserve the distinction between computed approximation and tabular correction; never label the approximation as an official table value.
9. **Regression protection:** keep all existing US behaviour and reference cases passing.

## Phase 1 conclusion

The safest implementation path is to extend the existing correction engine and preserve its correction ledger. The first implementation dependency is exposing reliable body distance from the ephemeris layer. UK Total Correction must be a distinct convention, not merely a renamed sum of the existing correction entries.

No calculation code or current behaviour was changed in this phase.

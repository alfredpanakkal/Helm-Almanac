# Sight calculation validation guide

## Purpose

This guide describes the automated validation layers for the sight-correction workflow. It is an engineering test index, not an operational navigation procedure or a substitute for the applicable current reference material.

## Test layers

| Layer | Test file | What it covers |
|---|---|---|
| Baseline analytic values | `sight-correction-validation-matrix.test.ts` | Dip, refraction, pressure/temperature scaling, parallax and lunar augmentation |
| Domain and input contracts | `sight-correction-boundary-contracts.test.ts` | Supported limits, near-zenith behavior, override exclusivity, output bounds and malformed additional corrections |
| Atmospheric matrix | `sight-atmosphere-matrix.test.ts` | Seven altitudes, five pressures, six temperatures, monotonicity and default-input warnings |
| Complete worked cases | `sight-correction-worked-examples.test.ts` | Full US Moon, UK Moon and UK Venus correction ledgers |
| Convention comparison | `sight-convention-cross-validation.test.ts` | Shared-input US/UK comparison for Sun, Moon, stars and planets |
| Forward/reverse consistency | `sight-forward-reverse-roundtrip.test.ts` | Recovery of Hs from Ho and preservation of correction components |
| Automatic ephemeris values | `automatic-sight-corrections.test.ts` | Geocentric distance, HP, Sun/Moon SD and UK lunar SD relation |
| Saved defaults | `sight-calculation-defaults.test.ts` | Local instrument defaults, validation and corrupt-data fallback |
| Saved calculation lifecycle | `sight-calculation-persistence.test.ts` | Local persistence of input snapshots, overrides, provenance and result worksheet |

## Correction workflow contract

The correction ledger must preserve this order:

1. Apply signed index correction and dip to Hs to obtain Ha.
2. Apply one refraction value: either a supplied value or the computed approximation.
3. Apply one parallax value: either a supplied direct correction or a value calculated from HP.
4. Apply the applicable signed semidiameter.
5. Apply US lunar augmentation only in the US Moon limb workflow.
6. Apply explicitly supplied additional corrections.
7. Sum the ledger to obtain total correction and Ho.

The UK workflow reports its Ha-to-Ho main correction separately from index error and dip. Its lunar limb workflow does not also apply the US augmentation. Planet parallax applicability is explicit for UK planet sights.

## Automatic values and overrides

- Automatic HP is calculated from geocentric centre-to-centre distance.
- Automatic Sun/Moon SD uses the adopted nominal spherical radius.
- A manual HP or SD override is an input to the current calculation; it is not a change to the ephemeris.
- The selected convention determines the lunar SD workflow.
- Date/body changes clear date-specific manual HP and SD values. Convention changes clear SD. In the UK Moon workflow, changing HP clears the dependent SD override.
- Tabular refraction is tied to the apparent altitude and selected workflow; changing its dependent inputs clears the override.
- Saved calculations retain the entered input snapshot and result worksheet locally. Instrument defaults are stored separately from the saved calculation history.

## Interpretation and limitations

- The computed refraction is an empirical approximation. Its atmospheric scaling tests do not make it equivalent to a tabular correction.
- The spherical geometry tests establish the implementation for the tested domain and inputs, not universal accuracy for every observation.
- Planetary phase and centre-of-light corrections are not inferred automatically.
- The 2026 USNO annual star table is a valid annual reference for that edition, but it is not date-propagated; use the applicable annual almanac or manual values for another year.
- The Moon worked example exercises the application's geometric HP/SD path. It does not validate every date-specific lunar correction method.
- A successful automated workflow establishes only that the checked software contracts pass. It does not certify an operational sight or replace a watchkeeper's independent verification.

## Running the checks

The repository's CI workflow runs:

- Unit tests
- TypeScript type-check
- Production build
- Offline and constrained-network browser tests
- Lighthouse mobile audit

The same checks should be rerun after any change to correction formulas, correction input handling, saved calculation structures or reverse sextant calculations.

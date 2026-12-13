# Sight calculation — Phase 1 baseline audit

**Status:** Phase 1 audit complete; no calculation formulas or runtime behaviour changed.
**Audited branch:** `main`
**Audited commit:** `dd46ff63288a24a4b97d982e1230893eb651a827`
**Scope:** Existing sight-correction engine, automatic corrections, US/UK convention paths, saved-input integration, tests, and calculation documentation.

## 1. Current implementation map

| Area | Current location | Baseline finding |
|---|---|---|
| Shared correction types | `src/utils/sightCalculations/types.ts` | Defines body, limb, correction source, convention and correction result contracts. |
| Core correction engine | `src/utils/sightCalculations/altitudeCorrections.ts` | Centralizes signed index correction, dip, refraction, parallax, semidiameter, lunar augmentation and additional corrections. |
| Automatic values | `src/utils/sightCalculations/automaticCorrections.ts` | Supplies computed body-specific values to the sight workflow. Must be checked for dependency invalidation and provenance in Phase 5. |
| Sight workflow | `src/components/SightCalculationTab.tsx` | Owns observation inputs, convention selection, correction display and saved calculation interaction. |
| US convention tests | `tests/sight-altitude-corrections.test.ts` | Covers correction signs, dip, refraction, parallax, limb rules, augmentation and input validation. |
| UK convention tests | `tests/uk-sight-corrections.test.ts` | Covers main correction separation, limb signs, lunar path separation, planet applicability and required inputs. |
| Automatic correction tests | `tests/automatic-sight-corrections.test.ts` | Covers automatic value generation and related behaviour. |
| Reference/accuracy tests | `tests/usno-sight-reference.test.ts`, `tests/astronomy.test.ts` | Cover selected independent coordinate and correction cases; these do not constitute a complete lunar worked example. |
| Calculation documentation | `docs/CALCULATIONS.md`, `docs/sight-calculation/` | Contains method descriptions, assumptions, existing fixtures and implementation notes. Some design-contract material predates the current implementation and needs reconciliation in the documentation phase. |

## 2. Current correction sequence

The shared engine implements the following sequence:

1. Apply signed index correction and dip to Hs to obtain apparent altitude (Ha).
2. Apply refraction.
3. Apply parallax in altitude where applicable.
4. Apply semidiameter for a limb observation.
5. Apply the US lunar semidiameter augmentation path only under the US convention.
6. Apply explicitly supplied additional corrections.
7. Sum the signed entries to obtain Ho and retain a correction ledger.

The UK convention has a separate main Ha-to-Ho correction total. Its Moon path uses the UK lunar semidiameter relationship and does not also add the US lunar augmentation entry. UK planet applicability is explicit in the input contract.

The baseline audit found no reason to change this sequence before independent validation. Any later formula change must be tied to a demonstrated discrepancy and a dedicated regression test.

## 3. Formula and behaviour inventory

| Component | Current implementation | Validation status at baseline |
|---|---|---|
| Dip | `-1.76 × √(height of eye in metres)` arcminutes | Existing unit tests; broader height matrix remains for Phase 2/3. |
| Refraction | Bennett apparent-altitude approximation, pressure/temperature scaled; negative correction | Existing tests and selected comparison; low-altitude and atmospheric boundary validation remains incomplete. |
| Parallax in altitude | `sin(PA) = sin(HP) × cos(Ha)` | Existing formula tests; body/convention matrix remains. |
| Moon augmentation | Geometric topocentric semidiameter calculation using geocentric SD, HP and Ha | Formula tests exist; complete observed-altitude validation remains outstanding. |
| Semidiameter | Signed by limb; no correction for centre observations | Existing limb tests; complete independent body-specific examples remain. |
| US/UK separation | Explicit convention selection and convention-specific ledger totals | Existing convention tests; complete cross-convention worked examples remain. |

This table records what the code currently does. It is not a certification of operational accuracy.

## 4. Validation gaps carried forward

### P0 — complete lunar worked example

The repository has a single-epoch geometric check of geocentric Moon range, HP and SD. That check does not validate a complete observed-altitude correction. A complete independent case is still required, including:

- UTC and observer position;
- observed Hs, index correction and height of eye;
- apparent altitude after index and dip;
- refraction and parallax in altitude;
- geocentric semidiameter and applicable augmentation;
- limb sign and final Ho;
- expected result, residual and justified tolerance.

The case must exercise the full correction path, not only isolated geometry values.

### P0 — complete UK worked example

Current tests verify UK correction components and applicability rules. A complete independent UK case is still required to validate the final main correction and final Ho from the same physical observation.

### P1 — atmospheric matrix

Existing tests do not yet establish the complete pressure/temperature boundary matrix, combined-condition behaviour, missing-input fallback, and absence of duplicate atmospheric adjustments.

### P1 — broad body/altitude matrix

Add cases for low-altitude sensitivity, high-altitude behaviour, both limbs, centre sights, stars and supported planets. Expected values and tolerances must be justified per case rather than copied from unrelated tests.

### P1 — automatic-value lifecycle

The current audit identifies the need to verify, in Phase 5, that body/time/convention changes invalidate dependent overrides and recompute derived values without carrying stale inputs into a new observation.

### P1 — forward/reverse consistency

Forward and reverse correction workflows need round-trip checks using the same correction engine and preserved convention.

## 5. Baseline verification

The latest `main` commit has a successful GitHub Actions CI run:

- Commit: `dd46ff63288a24a4b97d982e1230893eb651a827`
- Run: [CI on main](https://github.com/alfredpanakkal/Helm-Almanac/actions/runs/49043878009)
- Result: `success`

The CI workflow runs dependency installation, unit tests, TypeScript checks, production build, browser offline/constrained-network tests and a mobile Lighthouse audit.

No new local test run is claimed by this audit. The CI result above is the recorded repository baseline.

## 6. Scope controls for subsequent phases

- Preserve the current local-first and offline architecture.
- Keep the existing US and UK correction paths distinct.
- Do not introduce table-lookup calculation methods or a replacement astronomy engine.
- Do not change formulas without a failing independent case or a clearly identified mathematical defect.
- Keep full reference tables and identifying source metadata outside the public repository unless redistribution permission is established.
- Public validation fixtures must be independently prepared and non-identifying. Do not add source-identifying comments, filenames, test descriptions, URLs or metadata.
- Do not present a limited fixture as proof of universal or operational navigational accuracy.

## 7. Phase sequence and PR boundaries

| Phase | Deliverable | Planned PR |
|---|---|---|
| 1 | Baseline audit and validation gap register | This PR |
| 2 | Independent non-identifying validation dataset and tolerances | Separate PR |
| 3 | Core correction engine fixes, only where independently demonstrated | Separate PR |
| 4 | Atmospheric correction validation and any required surgical fixes | Separate PR |
| 5 | Complete lunar and planetary validation | Separate PR |
| 6 | Automatic values, overrides, provenance and saved-state lifecycle | Separate PR |
| 7 | US/UK cross-validation | Separate PR |
| 8 | Forward/reverse workflow and UI regression | Separate PR |
| 9 | Documentation reconciliation and full regression verification | Separate PR |

Each PR will target `main` after the preceding PR is reviewed and merged. No later phase is included in this baseline PR.

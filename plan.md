# Helm Almanac — Sight Calculation Accuracy and Clarity Plan

**Status:** Revised proposal; implementation has not started  
**Planning PR:** #121  
**Delivery:** Three independently reviewable implementation PRs, in sequence  
**Target branch:** `main`  
**Primary constraint:** Correctness and independent verification take priority over presentation.

## 1. Objective

Correct known sight-calculation defects, establish broader independent verification, and then improve the explanation of verified calculations.

The work must:

1. Reproduce and fix the already reported defects rather than treating them as hypothetical audit targets.
2. Add regression tests that fail against the current implementation before each correction.
3. Compare results against genuinely independent references, not tests that merely repeat current application outputs.
4. Calculate date-appropriate stellar positions, including proper motion, for the observation date.
5. Verify the complete compass-error workflow, including amplitude, azimuth error and deviation.
6. Preserve the existing astronomy engine, local-first architecture, offline operation and saved user data.
7. Separate fixes, wider verification and explanatory UI into three PRs so each change can be reviewed, tested, reverted and released independently.

This is not a general redesign or a replacement of the astronomy engine.

## 2. Repository baseline and existing foundations

Before each PR:

- Reconfirm the latest `main` SHA and the target PR head.
- Inspect the actual current source, tests and relevant documentation.
- Run the relevant baseline tests and record their results.
- Reconcile existing contracts and earlier audits with current code.
- Identify the smallest code path responsible for each finding.

Existing foundations to inspect include:

- Shared sight-correction types and correction engine under `src/utils/sightCalculations/`.
- US and UK correction workflows.
- Intercept, longitude-by-chronometer, meridian-passage, ex-meridian and reverse calculation modules.
- Existing correction, atmospheric, reference and round-trip validation tests.
- Existing astronomy utilities and star catalogue.
- Sight-calculation documentation under `docs/sight-calculation/`.

Relevant existing documents include:

- `docs/sight-calculation/PHASE-1-BASELINE-AUDIT.md`
- `docs/sight-calculation/CONTRACTS.md`
- `docs/sight-calculation/REFERENCE-CASES.md`
- `docs/sight-calculation/VALIDATION-GUIDE.md`
- `docs/sight-calculation/WORKED-EXAMPLES.md`

Do not assume an existing test or audit is correct merely because it passes. Check the source and the independence of its expected values.

## 3. Delivery strategy — three PRs

Do not combine all work into one implementation PR. Each PR has its own scope, acceptance gate and rollback boundary.

### PR 1 — Fix known calculation defects

**Suggested branch:** `fix/known-sight-calculation-defects`  
**Suggested title:** `Fix known star, lunar and time calculation defects`

This PR is deliberately narrow. It fixes the already reported defects and adds a regression test for each one.

#### 1.1 Fixed 2026 star data and date-dependent stellar positions

- Inspect the current star catalogue, its epoch, coordinate convention, source and date handling.
- Correct the fixed 2026 star data where the current catalogue values are demonstrated to be wrong.
- Do not treat a fixed 2026 catalogue as valid for every observation date.
- Calculate each star's position for the entered observation date using the catalogue epoch and proper-motion data, with the appropriate coordinate propagation and date conversion.
- Confirm whether the astronomy engine expects mean-of-date, apparent-of-date or another coordinate representation, and apply transformations consistently.
- Preserve sufficient precision internally; round only for display or comparison with a printed reference.
- If required catalogue metadata is unavailable, identify the affected entry and resolve the data gap. Do not silently invent an epoch or proper motion.

#### 1.2 Elnath reference and regression test

- Re-examine the existing Elnath test. Its expected SHA of **278°08′** matches the reported incorrect application value and is therefore not an independent reference.
- Establish the correct reference independently before changing the expected value. The reported Air Almanac value is **278°00′**; verify its date, convention and printed precision before using it as a fixture.
- Add a regression test that fails against the current incorrect value and passes against the independently verified value.
- Ensure the test does not derive its expected value from the same catalogue or calculation function being tested.

#### 1.3 US Moon augmentation counted twice

- Trace the US correction workflow and identify where lunar augmentation is applied.
- Confirm the duplicate application with a reproducible case and independent reference.
- Apply augmentation exactly once in the correct stage of the correction sequence.
- Add a regression test that fails before the fix and verifies the corrected result and correction ledger.

#### 1.4 Time truncation

- Trace time input parsing, intermediate conversions, Julian-date/time-scale handling and display formatting.
- Identify where fractional seconds or other required precision are truncated before the calculation is complete.
- Preserve full practical precision through calculation stages; round only at documented boundaries.
- Add tests around the truncation point, including values immediately on either side of a boundary and a date rollover case where relevant.

#### 1.5 Visible-horizon amplitude

- Inspect the amplitude calculation and its horizon assumptions.
- Verify the visible-horizon treatment against the applicable method and an independent reference.
- Correct the calculation where the current implementation uses an inappropriate horizon assumption or omits a required adjustment.
- Add tests that distinguish visible-horizon amplitude from any other supported horizon or altitude convention. Document the convention in the result.

#### PR 1 acceptance gate

- Every listed defect has a reproducible failing test from the pre-fix implementation.
- Every corrected result is supported by an independent reference or derivation.
- The Elnath fixture is not copied from the current application output.
- Star positions use the observation date and proper motion where the source data supports it.
- No unrelated calculation or UI changes are included.
- Relevant tests, TypeScript checks and production build pass on the latest PR head.
- The PR description records before/after values, reference provenance, tolerances and test evidence.

### PR 2 — Wider independent verification and compass-error coverage

**Suggested branch:** `test/sight-calculation-independent-verification`  
**Suggested title:** `Expand independent sight and compass-error verification`

This PR broadens the validation framework after the known defects have been corrected and merged.

#### 2.1 Independent fixture framework

Each reference fixture must record:

- Method and calculation convention.
- Input values and units.
- Expected output and units.
- Reference source, edition/date and relevant page/table or public URL where legally appropriate.
- Whether the reference is independent of the application engine and catalogue.
- Comparison tolerance and why that tolerance is appropriate.
- Any assumptions, interpolation or printed-value limitations.

Do not call two calculations independent if they share the same underlying astronomy engine, catalogue or copied expected values.

#### 2.2 Required calculation coverage

Verify supported methods and workflows, including:

- Sun, Moon, stars and supported planets.
- Meridian altitude and passage.
- Longitude by chronometer.
- Intercept method.
- Ex-meridian method.
- Sextant altitude corrections.
- US and UK correction conventions.
- Forward and reverse workflows.
- Amplitude and compass-error calculations.

#### 2.3 Compass error and amplitude

Explicitly include the full chain and its conventions:

- **Amplitude:** calculate and verify amplitude using the correct visible-horizon convention and the applicable body/observation assumptions.
- **True azimuth:** verify the calculated true azimuth and its reference direction.
- **Azimuth error:** verify the signed angular difference between the observed/referenced compass bearing and true azimuth, using a clearly stated sign convention and correct angular wrap-around.
- **Deviation:** verify the applied deviation value and its sign convention.
- **Compass error:** verify the relationship between deviation and variation, including east/west signs and the conversion to the required compass correction.
- Test both east and west cases, angle wrap-around near 0°/360°, and limiting cases where the method is not applicable.

Do not collapse amplitude, azimuth error, deviation and compass error into one ambiguous field. State which quantities are observed, calculated, entered or derived.

#### 2.4 Date, time and astronomical data

- Verify stellar positions across dates, including proper motion and epoch handling.
- Verify SHA and declination against independent almanac references.
- Verify GHA/LHA and date rollover.
- Verify Sun, Moon and planet positions against independent ephemeris references.
- Check geocentric/topocentric quantities and where parallax is applied.
- Include historical and future dates only within the supported accuracy of the selected data and model.

#### 2.5 Tolerances — define before running comparisons

Use the reference's precision and the calculation's purpose. Do not choose tolerances after seeing the result.

Initial comparison policy:

| Quantity | Initial tolerance / rule | Reason |
|---|---:|---|
| Printed almanac SHA | ±1′ | Compare at the almanac's stated printed precision. |
| Printed almanac declination | ±1′ | Compare at the almanac's stated printed precision. |
| Values printed to a different resolution | Half of the last printed unit, unless the source specifies another rounding rule | Avoid claiming precision the reference does not provide. |
| Derived angles and corrections | Set per method from the independent reference's precision and documented algorithm | No universal tolerance is valid for every method. |
| Exact sign, branch, direction and convention | Exact agreement | A sign or branch mismatch is not a rounding difference. |
| Internal round-trip consistency | Set a numerical threshold from the solver's precision and conditioning; report separately from external accuracy | Self-consistency is not independent accuracy. |

Before accepting a fixture, document the exact rounding convention and whether the reference is rounded, truncated or interpolated. If the almanac precision is insufficient to distinguish two implementations, mark the case inconclusive rather than widening the tolerance silently.

#### 2.6 Boundary and stress coverage

Include:

- Low altitudes and refraction-sensitive observations.
- Visible-horizon and other supported horizon assumptions.
- Near-zenith observations and unstable azimuth.
- High latitudes and polar singularities.
- Angles close to 0°, 180° and 360°.
- Both hemispheres and east/west longitude.
- Both lunar limbs and centre observations.
- Atmospheric input boundaries and missing inputs.
- Large intercepts and multiple inverse solutions.
- Compass-error sign combinations and wrap-around.

#### PR 2 acceptance gate

- Every fixture has traceable provenance and a justified tolerance.
- All required compass-error quantities and sign conventions are covered.
- Star-date propagation and almanac comparisons are tested independently.
- Reference disagreements are classified as data, algorithm, interpolation, convention or display-rounding differences.
- Unsupported and inconclusive cases are labelled honestly.
- Tests and build pass on the latest PR head.

### PR 3 — Calculation worksheets and original diagrams

**Suggested branch:** `feat/sight-calculation-worksheets`  
**Suggested title:** `Add transparent sight calculation worksheets and diagrams`

Only after PR 1 and PR 2 are merged should explanatory UI work begin. The worksheet must explain the verified calculation; it must not become a second implementation of it.

#### 3.1 Calculation worksheets

Reuse existing types and calculation outputs wherever possible.

For each supported workflow, show:

- Inputs and units.
- Formula used.
- Values substituted into the formula.
- Intermediate result and unit.
- Sign convention and interpretation.
- Source of astronomical coordinates and corrections.
- Rounding applied.
- Warnings and assumptions.

Provide three levels of detail:

1. **Answer:** final result and essential direction/status.
2. **Working:** ordered steps with substituted values and short explanations.
3. **Technical details:** full-precision values, formulas, provenance, model assumptions and warnings.

Displayed working must come from the same solver execution and intermediate values as the actual result. Do not independently recalculate display-only values or hardcode live worksheet values.

#### 3.2 Original SVG diagrams

Create original project-owned SVG diagrams. Do not paste or hotlink the four externally supplied images or other images with unknown licences.

Potential diagrams:

- Intercept method: assumed position, azimuth, intercept and position line.
- Sextant corrections: Hs, Ha, Ho and correction sequence.
- Celestial geometry: GHA, LHA, declination and observer position.
- Meridian passage: upper/lower transit and latitude relationship.
- Amplitude and compass error: horizon, body bearing, true azimuth, compass bearing, variation and deviation with explicit sign conventions.

Requirements:

- Draw diagrams from original geometry and project-authored labels.
- Use live calculation values when rendering a live diagram.
- Keep SVGs local, lightweight and offline-compatible.
- Make them responsive and legible on mobile.
- Provide text alternatives and accessible descriptions.
- Use theme-aware contrast without relying on colour alone.
- Keep diagrams secondary to the numerical answer and working.
- Ensure calculation functionality remains available if a diagram cannot render.

#### 3.3 Presentation and regression

- Verify light and dark themes.
- Avoid excessive vertical congestion on mobile.
- Check keyboard access, screen-reader labels and reduced-motion preferences where relevant.
- Preserve saved calculation inputs, restore behaviour and offline operation.
- Do not introduce mandatory network requests or external image dependencies.

#### PR 3 acceptance gate

- Worksheets display the actual solver's formulas and intermediate values.
- Diagrams are original, accurate, accessible and local.
- No unlicensed external images or network-loaded visual assets are introduced.
- Mobile, theme, persistence and offline checks pass.
- Tests and production build pass on the latest PR head.

## 4. Shared technical contracts

Confirm these conventions against the existing contracts and applicable methods before changing code. Preserve them unless a verified method-specific requirement justifies a documented exception.

- Angular inputs and outputs: decimal degrees.
- Altitude corrections and intercept: arcminutes.
- Distance: nautical miles.
- Height of eye: metres internally.
- Pressure: hPa.
- Temperature: °C.
- UTC instants: explicit UTC representation.
- Latitude: north positive.
- Longitude: east positive.
- Declination: north positive.
- Azimuth: clockwise from true north.
- Intercept: positive towards, negative away.

Use signed numeric values internally; hemisphere and direction labels belong in presentation. Preserve source/provenance metadata for manually supplied, computed and reference values.

Compass-error conventions must be stated explicitly in the relevant domain contract and tests. Do not infer sign conventions from labels alone.

## 5. Scope safeguards

- Preserve the existing astronomy engine unless independent evidence proves it cannot meet the required accuracy.
- Do not treat a fixed 2026 star catalogue as date-independent.
- Do not issue broad warnings as a substitute for calculating date-appropriate stellar positions when the necessary data is available.
- Do not silently invent catalogue epochs or proper-motion values.
- Do not use the current application output as its own independent expected value.
- Do not silently change sign conventions, units, correction order or rounding.
- Do not commit copyrighted textbook tables, copied diagrams or identifying source-derived text without permission.
- Use only public-domain, openly licensed or independently generated fixtures in the public repository.
- Do not add mandatory network services or calculation dependencies.
- Do not change saved-data schemas unless unavoidable and migration-safe.
- Do not include unrelated redesign, SEO, branding or other calculator work.
- Do not merge a PR until its own acceptance criteria and required checks pass.

## 6. Final reporting requirements

For each implementation PR, report:

- PR URL, branch and final head commit.
- Exact files and calculation methods changed.
- Each defect fixed or verification area covered.
- Before/after values for corrected cases.
- Independent reference provenance and tolerances.
- Regression tests added, including confirmation that each known-defect test failed before its fix.
- Test commands/workflows and results on the latest PR head.
- Mobile, offline, theme and persistence checks where in scope.
- Known limitations, inconclusive references and anything requiring user/device action.
- Explicit confirmation that no unrelated work was included.

## 7. Current status and next action

This document is a plan only. It does not claim that any calculation defect has been fixed or independently re-verified.

PR #121 is the planning PR. Update this document there. Do not begin implementation from the old single-PR F0–F7 sequence.

After this revised plan is reviewed, start with **PR 1 only**. Reproduce each known defect and capture failing tests before applying the corresponding fix. Do not start PR 2 or PR 3 until the preceding PR has passed its acceptance gate and merged.

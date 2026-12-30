# Helm Almanac — Sight Calculation Accuracy and Clarity Plan

**Status:** Proposed implementation plan  
**Delivery:** One implementation branch and one pull request  
**Target:** `main`  
**Scope:** Existing celestial sight-calculation workflows, their calculation foundations, validation and user-facing working.

## 1. Objective

Improve the reliability, traceability and educational clarity of existing Helm Almanac sight calculations without introducing unnecessary architectural changes.

The work must:

1. Verify calculations against independent reference data and methods.
2. Correct only demonstrated mathematical, numerical or data-handling defects.
3. Improve astronomical coordinate and time handling where validation identifies a limitation.
4. Explain each calculation step, formula, unit, sign and correction.
5. Make uncertainty, ambiguity and data limitations visible.
6. Preserve the local-first, offline-capable architecture and existing user data.
7. Deliver all implementation work through this single PR.

This is not a general redesign or a replacement of the astronomy engine.

## 2. Repository baseline and existing foundations

Before implementation, re-confirm the latest `main` commit and rerun the baseline checks. The plan should build on the existing implementation rather than duplicate it.

Existing foundations include:

- Shared sight-correction types and correction engine under `src/utils/sightCalculations/`.
- US and UK correction workflows.
- Intercept, longitude-by-chronometer, meridian-passage, ex-meridian and reverse calculation modules.
- Existing correction, atmospheric, reference and round-trip validation tests.
- Sight-calculation documentation under `docs/sight-calculation/`.

Relevant existing documents include:

- `docs/sight-calculation/PHASE-1-BASELINE-AUDIT.md`
- `docs/sight-calculation/CONTRACTS.md`
- `docs/sight-calculation/REFERENCE-CASES.md`
- `docs/sight-calculation/VALIDATION-GUIDE.md`
- `docs/sight-calculation/WORKED-EXAMPLES.md`

Review these files during F0 and reconcile them with the actual current code. Do not treat an older audit as proof that a current code path is correct.

## 3. Scope

### Included

- Independent validation of supported existing sight calculations.
- Celestial coordinate, ephemeris and time-conversion accuracy review.
- Sextant altitude corrections and US/UK convention verification.
- Forward and reverse calculation consistency.
- Precision, rounding, units, signs, boundary and ambiguity handling.
- Calculation worksheets with formulas and substituted values.
- Plain-language explanations and lightweight educational diagrams.
- Provenance, limitations and calculation-quality warnings.
- Automated regression tests and documentation updates.
- Mobile, accessibility, theme, persistence and offline regression checks.

### Excluded

- New Great Circle Sailing or Composite Sailing calculators.
- A full historical Nautical Almanac database.
- Replacing the current astronomy engine.
- Major navigation-app redesign.
- Mandatory network services or cloud calculation dependencies.
- Unrelated calculator, SEO, branding or content changes.
- Broad saved-data migrations.

If a new data source or algorithm is considered, first demonstrate why the current implementation cannot meet the required accuracy. Verify licensing and redistribution rights before adding datasets.

## 4. Phased implementation

### F0 — Baseline, repository reconnaissance and scope lock

**Tasks**

- Confirm current `main` SHA and inspect the actual current source, tests and documentation.
- Map each supported sight method to its calculation module, input contract, outputs and test coverage.
- Record current outputs for representative reference cases before changing code.
- Identify duplicated calculations, unit conversions, sign conventions and rounding points.
- Review the existing correction engine and automatic-value lifecycle.
- Review saved calculation inputs, result snapshots and restore behaviour.
- Identify current gaps and classify them as confirmed defect, validation gap, usability gap or unsupported feature.

**Deliverables**

- Updated baseline and calculation inventory in `docs/sight-calculation/`.
- Prioritised findings register.
- Baseline test and build results.

**Gate:** no formula changes until an issue is supported by a reproducible failing case or a clearly demonstrated mathematical defect.

### F1 — Independent verification framework

**Tasks**

- Create a consistent test-fixture format containing inputs, expected outputs, units, provenance, method and tolerance.
- Validate representative cases for:
  - Sun, Moon, stars and supported planets.
  - Meridian altitude and passage.
  - Longitude by chronometer.
  - Intercept method.
  - Ex-meridian method.
  - Sextant altitude corrections.
  - US and UK correction conventions.
  - Forward and reverse workflows.
- Use independent analytical calculations or trusted external references where available.
- Avoid calling two implementations independent when both rely on the same astronomy engine or source data.
- Record the reason for each tolerance; do not use one arbitrary tolerance for every output.
- Separate source-data disagreement, algorithm disagreement, interpolation differences and display rounding.

**Fixture policy**

- Use public-domain, openly licensed or independently generated data in committed fixtures.
- Do not commit copyrighted textbook tables or identifying source-derived text without permission.
- Keep private textbook verification material outside the public repository.
- Preserve exact reference provenance in internal audit notes where legally appropriate.

**Deliverables**

- Automated independent-reference test suite.
- Reference-case register with tolerances and pass/fail status.
- Reproducible discrepancy reports.

### F2 — Astronomical coordinates and time accuracy

**Tasks**

1. Audit UTC input, chronometer correction, date rollover and Julian-date conversion.
2. Audit time-scale assumptions and conversion requirements for the astronomy engine.
3. Verify GHA, LHA, SHA and declination conventions, including angle normalisation.
4. Verify whether returned coordinates are mean-of-date, apparent-of-date or catalogue-epoch values.
5. Review star catalogue epoch, proper motion and coordinate propagation.
6. Validate Sun, Moon and planet positions against independent ephemeris references.
7. Check geocentric versus topocentric quantities and where parallax is applied.
8. Document the model's supported date range and known accuracy limitations.

**Rules**

- Never silently treat catalogue-epoch coordinates as current-of-date coordinates.
- Do not invent an epoch for catalogue entries whose epoch is unknown.
- Mark approximate or unpropagated coordinates as approximate and prevent them from being presented as precision-grade results without an explicit teaching-only override.
- Do not add a large historical dataset or a new astronomy dependency unless a failing validation case proves it is needed.
- Keep the application usable offline.

**Deliverables**

- Corrected coordinate/time handling only where proven necessary.
- Coordinate provenance and precision metadata.
- Tests for historical dates, date boundaries and supported bodies.

### F3 — Calculation-engine and numerical audit

Audit and improve the existing calculation paths.

| Area | Required checks |
|---|---|
| Sextant corrections | Index correction, dip, refraction, parallax, semidiameter, lunar augmentation and correction order |
| Meridian methods | Upper/lower transit, latitude, longitude and applicable assumptions |
| Intercept | Hc, Ho, azimuth, intercept magnitude and towards/away direction |
| Longitude by chronometer | Both inverse-trigonometric branches and meridian-side selection |
| Ex-meridian | Formula validity, sign, limiting cases and method applicability |
| Reverse calculations | Multiple solutions, branch selection and forward/reverse consistency |
| Angular operations | Normalisation, wrap-around, sign and trigonometric domain safety |
| Precision | Intermediate precision, final rounding and displayed units |

Add boundary and stress cases for:

- Low altitudes and refraction-sensitive observations.
- Near-zenith observations and unstable azimuth.
- High latitudes and polar singularities.
- Angles close to 0°, 180° and 360°.
- Both hemispheres and east/west longitude.
- Both lunar limbs and centre observations.
- Atmospheric input boundaries and missing inputs.
- Large intercepts and multiple inverse solutions.

**Precision policy**

- Retain full practical floating-point precision internally.
- Round only at explicitly defined output or presentation boundaries.
- Do not round intermediate values merely to imitate a printed table.
- Keep calculation precision and display precision separate.
- Document the expected rounding convention for each method.

**Correction policy**

- Keep US and UK correction paths distinct where their rules differ.
- Prevent duplicate refraction, parallax or semidiameter corrections.
- Preserve correction provenance and signed values.
- Do not alter a correction sequence unless an independent case demonstrates the need.

**Deliverables**

- Surgical fixes for confirmed defects.
- Regression tests for every corrected defect.
- Explicit warnings for invalid, ambiguous or unstable cases.

### F4 — Transparent calculation worksheets

Create or extend a shared presentation model for calculation steps, reusing existing types where possible.

Each supported workflow should expose:

- Inputs and their units.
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

Use consistent terminology and explain terms such as GHA, LHA, SHA, Hs, Ha, Ho, Hc, dip, refraction, parallax and intercept.

**Important:** displayed working must be generated from the same calculation result and intermediate values as the actual solver. Do not independently recalculate display-only values or hardcode example values into live worksheets.

**Deliverables**

- Reusable calculation-step presentation model.
- Clear worksheets for supported sight methods.
- Accessible labels, units and explanations.

### F5 — Visual explanations and usability

Add only visuals that materially improve understanding.

Potential diagrams:

- Intercept method: assumed position, azimuth, intercept and position line.
- Sextant corrections: Hs, Ha, Ho and correction sequence.
- Celestial geometry: GHA, LHA, declination and observer position.
- Meridian passage: upper/lower transit and latitude relationship.

Requirements:

- Prefer lightweight SVG or existing project visualisation components.
- Keep diagrams responsive and legible on mobile.
- Use the actual calculation values when rendering a live diagram.
- Provide text alternatives and accessible descriptions.
- Do not rely on external images or network requests.
- Ensure diagrams do not obscure the numerical answer or working.
- Keep all calculation functionality available when a diagram cannot render.

Also verify that the worksheet is usable in light and dark themes and does not create excessive vertical congestion on mobile.

### F6 — Provenance, validation status and warnings

Introduce clear user-facing status only where supported by evidence.

Suggested distinctions:

- **Verified:** covered by independent reference cases within documented tolerances.
- **Approximate:** uses an approximation or data with known limitations.
- **Ambiguous:** multiple valid mathematical solutions remain.
- **Unsupported:** required inputs, data or method assumptions are not satisfied.

Warnings should explain the cause and what the user should check. Examples include:

- Historical star coordinates lack epoch or proper-motion metadata.
- Observation is near the zenith and azimuth is unstable.
- Low altitude makes refraction/horizon conditions important.
- More than one longitude solution is possible.
- A required atmospheric or almanac input is missing.
- The observation is outside a validated date or model range.

Do not label a calculation operationally safe or universally accurate based on a small test suite.

### F7 — Full regression, mobile and offline verification

Run and record:

- Full unit and integration tests.
- Independent reference fixtures.
- TypeScript checks.
- Production build.
- Forward/reverse round-trip tests.
- US/UK convention tests.
- Saved calculation, restore and persistence tests.
- Offline and constrained-network tests.
- Android and iOS browser checks where available.
- Mobile layout and accessibility checks.
- Light and dark theme checks.
- Existing calculator regression checks.

Test the PR's latest commit, not an earlier commit. Report any unavailable physical-device checks honestly.

**Deliverables**

- Final test report.
- Updated validation guide.
- Known limitations and unresolved findings list.
- PR verification checklist.

## 5. Shared technical contracts

Reuse the existing calculation contracts and avoid introducing duplicate domain models.

Maintain these conventions unless the current code and verified method require a documented exception:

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

## 6. Suggested code and documentation areas

Final paths must be confirmed during F0. Expected areas include:

- `src/utils/sightCalculations/` — calculation logic, shared types and warnings.
- Existing astronomy utilities and star catalogue — only if the audit identifies a verified issue.
- Existing sight-calculation components — worksheet and explanation presentation.
- `tests/` — independent references, boundaries, round trips and UI regressions.
- `docs/sight-calculation/` — baseline, references, validation guide, worked examples and known limitations.

Keep changes surgical. Avoid unrelated refactors and broad formatting churn.

## 7. Single-PR delivery strategy

All phases F0–F7 are delivered in **one branch and one PR**.

Suggested branch:

`feat/sight-calculation-accuracy-and-clarity`

Suggested PR title:

`Improve sight calculation accuracy, verification and explanations`

Implementation sequence:

1. Complete F0 and record the actual baseline.
2. Add F1 independent fixtures before changing calculation logic.
3. Implement F2/F3 fixes only when supported by failing references.
4. Implement F4/F5 using the verified calculation outputs.
5. Add F6 warnings and provenance.
6. Complete F7 regression and platform verification.
7. Update this plan with completed items, commit references, test evidence and any deferred findings.

Keep commits logically grouped by phase, but do not split the work into separate PRs. If a discovered defect cannot be safely resolved within the agreed scope, document it as a blocker or defer it explicitly rather than making an unverified change.

## 8. Acceptance criteria

The PR is ready to merge only when:

- [ ] The baseline is recorded against the actual starting `main` commit.
- [ ] Each supported method has a documented validation status.
- [ ] Independent reference cases and justified tolerances are committed.
- [ ] Every formula correction has a regression test.
- [ ] No known critical mathematical discrepancy remains unresolved.
- [ ] Coordinate epoch, time and provenance limitations are handled honestly.
- [ ] Ambiguous and unstable results are clearly identified.
- [ ] Worksheets show formulas, substituted values, units and signs.
- [ ] Displayed working uses the actual solver's intermediate values.
- [ ] Diagrams are accurate, responsive and accessible.
- [ ] Existing saved data and restore behaviour remain compatible.
- [ ] Offline functionality remains intact.
- [ ] TypeScript, tests and production build pass on the latest PR head.
- [ ] Mobile and theme regressions are checked.
- [ ] Documentation describes actual implemented behaviour, not planned behaviour.
- [ ] No unrelated changes or unlicensed reference data are included.

## 9. Safety and scope safeguards

- Preserve existing calculation behaviour unless a defect is demonstrated.
- Do not silently change sign conventions, units or rounding.
- Do not claim universal or operational accuracy from limited fixtures.
- Do not expose copyrighted textbook material in public fixtures.
- Do not add network dependencies to core calculations.
- Do not change saved-data schemas unless unavoidable and migration-safe.
- Do not merge the PR until the acceptance criteria and required checks are satisfied.

## 10. Final report required

At completion, report:

- PR URL and final head commit.
- Files and calculation methods changed.
- Confirmed defects fixed and supporting reference cases.
- Test commands/workflows and results.
- Mobile, offline and persistence verification results.
- Known limitations and anything requiring user/device action.
- Explicit confirmation that no unrelated work was included.

# Sight Calculation — Final Code Review

## Scope reviewed

The review covers the sight-calculation changes and their integration points across the phased validation work: altitude correction functions and types, automatic ephemeris corrections, the Sight Calculation UI, local defaults and saved calculations, reverse sextant solving, formula tests, browser lifecycle tests and the validation guide.

The phased PRs add validation and documentation. They do not modify production formulas or runtime behaviour.

## Findings

### Critical

None identified in the reviewed sight-calculation scope.

### Major

None identified in the reviewed sight-calculation scope.

### Minor

1. **Refraction model limitations remain operationally important.** The built-in refraction calculation is an empirical approximation with pressure and temperature scaling. It cannot represent all near-horizon atmospheric conditions. The engine already emits approximation and low-altitude warnings; the UI and validation guide should continue to make the limitation visible.
2. **UK planetary applicability is a caller-supplied boolean.** The correction engine receives a generic planet body and relies on the caller to map the selected body to the applicable/non-applicable flag. The current UI performs that mapping and tests both paths, but future callers must preserve the same mapping.
3. **UK lunar semidiameter is derived at the UI boundary.** The UI derives the value from the selected horizontal parallax and passes it into the correction engine. Other callers must use the same HP value for the lunar parallax and semidiameter calculations; the generic correction-engine input type cannot independently prove that relationship.
4. **Reverse sextant solving uses a fixed scan interval before bisection.** This is appropriate for the current smooth correction function and is covered by round-trip tests, but any future discontinuous or non-monotonic correction must add root-bracketing tests before being introduced.

## Cross-phase consistency

- The correction ledger remains the single source for total and main correction arithmetic.
- The forward and reverse paths use the same correction engine.
- Supplied refraction and direct parallax corrections replace their automatic paths rather than being double-counted.
- Lower- and upper-limb signs are tested in both lunar conventions.
- US lunar augmentation and UK lunar semidiameter handling remain mutually exclusive.
- Date/body-specific manual overrides are cleared when their dependent inputs change.
- The correction convention is retained with locally saved sight calculations.
- No full reference tables, identifying source metadata or identifying numerical datasets were added by the phased work.

## Security and data handling

- No backend, authentication, network service or cloud-sync dependency was introduced.
- New lifecycle tests inspect browser-local storage only.
- The new public documentation contains no private reference material or identifying source metadata.

## Verification status

The final acceptance gate is the latest CI run on the final stacked PR head: unit tests, TypeScript type-check, production build, offline/constrained-network browser tests and Lighthouse mobile audit. A previous successful run on an intermediate commit does not substitute for a passing run on the final head.

## Recommendation

Keep the PR chain unmerged until each CI run on the latest head is green and the maintainer has reviewed the changes in dependency order. No production formula change is recommended by this review because the new checks did not establish a concrete formula defect.
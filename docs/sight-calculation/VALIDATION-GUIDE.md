# Sight Calculation Validation Guide

## Purpose
This document describes the public validation coverage for the sight-correction workflow. It records tested calculation contracts and the limits that remain visible to users. It does not reproduce reference tables or identify external source material.

## Calculation contracts covered

### Instrument and atmosphere
- Index correction and dip are applied before apparent altitude (Ha) is used by atmospheric and celestial corrections.
- Dip uses the configured height of eye and retains its negative sign.
- Refraction uses configured pressure and temperature when no supplied correction is present.
- A supplied refraction correction replaces the approximation; the two paths are not added together.
- Missing atmospheric inputs use documented defaults and produce a warning.
- Atmospheric inputs outside supported ranges are rejected.

### Celestial corrections
- Parallax in altitude is calculated from horizontal parallax and apparent altitude when a supplied parallax correction is not present.
- A direct parallax-in-altitude correction and horizontal parallax are mutually exclusive inputs.
- Star sights do not accept parallax or semidiameter corrections.
- Sun and Moon limb signs reverse between lower and upper limbs.
- Centre observations do not receive semidiameter.
- US Moon limb calculations include geometric semidiameter augmentation.
- UK Moon limb calculations use the UK-specific semidiameter supplied from horizontal parallax and do not also add US augmentation.
- UK planetary parallax applicability must be explicit; applicable and non-applicable paths are tested separately.

### Result arithmetic
The correction ledger is the authoritative breakdown. The following relationships are tested:
- Ha = Hs + (index correction + dip) / 60
- Ho = Hs + total correction / 60
- Main correction is the sum of entries excluding index correction and dip.
- Forward and reverse sextant calculations recover the same reading within the tested numerical tolerance.

## Validation layers
| Layer | Coverage |
|---|---|
| Formula matrix | Dip, refraction, atmospheric scaling, parallax and lunar augmentation |
| Boundary contracts | Supported limits, near-zenith behaviour, geometric limits and invalid inputs |
| Integration | Atmospheric inputs, defaults, warnings and supplied-correction precedence |
| Worked calculations | Complete lunar lower- and upper-limb cases under both conventions |
| Convention cross-checks | Shared Sun path, lunar convention separation and planetary applicability |
| Lifecycle | Manual override invalidation, convention-specific state and local saved calculation |
| Round-trip | Forward Ho to reverse Hs consistency |
| Repository regression | Unit tests, TypeScript, production build, offline browser tests and Lighthouse |

## Operational limitations
- Formula-based refraction is an approximation. For operational navigation, use the applicable correction value for the observed conditions and verify the result independently.
- Automatic ephemeris-derived values depend on the application's astronomy implementation and supplied UTC observation time.
- Manual values remain the operator's responsibility. The interface records their provenance and clears values when dependent inputs change.
- Venus and Mars phase/centre-of-light corrections are not automatically applied. The workflow must continue to disclose this limitation.
- Validation fixtures are engineering checks, not a replacement for required operational references or independent verification.

## Review and release discipline
Each validation increment is isolated in a reviewable pull request. The PR chain is intentionally left unmerged so the maintainer can review the dependency order. A passing unit-test step alone is not sufficient: type-check, production build, offline browser verification and Lighthouse must also pass on the final head commit.

No full reference tables, source-identifying metadata, publication details or identifying numerical datasets belong in this public guide.
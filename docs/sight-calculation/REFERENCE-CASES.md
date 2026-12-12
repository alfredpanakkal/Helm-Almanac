# Sight calculation: reference cases and validation plan

## Purpose

Record independently sourced test cases for the new feature. Do not treat a test as a benchmark unless its source, inputs, expected outputs, tolerance and calculation assumptions are recorded.

## Existing repository cases that can be reused

### Case A — intercept geometry from the existing Helm Almanac guide

Source: public/guides/sight-reduction-intercept-method/index.html and docs/CALCULATIONS.md.

| Quantity | Value |
|---|---:|
| GHA | 064° 01.0′ |
| Declination | 22° 51.5′ N |
| Assumed latitude | 40° 00.0′ N |
| Assumed longitude | 016° 00.0′ E |
| LHA | 080° 01.0′ |
| Ho | 21° 42.5′ |
| Hc | approximately 21° 50.6′ |
| True azimuth | approximately 282.1° |
| Intercept | 8.1 NM away |

Acceptance tolerance must reflect rounded inputs and outputs. Use a tighter internal numerical test against direct spherical equations, then a separate display-level test against the one-decimal-minute example.

This is a repository-authored example, not a Subramaniam textbook benchmark or an independent ephemeris benchmark.

### Case B — USNO J2000 Sun and Aries coordinates

Existing automated test in tests/astronomy.test.ts.

| Input | Expected |
|---|---:|
| UTC | 2000-01-01 12:00:00 |
| Sun GHA | 359.178715° (existing 1.5′ tolerance) |
| Sun declination | 23.032432° S (existing 1.5′ tolerance) |
| Aries GHA | 280.457072° (existing 1.5′ tolerance) |

Keep the original test and add sight-reduction-specific cases rather than rewriting the baseline.

### Case C — USNO 2026 solstice altitude/azimuth

Existing automated test in tests/astronomy.test.ts.

| Input | Expected |
|---|---:|
| UTC | 2026-06-21 12:00:00 |
| Position | 00° 00′ N, 000° 00′ E |
| Sun Hc | 66.557993° |
| Sun Zn | 001.048118° |

Existing tolerance is 1.5′ for altitude and azimuth. This is a baseline check, not proof of all-body correction accuracy.

### Case D — USNO Moon coordinates

Existing automated test in tests/astronomy.test.ts.

| Input | Expected |
|---|---:|
| UTC | 2026-07-19 07:30:00 |
| Moon GHA | 229.404669° (existing 1.5′ tolerance) |
| Moon declination | 03.033258° S (existing 1.5′ tolerance) |

Moon parallax and semidiameter still require separate validation; coordinate agreement does not validate observed-altitude corrections.

### Case E — USNO planetary coordinates

Existing automated test in tests/astronomy.test.ts includes Venus, Mars, Jupiter and Saturn on 2026-06-21 12:00 UTC and Venus on 2026-10-15 06:00 UTC. Reuse these as coordinate baselines, not complete sight-correction cases.

## External reference sources

| Source | Use |
|---|---|
| USNO Celestial Navigation Data | Independent GHA, declination, Hc, Zn and correction values at selected positions/times. |
| NGA Pub. 249 | Published sight-reduction procedure and selected-star workflow. |
| NGA/Bowditch, Chapter 20 | Meridian altitude geometry and spherical navigation theory. |
| Bowditch, Chapter 19 | Worked reductions for stars, Sun, Moon and planets. |
| Nautical Almanac | Official annual correction and interpolation tables; source for correction values and almanac workflow. |
| Capt. H. Subramaniam, Practical Navigation | Primary method and teaching-sequence reference; edition-specific worked examples still need checking. |

## Test matrix for later phases

| Method | Required cases |
|---|---|
| Longitude by chronometer | Morning and afternoon branches; east/west longitude; north/south latitude; date rollover; impossible altitude/latitude/declination geometry; near-zenith singularity. |
| Meridian passage | Upper transit north/south of zenith; both hemispheres; same/contrary declination; lower transit; transit-time rollover; ambiguous latitude branches. |
| Intercept | Ho greater/equal/less than Hc; LHA near 0°/360°; east/west longitude; both hemispheres; azimuth quadrants; zenith/pole azimuth undefined; single LOP vs multi-LOP fix. |
| Ex-meridian | Before/after upper transit; north/south declination; both hemispheres; near-meridian limit; outside validity range; invalid haversine domain; lower transit if supported. |
| Reverse | Unique and dual longitude solutions; no-solution inverse trig; multiple time roots; UTC midnight rollover; exact forward/reverse round trip. |
| Corrections | Sun lower/upper limb; Moon lower/upper limb with HP/SD augmentation; star centre; positive/negative index correction; eye-height dip; manual vs computed correction provenance. |

## Textbook-specific dataset status

No exact Subramaniam worked-example values are committed in this phase because the complete authorized edition pages have not been verified. Do not invent expected values or label the repository intercept example as a textbook example.

Before locking method implementations, transcribe a small representative set of the author's numerical inputs and final answers into original test fixtures, with bibliographic edition/chapter/page references. Keep fixture data factual and concise; do not reproduce copyrighted explanatory text.

## Tolerances

- Full-precision spherical formula unit tests: typically 1e-9 to 1e-7 degrees, subject to conditioning.
- Published values rounded to 0.1′: compare at displayed precision, allowing documented rounding.
- USNO comparisons: use a tolerance justified by the service's stated model and selected body/time; do not copy the existing 1.5′ tolerance blindly into every new test.
- Moon and star tests require body-specific tolerances and documented coordinate/correction assumptions.

A passed numerical test establishes agreement for that case only. It does not establish universal navigational accuracy.


## Independently captured USNO sight-reduction fixtures

The following fixtures were captured from the US Naval Observatory's Celestial
Navigation Data service. The service reports GHA, declination, computed altitude
(Hc), azimuth (Zn), and altitude-correction components for the selected assumed
position and UT instant. They are now exercised by
`tests/usno-sight-reference.test.ts`.

### Case F — Sun, 2026-07-19 07:30:00 UT

Source: https://aa.usno.navy.mil/calculated/celnav?ID=AA&date=2026-07-19&time=07%3A30%3A00&lat=0.0000&lon=0.0000&label=reference&submit=Get+Data

Assumed position: 00°00.0′ N, 000°00.0′ E.

| Quantity | USNO value |
|---|---:|
| GHA | 290° 55.0′ |
| Declination | 20° 49.2′ N |
| Hc | 19° 29.6′ |
| Zn | 067.8° |
| Refraction | −2.8′ |
| Semidiameter | +15.7′ |
| Parallax in altitude | +0.1′ |
| Displayed correction sum | +13.1′ |

The displayed correction components total +13.0′. The 0.1′ difference from the
displayed sum is retained as a rounding note, not silently reconciled. The
predicted apparent altitude is Hc minus the displayed sum, 19°16.5′.

### Case G — Adhara, 2026-05-05 18:05:49 UT

Source: https://aa.usno.navy.mil/calculated/celnav?ID=AA&date=2026-05-05&time=18%3A05%3A49&lat=0.0000&lon=0.0000&label=reference&submit=Get+Data

Assumed position: 00°00.0′ N, 000°00.0′ E.

| Quantity | USNO value |
|---|---:|
| GHA | 030° 10.0′ |
| Declination | 29° 00.7′ S |
| Hc | 49° 07.2′ |
| Zn | 222.2° |
| Refraction | −0.9′ |
| Displayed correction sum | −0.9′ |

### Interpretation and limits

- The USNO table rounds GHA, declination and Hc to 0.1′ and Zn to 0.1°.
  Tests therefore use tolerances appropriate to those displayed precisions.
- The fixtures independently check spherical altitude, azimuth, PZX zenith
  distance and a rounded Sun correction worksheet.
- The Bennett refraction check is an approximation comparison; it does not
  make Bennett refraction equivalent to the USNO or Nautical Almanac tables.
- These snapshots do not validate lunar semidiameter augmentation, the
  longitude-by-chronometer branch selection, meridian/ex-meridian tables, or
  the date-specific star catalogue. Those remain explicit validation gaps.
- USNO reference output is an independent comparison for these cases only.
  It does not certify the application for operational navigation.

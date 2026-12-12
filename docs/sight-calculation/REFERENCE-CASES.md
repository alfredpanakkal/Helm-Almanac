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


## Independently captured reference fixtures

### Case F — USNO Sun API, 2026-07-19 07:30:00 UT1

Source: https://aa.usno.navy.mil/api/celnav?date=2026-07-19&time=07%3A30%3A00&coords=0.0000%2C0.0000

Assumed position: 00°00.0′ N, 000°00.0′ E. The official USNO API returns unrounded decimal-degree values:

| Quantity | USNO value |
|---|---:|
| GHA | 290.915854° |
| Declination | 20.820209° N |
| Hc | 19.492578° |
| Zn | 67.849100° |
| Refraction | −0.046816° |
| Semidiameter | +0.262320° |
| Parallax in altitude | +0.002266° |
| Sum | +0.217771° |

For the Sun lower-limb case, the API's correction components are applied to apparent altitude. The component sum is +0.217770° at the individual field precision shown; the API Sum field is +0.217771°. The observed-altitude test therefore compares the correction worksheet to Hc with a 0.000002° tolerance rather than incorrectly requiring the separately rounded/displayed components to be arithmetically identical.

### Case G — USNO Adhara API, 2026-05-05 18:05:49 UT1

Source: https://aa.usno.navy.mil/api/celnav?date=2026-05-05&time=18%3A05%3A49&coords=0.0000%2C0.0000

Assumed position: 00°00.0′ N, 000°00.0′ E.

| Quantity | USNO value |
|---|---:|
| GHA | 335.782637° |
| Declination | 29.007336° S |
| Hc | 52.900854° |
| Zn | 143.506115° |
| Refraction | −0.012532° |
| Semidiameter | 0° |
| Parallax in altitude | 0° |

This replaces the earlier rounded Adhara values in the previous webpage snapshot. The current API response was captured directly for the stated date, time and coordinates; tests use that response consistently for computed altitude, azimuth, PZX zenith distance and the east-of-meridian longitude branch.

### Case H — Bowditch meridian/ex-meridian worked example

Source: *The American Practical Navigator* (2024), Volume 1, Chapter 20, §2012, Example 7:
https://thenauticalalmanac.com/2024_Bowditch-_American_Practical_Navigator/Volume_1/05_Volume_1_Part_3_Celestial_Navigation/Chapter_20_Sight_Reduction.pdf

| Input/result | Published value |
|---|---:|
| DR latitude | 12°36.3′ N |
| Longitude | 033°32.0′ W |
| GHA | 036°28.5′ |
| Declination | 22°17.9′ N |
| LHA / meridian angle | 002°56.5′ / 11m 46s |
| Observed altitude Ho | 79°48.9′ |
| T-24 altitude factor | 10.6″ |
| T-25 reduction to meridian | +24.5′ |
| Meridian altitude | 80°13.4′ |
| Calculated latitude | 12°31.3′ N |

The code's analytic spherical reduction is checked against the published table result with 1.1′ tolerance. This is deliberately looser than a full-precision formula-to-formula test because the published result comes from tabulated T-24/T-25 interpolation and displayed rounding.

## Corrections, methods and limits clarified by the final audit

- The USNO Celestial Navigation service explicitly defines Ho = Ha + Sum, with Ha being Hs after instrumental and dip corrections. Its correction values are specifically intended for the assumed position; Sun/Moon corrections are for lower-limb observations, and its Moon SD field already includes augmentation. Source: https://aa.usno.navy.mil/data/celnav
- The official USNO API exposes unrounded GHA, Dec, Hc, Zn and correction components. Source: https://aa.usno.navy.mil/data/api
- The application correction engine uses a geometric Moon path from geocentric semidiameter and horizontal parallax, applying signed limb and augmentation components separately. This is not the same data-entry workflow as the Nautical Almanac table method (Moon correction M, separate L/U limb term, and the −30′ upper-limb term). Do not mix the two workflows or enter a table's combined M/L/U correction as well as geometric HP/SD inputs. The geometric Moon path remains a validation gap pending comparison to a complete independent worked example with the exact date-specific HP and SD.
- Bowditch describes the tabular ex-meridian method as T-24 altitude factor followed by T-25 correction, added near upper transit and subtracted near lower transit. The tables' limits should be respected; an approximate rule is not a substitute for the tables. Source: https://thenauticalalmanac.com/2024_Bowditch-_American_Practical_Navigator/Volume_1/05_Volume_1_Part_3_Celestial_Navigation/Chapter_20_Sight_Reduction.pdf
- Bowditch's sextant correction chapter distinguishes index correction, dip, refraction, parallax, semidiameter and lunar augmentation; it notes the correction order and sensitivity of low-altitude refraction. Source: https://thenauticalalmanac.com/2024_Bowditch-_American_Practical_Navigator/Volume_2/09_Volume_2_Calculations_For_Navigation/Chapter_6_Sextant_Altitude_Corrections.pdf
- A passed test establishes agreement only for the specified fixture and tolerance. It does not certify all bodies, atmospheric conditions, table limits, or operational navigation use.



### Case I — independent geocentric Moon range, HP and SD check

| Input/result | Reference value |
|---|---:|
| UTC | 2026-07-19 00:00:00 |
| Geocentric range | 382,219 km |
| Horizontal parallax | 3,442.1″ (57.3683′) |
| Angular diameter | 1,875.3″ |
| Semidiameter | 937.65″ (15.6275′) |

The test compares the ephemeris distance within 30 km, derived geocentric HP and spherical-radius SD within 0.01′ with this single-point reference. The UK lunar semidiameter relation is checked separately against the same HP. This is a one-epoch geometry check, not a full Moon correction-table or complete observed-altitude worked example.

Observed implementation output for this epoch: range 382,197.094 km (−21.906 km); HP 57.3721′ (+0.0038′); geocentric SD 15.6274′ (−0.0001′); UK relation SD 15.6282′ (+0.0011′). Differences are within the stated tolerances and reflect differences between ephemeris models and adopted geometric assumptions.

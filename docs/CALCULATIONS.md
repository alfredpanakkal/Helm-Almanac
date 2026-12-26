# Calculation methods and limits

The calculation code lives in `src/utils/astronomy.ts`. The compass workflows live in `src/components/CompassTab.tsx`; the bundled navigational-star values live in `src/types.ts`.

## Time input

The observer form stores a calendar date, clock time and UTC offset in hours. The application converts the entered date/time to a Julian Date, then subtracts the offset divided by 24 to obtain the UTC instant used by the ephemeris calculations:

```
JD(UTC) = JD(entered date and time) - UTC offset / 24
```

Positive offsets are east of UTC. For example, UTC+5:30 is stored as `5.5`.

The time conversion helper treats its date/time arguments as UTC fields. Callers must apply the observer offset where required; do not subtract the offset twice.

## Celestial coordinates

The application uses `astronomy-engine` for solar-system body positions and sidereal time.

For a requested time, the code obtains the geocentric vector with `GeoVector`, rotates it from the J2000 equatorial frame to the date-dependent equatorial frame, then derives right ascension and declination from the rotated vector. Greenwich Hour Angle is calculated as:

```
GHA = GHA Aries - right ascension
```

The result is normalised to the range 0° inclusive to 360° exclusive. GHA Aries comes from `SiderealTime` multiplied by 15 degrees per hour.

The Sun, Moon, Venus, Mars, Jupiter and Saturn use the astronomy library. Moon and planet magnitude/illumination values come from `Illumination`. Navigational stars use the 57-star list in the USNO *Air Almanac 2026*, plus the separately tabulated Polaris values from its 2026 Polaris table (A157). The 57-star list is stored in decimal degrees at the publication's nearest-arcminute precision; Polaris is stored to the nearest tenth of an arcminute from its separate table. `NAV_STARS_REFERENCE` records the edition and source URLs. USNO notes that stellar SHA and declination change slowly and can be treated as approximately constant within about 1.5′ in SHA and 0.9′ in declination for the reference. These are annual 2026 reference coordinates, not a date-propagated stellar ephemeris; use the applicable annual almanac for another year or the manual SHA/declination override when exact current values are required.

The Sun helper currently returns `eqOfTime: 0`. This is a placeholder, not a calculated equation of time; do not use it as a navigational correction.

## Local hour angle, altitude and azimuth

The local hour angle uses east-positive longitude:

```
LHA = normalise(GHA + longitude)
```

Altitude is calculated from latitude, declination and LHA:

```
sin(H) = sin(latitude) sin(declination)
       + cos(latitude) cos(declination) cos(LHA)
```

The code clamps the sine value to [-1, 1] before applying the inverse sine. It then derives azimuth from the spherical triangle and uses the sign of `sin(LHA)` to select the correct quadrant. Special handling keeps azimuth finite at the geographic poles and at the zenith.

## Rise, set and twilight

`calculateRiseSetTwilight` creates an `astronomy-engine` observer at zero elevation and searches for:

- Sun rise and set.
- Civil twilight at solar altitude -6°.
- Nautical twilight at solar altitude -12°.
- Moon rise and set.
- Solar meridian passage using hour angle zero.

The search starts at the UTC instant corresponding to the start of the observer's local calendar day. Returned event times are shifted back to the observer's entered UTC offset and displayed as local clock times.

The current interface does not show astronomical twilight at -18°. Events that the library cannot find, including some polar conditions, display as an em dash.

## Compass workflows

The Compass Error view has a practical Quick Compass Error calculator and two academic learning methods: Amplitude and Azimuth. The Intercept method is not part of the Compass Error workflow.

### Quick Compass Error

The quick calculator accepts a known true bearing (normally a celestial azimuth), gyro bearing, gyro heading, compass heading and magnetic variation. It calculates:

```
Gyro error = shortest signed difference (true bearing - gyro bearing)
True heading = normalise(gyro heading + gyro error)
Compass error = shortest signed difference (true heading - compass heading)
Deviation = shortest signed difference (compass error - signed magnetic variation)
```

East is positive and West is negative. Angular differences use the shortest signed difference in the range [-180°, 180°); headings are normalised to [0°, 360°). Variation is entered as a magnitude plus East/West direction. Users can enter variation directly or use the optional chart-based helper below the variation field. The helper does not calculate WMM variation.

The Nautical Almanac can transfer a computed true azimuth, body name and current observer context directly into Quick Compass Error. The navigator still enters the instrument readings. Magnetic variation is optional for gyro error, true heading and compass error; it is required only to calculate deviation.

#### Optional chart-based variation helper

The same optional helper is available below the variation input in Quick Compass Error, Amplitude and Azimuth. It is collapsed by default and does not change the existing calculation method. A navigator can enter the variation manually or expand the helper to calculate it from chart information.

```
Target variation = initial chart variation + (annual change × elapsed years)
```

The inputs are the chart reference year, initial variation in degrees and minutes with its East/West direction, annual change in minutes per year with its own East/West direction, and target year/month. The reference epoch is January of the reference year. Elapsed time is counted in calendar months, with 12 months equal to one year; 18 months therefore equals 1.5 years. East is positive and West is negative. The result is normalised to the signed ±180° range and retains fractional minutes during calculation.

Selecting **Use value** copies the calculated magnitude and direction into the existing variation field. Calculating alone does not overwrite manual input. The helper is browser-only and uses no external geomagnetic service.

### Academic methods

Amplitude and Azimuth are learning methods based on Captain H. Subramaniam's *Practical Navigation*, third edition, Chapter 14. Each result has an optional **Show detailed calculations** section. The detailed section is hidden by default and does not affect the calculated result.

#### Amplitude

The calculator uses the book's scientific-calculator formula:

```
Sin Amp = Sin dec × Sec lat
        = Sin dec / Cos lat
Amp = Sin⁻¹(Sin Amp)
```

The rising or setting event supplies the amplitude prefix (E when rising, W when setting); the declination supplies its suffix (N or S). At latitude 00°00′, amplitude equals declination in magnitude. The named amplitude is converted to true azimuth, then compared with the observed compass bearing to obtain compass error. Deviation is compass error minus signed variation.

The current form starts with declination and the observed bearing. It does not ask for chronometer time or sunrise/sunset Almanac data, so the detailed section does not claim to show LMT/GMT conversion, sunrise interpolation or hourly declination correction. The book's worked amplitude example uses Nautical Tables; the displayed calculator sequence expands the formula given in the book.

#### Azimuth

The Azimuth form follows the book's A-B-C scientific-calculator method. It accepts GHA, declination, DR latitude/longitude and observed compass bearing. Observed altitude is not required for this method.

```
LHA = GHA + longitude (East positive; West negative)
P = LHA, if LHA is 000°–180°
P = 360° − LHA, if LHA is 180°–360°

A = Tan lat / Tan P
B = Tan dec / Sin P
C = A + B (combine by the book's naming rules)
Tan Az = 1 / (C × Cos lat)
```

A is normally named opposite to latitude when LHA is between 270° and 090°, and the same as latitude in the remaining quadrant. B is named the same as declination. If A and B have the same name, add; if contrary, subtract and retain the name of the larger value. The azimuth prefix follows C; its suffix follows LHA (body West for LHA 000°–180°, East for 180°–360°). When P exceeds 90°, ignore the negative sign in A and change its name as described in the book.

The detailed view shows A, B and C to seven decimal places and the final azimuth to one decimal place, matching the book's scientific-calculator worked example. It uses the GHA and declination entered in the form; it does not show chronometer correction or Almanac interpolation.

Both methods calculate compass error from true azimuth and observed compass bearing, then calculate deviation using signed variation. East is positive and West is negative. Differences are shortest signed angular differences, so results wrap across 000°/360° rather than producing values outside the signed half-circle.

## Validation and limits

The input helpers reject coordinates outside latitude ±90° and longitude ±180°, UTC offsets outside -14 to +14 hours, invalid calendar dates and invalid clock times. Compass inputs have method-specific bounds and reject undefined or impossible geometry before showing a result.

The Accuracy view contains a small set of fixed comparison cases, including selected USNO Celestial Navigation API values. Automated tests also compare selected outputs with reference values and compare altitude/azimuth with `astronomy-engine`'s Horizon calculation. The 2026 star catalogue is checked against the published USNO annual table; it is not propagated to other years and does not include proper-motion data. These checks cover tested cases; they do not establish a universal error bound for every date, body or observation.

## Audited worked examples

The Sun-sight example in `public/guides/sun-sights/` uses the following illustrative correction values. The arithmetic is:

```
+2.0′ − 5.3′ − 1.0′ + 0.1′ + 15.8′ = +11.6′
Hs 45°12.6′ + 11.6′ = Ho 45°24.2′
```

The 5.3′ dip is rounded from `1.76 × √9 m = 5.28′`. Refraction, parallax and semidiameter are example values, not universal constants; use the applicable Nautical Almanac corrections for the actual observed altitude, date, limb and conditions.

The intercept guide's example is internally consistent with spherical sight-reduction geometry: GHA 064°01.0′, east longitude 016°00.0′, declination 22°51.5′ N and AP 40°00.0′ N give LHA 080°01.0′, Hc approximately 21°50.6′ and Zn approximately 282.1°. With Ho 21°42.5′, `Ho − Hc = −8.1′`, so the intercept is 8.1 NM away from the body's azimuth (102.1°). Values are rounded for the worked plot.

The compass guide's examples use signed variation/deviation consistently. For example, true 095°, variation 7° W and deviation 2° E give magnetic 102° and compass 100°. In the azimuth example, 253.7° true minus 250.0° compass gives 3.7° E compass error; subtracting 6° W variation (−6°) gives 9.7° E deviation. These are arithmetic examples, not observations from a specified vessel or date.

Use the app for learning and independent calculation checks. It is not a certified replacement for approved nautical publications, correction tables, bridge procedures or a second calculation method. Check the source and assumptions before relying on a result.


## Reverse sight calculation

The Sight Calculation workspace keeps forward sight reduction separate from reverse checks. Reverse checks are grouped by the sight method:

- **Meridian Passage:** derives the geometric meridian altitude from DR latitude or a manually entered known observed latitude, the ephemeris declination and upper/lower transit. It then inverts the shared altitude-correction engine to calculate the expected sextant altitude (Hs). Enter the UTC of meridian passage; the ephemeris declination is evaluated at that time.
- **Longitude by Chronometer:** solves longitude from corrected observed altitude (Ho), known latitude, GHA and declination. If the body's east/west side of the meridian is unknown, both valid longitude branches are shown.
- **Ex-Meridian:** reverses the ex-meridian geometry from meridian altitude and the supplied position/time to obtain Ho, then reverses the shared correction engine to obtain Hs.
- **Intercept:** recovers Ho from Hc and signed intercept, with positive intercept towards and negative intercept away.
- **Other reverse calculations:** retain Hc from position/time, latitude from meridian altitude, Hs from known Ho, observation time from altitude and meridian-passage time.

The optional manual-answer field compares the entered value with the calculated result. Angular differences are displayed in the relevant angular unit; Hs/Ho/Hc differences are shown in arcminutes. Longitude and latitude comparisons remain angular differences and are not presented as distance.

The inverse meridian geometry is the mathematical inverse of the existing upper/lower meridian latitude solver. A lower-transit result below the visible horizon is rejected. Correction inputs continue to use the shared US or UK workflow; automatic refraction remains an approximation unless a tabular value is supplied. Verify results against the applicable Nautical Almanac and bridge procedures.

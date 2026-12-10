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

The Sun, Moon, Venus, Mars, Jupiter and Saturn use the astronomy library. Moon and planet magnitude/illumination values come from `Illumination`. Navigational stars use the fixed SHA and declination entries in `NAV_STARS`; the star catalogue is not propagated from a live proper-motion dataset.

The Sun helper currently returns `eqOfTime: 0`. Do not describe that field as a calculated equation of time.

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

The Compass Error view provides three methods.

### Amplitude

At the horizon, the code uses:

```
sin(amplitude) = sin(declination) / cos(latitude)
```

The rising or setting event and the signs of latitude and declination determine the true bearing. The app compares that bearing with the observed bearing to obtain compass error, then subtracts signed variation to obtain deviation.

### Azimuth

The tool accepts declination, GHA and observed altitude. It calculates LHA, then derives the azimuth angle from the spherical triangle. The selected hemisphere and LHA quadrant determine the true bearing. The observed bearing and variation are then used to calculate error and deviation.

### Intercept

The tool calculates computed altitude (Hc) from latitude, declination and LHA:

```
sin(Hc) = sin(latitude) sin(declination)
        + cos(latitude) cos(declination) cos(LHA)
```

It calculates the azimuth using the same spherical relationship, then finds the intercept:

```
Intercept (nautical miles) = (Ho - Hc) × 60
```

A positive value is shown as Toward; a negative value is shown as Away. The entered observed altitude (Ho) is expected to be corrected before it is used.

## Validation and limits

The input helpers reject coordinates outside latitude ±90° and longitude ±180°, UTC offsets outside -14 to +14 hours, invalid calendar dates and invalid clock times. Compass inputs have method-specific bounds and reject undefined or impossible geometry before showing a result.

The Accuracy view contains a small set of fixed comparison cases. Automated tests also compare selected outputs with reference values and compare altitude/azimuth with `astronomy-engine`'s Horizon calculation. Those checks cover tested cases; they do not establish a universal error bound for every date, body or observation.

Use the app for learning and independent calculation checks. It is not a certified replacement for approved nautical publications, correction tables, bridge procedures or a second calculation method. Check the source and assumptions before relying on a result.

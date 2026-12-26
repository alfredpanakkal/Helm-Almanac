# Sight calculation: research and calculation specification

## Scope

Add a browser-only Sight Calculation workspace to Helm Almanac. It supports forward sight reduction and reverse problems in the same feature. Initial body scope: Sun, Moon and navigational stars; planets are included where the existing ephemeris and selected method support them.

Primary methods:
1. Longitude by chronometer (time sight).
2. Meridian passage (upper and lower transit).
3. Altitude-intercept method (Marcq St Hilaire).
4. Ex-meridian latitude.

Reverse calculations are a second mode, not a separate application or tab.

## Repository findings (12 December 2026)

- React 19, TypeScript, Vite and Bun; browser-only, local-first application.
- astronomy-engine 2.1.19 is the existing ephemeris dependency.
- src/utils/astronomy.ts already exposes Julian Date conversion, GHA Aries, Sun/Moon/planet GHA and declination, and altitude/azimuth.
- src/utils/celestialNavigation.ts already contains true amplitude, the A-B-C azimuth method, PZX zenith-distance geometry and spherical vector interpolation.
- src/components/CompassTab.tsx owns compass error, amplitude and azimuth. Sight reduction must not be added to the compass-error workflow.
- src/App.tsx lazy-loads several feature tabs. Sight Calculation should follow that pattern.
- src/types.ts already includes 'sight' in CalculationType, so local calculation-history support is anticipated.
- Bundled NAV_STARS entries now use the 2026 USNO Air Almanac star table plus its separate Polaris table. They are annual reference values, not date-propagated positions; use the applicable Nautical Almanac values or manual override for other years and date-specific precision.
- The Sun coordinate helper currently reports equation of time as a placeholder (zero). It must not be used as a meridian-passage correction.
- The date/time conversion helper expects UTC fields. Shared observer local time and UTC offset must not be mistaken for a chronometer reading.

Relevant repository documents: ../CALCULATIONS.md, ../ARCHITECTURE.md, ../TESTING.md, ../REGRESSION-CHECKLIST.md and ../FEATURE-INVENTORY.md.

## Textbook coverage

The repository's existing calculation documentation attributes the A-B-C azimuth and amplitude learning methods to Capt. H. Subramaniam's Practical Navigation, third edition, Chapter 14.

An indexed contents listing for the third edition identifies these method groupings:

| Chapter | Body | Relevant sections |
|---|---|---|
| 14 | Sun | Meridian altitude 14.1; azimuth 14.2; amplitude 14.3; longitude by chronometer 14.4; intercept 14.5; ex-meridian 14.6 |
| 15 | Stars | Meridian altitude 15.1; azimuth 15.2; longitude by chronometer 15.3; intercept 15.4; ex-meridian 15.5; Polaris 15.6 |
| 16 | Planets | Meridian altitude 16.1; azimuth 16.2; longitude by chronometer 16.3; intercept 16.4; ex-meridian 16.5 |
| 17 | Moon | Amplitude 17.1; meridian altitude 17.2; azimuth 17.3; longitude by chronometer 17.4; intercept 17.5; ex-meridian 17.6 |

Edition and contents must be confirmed against the owner's physical or licensed copy before claiming exact conformity to a particular edition. The repository's third-edition reference is the working baseline. Do not copy book prose or worked solutions into the application; implement the method and independently authored worked examples.

## Shared navigation conventions

- Angles are decimal degrees internally.
- Latitude: north positive, south negative.
- Longitude: east positive, west negative.
- GHA, LHA, SHA and azimuth are normalized to [0°, 360°).
- LHA is normalized from GHA + east-positive longitude.
- Altitude is signed, from -90° to +90°.
- Declination is signed, north positive and south negative.
- Intercept is signed in minutes of arc: positive means toward (Ho > Hc); negative means away (Ho < Hc).
- One minute of altitude difference corresponds to one nautical mile for the intercept.
- Time calculations use UTC instants. Chronometer error is explicitly signed: positive means fast, so corrected UTC = chronometer reading - error.
- Preserve full precision in calculations. Round only for display and worksheet presentation.

## Method definitions and governing equations

### 1. Longitude by chronometer

Given observed altitude Ho, signed latitude L, declination d and GHA at the corrected observation instant:

    cos(P) = (sin(Ho) - sin(L) sin(d)) / (cos(L) cos(d))

P is the smaller polar angle. The inverse cosine has two possible hour-angle branches. Resolve actual LHA using the sight's east/west geometry, body bearing/azimuth, observation time and navigator-selected branch. Do not silently choose morning or afternoon.

With east-positive longitude:

    LHA = normalize(GHA + longitude)
    longitude = wrapSigned(LHA - GHA)

Reject impossible geometry when the cosine argument is outside [-1, 1] beyond a small floating-point tolerance. Near singular denominators, return a typed calculation error or domain warning rather than NaN.

### 2. Meridian passage

At upper transit, the signed meridian geometry gives:

    Ho = 90° - |L - d|
    ZD = 90° - Ho
    L = d ± ZD

The two possible latitude branches must be resolved from the observed body's meridian bearing (north/south of the zenith), elevated pole and DR/assumed latitude. Do not use a same-name/contrary-name shortcut without checking actual geometry.

At lower transit, use the lower-meridian spherical relationship and explicitly resolve the pole/hemisphere branch. Do not reuse the upper-transit expression unchanged. Lower transit is supported only when the observation and branch are geometrically valid.

Transit time must be found for the selected body and date at observer longitude. Solar apparent noon requires correct solar transit handling; it must not use the existing zero-valued equation-of-time placeholder. Moon and planet transit times must use their own changing hour angles. Stars require date-appropriate coordinates.

### 3. Intercept method

For assumed position latitude L, east-positive longitude λ, declination d and LHA:

    LHA = normalize(GHA + λ)
    sin(Hc) = sin(L) sin(d) + cos(L) cos(d) cos(LHA)
    signed intercept minutes = (Ho - Hc) × 60

Compute azimuth with a quadrant-safe atan2 formulation, or reuse a proven existing function after independent comparison. The position-line plotting point is displaced from the assumed position by the signed intercept along the body's true azimuth; the line itself is perpendicular to that azimuth.

A single sight produces a position line, not a complete fix. A fix requires intersecting independent position lines, or a running-fix workflow with a documented course/speed/time advance.

### 4. Ex-meridian

Use the spherical triangle to reduce an ex-meridian altitude to the selected meridian. Define haversine:

    hav(x) = sin²(x / 2)

Let P be the angular distance from the selected meridian: distance from LHA 000° for upper transit, or from LHA 180° for lower transit.

For upper transit:

    hav(MZD) = hav(TZD) - hav(P) × cos(L) × cos(d)

For lower transit:

    hav(MZD) = hav(TZD) + hav(P) × cos(L) × cos(d)

Then:

    MZD = 2 asin(sqrt(hav(MZD)))
    HoMeridian = 90° - MZD
    reduction to meridian = HoMeridian - Ho = TZD - MZD

Here TZD = 90° - Ho. The upper-transit reduction is added to Ho; the lower-transit reduction is subtracted. Check the haversine domain [0, 1] and clamp only tiny floating-point overshoot.

The exact spherical relation is used by the implementation. Bowditch's conventional table workflow instead obtains an altitude factor and a correction from its ex-meridian tables; the correction is added near upper transit and subtracted near lower transit. Do not claim the code reproduces Table 24/25 interpolation.

The Subramaniam method's ex-meridian limit (EML) is a separate constraint obtained from Nautical Tables. The approximate rule is to use the meridian zenith distance (same-name latitude/declination difference, or contrary-name sum) as minutes of time, rounded to a whole minute. The application accepts an exact table limit when supplied. For lower transit it does not infer an upper-transit limit; an explicit table limit is required before treating the reduction as within limits.

The general rule of thumb is advisory only. Near-zenith sights are unreliable; the app warns when MZD is below 4°. A sight outside its configured limit is not silently accepted as a normal ex-meridian result.


## Altitude correction policy

Use a transparent, signed correction ledger. Keep instrumental/dip correction separate from astronomical corrections:

    Ha = Hs + index correction + dip correction
    Ho = Ha + refraction + parallax in altitude + semidiameter + applicable additional corrections

Each correction is stored in arcminutes with its source/method and sign. Dip is normally negative. Refraction is normally negative. Parallax in altitude is positive. Semidiameter is positive for a lower-limb observation and negative for an upper-limb observation; centre observations do not receive semidiameter correction.

Correction values are body-, altitude-, date- and sometimes condition-dependent. The Moon requires particular care with horizontal parallax and semidiameter augmentation. Do not use fixed example values as production corrections. If the app cannot compute a correction to a defensible standard, require the navigator to enter the value from the applicable Nautical Almanac and label it manual.

The USNO Celestial Navigation Data service documents its output fields (GHA, declination, Hc, Zn, refraction, semidiameter, parallax in altitude and total correction) and the relationship between apparent altitude and Ho. It assumes sea-level observations and its standard atmospheric model; it is a reference service, not a runtime dependency.

## Body-specific requirements

| Body | Ephemeris and corrections |
|---|---|
| Sun | Date/time GHA and declination; lower/upper limb; semidiameter; refraction; small parallax; correct transit time. |
| Moon | Date/time GHA and declination; limb; horizontal parallax; parallax in altitude; augmented semidiameter; refraction; interpolation at exact UTC. |
| Stars | Date-appropriate SHA/declination or apparent RA/Dec; no ordinary limb semidiameter; refraction. The 2026 USNO annual catalogue is suitable for that edition but is not date-propagated for other years. |
| Planets | Date/time coordinates; body-specific apparent/phase corrections where relevant; semidiameter/parallax only where material and supported. |

Do not claim equal accuracy across bodies until each body has its own independent validation set.

## Reverse calculation requirements

Reverse mode is a solver over the same forward calculation functions, not a second implementation of the equations. Initial supported unknowns:

- Longitude from Ho, latitude, GHA and declination.
- Expected altitude Hc from position and time.
- Observation time(s) from a target altitude and known position.
- Latitude from a valid meridian altitude.
- Ho from Hc and a signed intercept.
- Transit time for a selected body and longitude.
- Ex-meridian expected/observed altitude when remaining geometry is known.

Return all valid mathematical branches, with labels (east/west, morning/evening, rising/setting, upper/lower transit). Never silently select one solution. Time solving must bracket roots across a caller-supplied UTC window, handle date rollover and report no-solution/multiple-solution states.

## Safety and product boundaries

- All calculation runs locally in the browser; no observer position or sight data leaves the device.
- No new backend, cloud database, login, telemetry or remote ephemeris call.
- Show assumptions, corrections, source and branch choices with every result.
- A single line of position must not be presented as a fix.
- Clearly identify manual corrections and approximate star data.
- Keep the existing navigation disclaimer: this is a learning and calculation aid, not a certified replacement for approved publications, bridge procedures or independent checks.

## Research sources

1. US Naval Observatory, Celestial Navigation Data for Assumed Position and Time: https://aa.usno.navy.mil/data/celnav
2. US Naval Observatory, Celestial Navigation Resources: https://aa.usno.navy.mil/faq/celnav
3. NGA, Sight Reduction Tables for Air Navigation, Pub. 249: https://msi.nga.mil/api/publications/download?key=16694508%2FSFH00000%2FPub249Vol1.pdf&type=view
4. NGA/Bowditch, The American Practical Navigator, Chapter 20: Sight Reduction: https://thenauticalalmanac.com/2024_Bowditch-_American_Practical_Navigator/Volume_1/05_Volume_1_Part_3_Celestial_Navigation/Chapter_20_Sight_Reduction.pdf
5. Bowditch, Chapter 19: Sight Reductions: https://thenauticalalmanac.com/2019_Bowditch-_American_Practical_Navigator/Volume_1/05-%20Part%203-%20Celestial%20Navigation/Chapter%2019-%20Sight%20Reductions.pdf
6. Richard D. Fay, Graphical Method for Reducing Latitude Sights to Meridian: https://www.usni.org/magazines/proceedings/1920/december/graphical-method-reducing-latitude-sights-meridian
7. Capt. H. Subramaniam, Practical Navigation, Nutshell Series Book 1. Repository precedent cites the third edition, Chapter 14 for amplitude and azimuth; an indexed contents listing indicates the Sun, stars, planets and Moon method chapters described above. Edition-specific pages remain to be checked against an authorized copy.
8. Existing Helm Almanac worked guides: [Intercept method](../../public/guides/sight-reduction-intercept-method/index.html) and [Sun sights](../../public/guides/sun-sights/index.html).


## Phase 2 correction-engine implementation

The shared engine is implemented in src/utils/sightCalculations/altitudeCorrections.ts.

- Dip uses the standard marine approximation: negative 1.76 × square root of height of eye in metres.
- Refraction uses Bennett's apparent-altitude formula, scaled by pressure and temperature: R = cot(Ha + 7.31 / (Ha + 4.4)) arcminutes, multiplied by (P / 1010) × (283 / (273 + T)). The engine applies this magnitude as a negative correction.
- Parallax in altitude is calculated from horizontal parallax: sin(PA) = sin(HP) × cos(Ha). Moon sights require horizontal parallax or a directly supplied parallax-in-altitude correction.
- Semidiameter is a supplied Nautical Almanac/manual magnitude. Lower limb is added; upper limb is subtracted. Moon manual semidiameter without an augmentation note produces a warning.
- A supplied Nautical Almanac correction is kept distinct from an empirical calculation. Bennett refraction is always labelled approximate and emits a warning.
- If pressure or temperature is omitted, the engine uses 1010 hPa and 10°C and identifies the default in its warning.

Reference for Bennett's apparent-altitude formula and pressure/temperature scaling: Jean Meeus, Astronomical Algorithms, Chapter 16 (formula 16.3), and the British Astronomical Association's summary: https://britastro.org/2019/atmospheric-refraction. The USNO Celestial Navigation Data page remains the reference for Nautical Almanac-style correction output: https://aa.usno.navy.mil/data/celnav.

This approximation is a calculation aid, not a replacement for the correction values in the applicable Nautical Almanac, particularly at low altitude or in unusual atmospheric conditions.


## Phase 3 implementation: meridian passage and ex-meridian

Implemented in src/utils/sightCalculations/meridianPassage.ts and exMeridian.ts.

- Meridian latitude solves upper and lower transit branches with signed latitude/declination and north/south-of-zenith branch selection. The two branches remain visible when the input does not resolve them.
- Body transit time uses Astronomy Engine's hour-angle search at the actual observer latitude and longitude. Star transit solves GHA Aries + SHA + east-positive longitude = 360°. 2026 annual-catalogue SHA is marked as an annual reference; Nautical Almanac SHA retains its input provenance.
- Ex-meridian reduction uses the upper/lower spherical haversine relationships and returns the signed correction, meridian altitude, latitude branch, azimuth and perpendicular position-line direction.
- An exact Nautical Tables EML can be supplied. If absent, upper transit uses only the approximate Subramaniam rule; lower-transit limit is explicitly unverified and cannot be treated as within limit.
- This is not a reproduction of the book's Table 24/25 altitude-factor interpolation. The numerical geometry is solved directly and the distinction is visible in the result.

References: Bowditch Chapter 20, Sections 2012–2013 (meridian altitude, reduction to meridian, transit time and star transit); Capt. H. Subramaniam, Practical Navigation, ex-meridian method and EML; MarineWise's explanation of the general limit and near-zenith caution.


## Phase 4 implementation: longitude by chronometer

Implemented in src/utils/sightCalculations/longitudeByChron.ts.

Given corrected observed altitude Ho, signed latitude L, declination d and GHA:

    cos(P) = (sin(Ho) - sin(L) sin(d)) / (cos(L) cos(d))
    LHA candidates = P and 360° - P
    east-positive longitude = wrapSigned(LHA - GHA)

The observed body side of the meridian selects the branch: east of the meridian uses the 360° - P branch; west uses P. If the side is unknown, both valid longitudes are returned and the result is explicitly ambiguous.

The method reuses the existing altitude/azimuth engine to calculate azimuth and the perpendicular position-line direction. The result is a longitude solution from a single time sight, not a complete position fix.


## Phase 5 implementation: intercept method

Implemented in src/utils/sightCalculations/interceptMethod.ts.

    sin(Hc) = sin(L) sin(d) + cos(L) cos(d) cos(LHA)
    interceptMinutes = (Ho - Hc) × 60
    interceptNm = interceptMinutes

Positive intercept is towards; negative is away. Zn is obtained from the shared altitude/azimuth engine. The position line is perpendicular to Zn.

The intercept point is displaced from the DR position along Zn for a towards intercept, or the reciprocal bearing for an away intercept. Great-circle destination calculations use a nautical-mile angular radius so 60 NM corresponds to one degree of equatorial arc. The displayed short position-line segment is a local tangent approximation, not a full small-circle construction.

Large intercepts, low-altitude sights and undefined azimuths produce explicit warnings. Multiple-sight fixes are not part of this calculation module; they are a later workspace feature.


## Phase 6 implementation: reverse calculations

Implemented in src/utils/sightCalculations/reverseCalculations.ts.

- Expected altitude, longitude, meridian latitude and meridian passage reuse the forward calculation modules.
- Reverse intercept calculates Ho = Hc + signed intercept / 60.
- Reverse sextant reading numerically inverts the shared Hs→Ho correction engine, preserving dip, refraction, parallax, semidiameter and supplied correction provenance.
- Reverse ex-meridian inverts the upper/lower haversine equation and returns corrected observed altitude Ho.
- Reverse time scans a UTC day using the local astronomy engine, brackets all altitude crossings, refines them by bisection and checks local extrema for tangent or closely spaced rising/setting solutions.
- All valid time solutions are returned. The solver does not silently choose morning or evening.
- Star time solutions require SHA and declination. 2026 annual-catalogue SHA produces an annual-reference warning.

Reverse time accepts corrected altitude (Ho), not raw sextant altitude (Hs). Sextant corrections must be applied first using the shared correction engine.


## Phase 7 interface and operating notes

The workspace is integrated as a lazy-loaded Sight Calculation tab in the main application.

- Forward reduction exposes Longitude by Chronometer, Meridian Passage, Ex-Meridian and Intercept.
- Reverse mode exposes expected altitude, longitude, latitude, reverse intercept, reverse sextant reading, reverse ex-meridian altitude, observation time and meridian passage time.
- The observation clock is entered as UTC. Positive chronometer error is treated as fast and subtracted from the reading.
- Moon limb sights use geocentric semidiameter input; the engine calculates topocentric augmentation automatically from HP and Ha.
- DR latitude and longitude come from the existing observer controls.
- Sun/Moon limb sights require user-supplied semidiameter. Moon sights require horizontal parallax. Parallax can also be supplied for Sun and planets.
- Star SHA and declination can be entered from the Nautical Almanac. If both overrides are blank, the 2026 USNO annual catalogue is used and the result is marked as an annual reference.
- Results expose the altitude correction ledger, calculation rows, warnings, a two-view PZX/position-line schematic and local save to the existing sight history.
- The calculation engines perform no external network requests. The lazy-loaded interface code is cached by the existing service worker after the tab is visited.

The PZX display is a two-dimensional teaching schematic, not a navigational plotting chart or a 3D spherical model. The user must verify all results against the applicable Nautical Almanac, tables and vessel procedures.

## Open research items before formula implementation

- Confirm the exact edition in use and verify worked examples for Sections 14.4–14.6, 15.3–15.5, 16.3–16.5 and 17.4–17.6.
- Confirm the book's correction-table conventions and its treatment of Moon HP/SD, upper/lower limbs and ex-meridian limits.
- Select a date-specific navigational-star catalogue with epoch, proper motion and coordinate frame metadata.
- Establish whether the astronomy library's current apparent/geocentric outputs meet the target tolerance for each body; do not infer this from existing broad sanity tests.
- Establish precision/rounding targets from independent reference cases, not UI convenience.

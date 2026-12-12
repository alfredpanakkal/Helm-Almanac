# Sight calculation: shared data contracts

This document defines interfaces to implement in later phases. It is a design contract, not production TypeScript yet. Keep implementation aligned with existing Helm Almanac types and validation utilities; do not duplicate existing observer or storage models.

## Units and sign conventions

- Angular inputs/outputs: decimal degrees unless a field explicitly says arcminutes or seconds.
- Altitude corrections and intercept: arcminutes.
- Distance: nautical miles.
- Height of eye: metres internally.
- Pressure: hPa; temperature: °C.
- UTC instants: ISO 8601 with an explicit Z suffix.
- Latitude: north positive; longitude: east positive.
- Declination: north positive; azimuth clockwise from true north.
- Intercept: positive towards, negative away.
- Chronometer error: positive when fast, negative when slow. Corrected UTC = indicated chronometer UTC - error.

Never encode a hemisphere only in a formatted string. Keep signed numeric values until display.

## Core domain types

    type SightMethod =
      | 'longitude-by-chronometer'
      | 'meridian-passage'
      | 'intercept'
      | 'ex-meridian';

    type SightMode = 'forward' | 'reverse';
    type CelestialBodyKind = 'sun' | 'moon' | 'star' | 'planet';
    type Limb = 'lower' | 'upper' | 'center' | 'not-applicable';
    type Transit = 'upper' | 'lower';
    type InterceptDirection = 'toward' | 'away';

## Observation and time

    interface UtcObservationTime {
      /** Corrected UTC instant after chronometer correction. */
      utc: string;
      source: 'direct-utc' | 'chronometer';
      /** Original chronometer indication, when source is chronometer. */
      /** Chronometer display, entered as its GMT/UTC date and time. */
      chronometerReadingUtc?: string;
      /** Signed seconds: positive = chronometer fast. */
      chronometerErrorSeconds?: number;
    }

    interface SightObserver {
      latitude: number;  // signed decimal degrees
      longitude: number; // east positive, signed decimal degrees
    }

    interface SuppliedAltitudeCorrection {
      valueMinutes: number; // signed arcminutes
      source: 'nautical-almanac' | 'manual';
      note?: string;
    }

    interface SuppliedSemidiameter {
      magnitudeMinutes: number; // unsigned arcminutes; limb applies the sign
      source: 'nautical-almanac' | 'manual';
      note?: string;
    }

    interface AdditionalAltitudeCorrection extends SuppliedAltitudeCorrection {
      label: string;
    }

    interface SextantObservation {
      body: CelestialBodyKind;
      hsDegrees: number;
      indexCorrectionMinutes: number;
      heightOfEyeMeters: number;
      limb: Limb;
      pressureHpa?: number;
      temperatureCelsius?: number;
      horizontalParallaxMinutes?: number;
      horizontalParallaxSource?: 'nautical-almanac' | 'manual';
      refractionCorrection?: SuppliedAltitudeCorrection;
      parallaxCorrection?: SuppliedAltitudeCorrection;
      semidiameter?: SuppliedSemidiameter;
      additionalCorrections?: AdditionalAltitudeCorrection[];
    }

Time parsing and chronometer correction must validate calendar rollover. Never apply the observer's display UTC offset to a time that is already UTC. The current shared observer time is local-clock plus offset; the sight form must explicitly identify whether entered time is UTC or chronometer time.

## Celestial coordinates

    interface CelestialCoordinates {
      body: CelestialBodyKind;
      bodyId: string;
      ghaDegrees: number;
      declinationDegrees: number; // north positive
      ghaAriesDegrees?: number;
      shaDegrees?: number;
      coordinateEpoch?: string;
      coordinateType: 'apparent-of-date' | 'mean-of-date' | 'catalogue-epoch';
      precision: 'navigational' | 'approximate';
      source: 'astronomy-engine' | 'star-catalogue' | 'manual-reference';
    }

Do not populate coordinateEpoch with an assumed value for the existing rounded star catalogue. A catalogue entry without epoch/propagation metadata must be marked approximate and blocked from a precision result or explicitly opted into as a teaching-only result.

## Correction ledger

    type CorrectionKind =
      | 'index'
      | 'dip'
      | 'refraction'
      | 'parallax'
      | 'semidiameter'
      | 'additional';

    interface AltitudeCorrection {
      kind: CorrectionKind;
      valueMinutes: number; // signed correction
      source: 'computed' | 'nautical-almanac' | 'manual';
      note?: string;
    }

    interface AltitudeCorrectionWarning {
      code: string;
      severity: 'warning';
      message: string;
    }

    interface CorrectedAltitude {
      hsDegrees: number;
      haDegrees: number;
      hoDegrees: number;
      corrections: AltitudeCorrection[];
      totalCorrectionMinutes: number;
      warnings: AltitudeCorrectionWarning[];
    }

The ledger preserves sequence: Hs to apparent altitude (Ha) using index and dip; Ha to observed altitude (Ho) using refraction, parallax, semidiameter and applicable additional corrections. Correction source and sign must be visible in the worksheet.

## Assumed position and computed sight

    interface AssumedPosition {
      latitude: number;
      longitude: number;
    }

    interface ComputedSight {
      ghaDegrees: number;
      declinationDegrees: number;
      lhaDegrees: number;
      computedAltitudeDegrees: number;
      azimuthDegrees: number | null;
    }

## Result and ambiguity model

    interface CalculationWarning {
      code: string;
      severity: 'info' | 'warning' | 'error';
      message: string;
    }

    interface SightCalculationStep {
      label: string;
      formula?: string;
      values: Record<string, number | string | null>;
      result: number | string | null;
      unit?: 'degrees' | 'arcminutes' | 'nautical-miles' | 'seconds' | 'text';
    }

    interface SightSolution {
      id: string;
      method: SightMethod;
      mode: SightMode;
      /** Coordinates known or used by this method; meridian latitude may have no longitude solution. */
      position?: Partial<AssumedPosition>;
      observationTimeUtc?: string;
      observedAltitudeDegrees?: number;
      computedAltitudeDegrees?: number;
      azimuthDegrees?: number | null;
      interceptMinutes?: number;
      interceptNauticalMiles?: number;
      interceptDirection?: InterceptDirection;
      calculatedLatitude?: number;
      calculatedLongitude?: number;
      branchLabel: string;
      steps: SightCalculationStep[];
      warnings: CalculationWarning[];
    }

    interface ReverseSolutionSet {
      status: 'unique' | 'multiple' | 'none' | 'invalid-input';
      solutions: SightSolution[];
      warnings: CalculationWarning[];
    }

Reverse solvers return ReverseSolutionSet. A single optional solution field is insufficient because inverse trigonometry and time search can have multiple valid branches.

## Method function boundaries

Later phases should implement pure calculation functions with no React, storage, DOM, network or UI dependencies:

- correctSextantAltitude(input): CorrectedAltitude
- calculateComputedSight(position, coordinates): ComputedSight
- solveLongitudeByChronometer(input): SightSolution[]
- solveMeridianPassage(input): SightSolution[]
- solveIntercept(input): SightSolution
- solveExMeridian(input): SightSolution[]
- solveReverseSight(input): ReverseSolutionSet

Function names may change to match repository naming, but preserve separation of concerns and typed branch results.


## Implemented Phase 2 correction types

The production TypeScript definitions are in src/utils/sightCalculations/types.ts. The correction engine accepts signed index correction and supplied manual/Nautical Almanac values, plus optional pressure, temperature and horizontal parallax.

- Horizontal parallax input requires provenance (manual or Nautical Almanac).
- Direct parallax-in-altitude correction and horizontal parallax cannot both be supplied.
- Moon sights require horizontal parallax and geocentric semidiameter for lower/upper limb observations. The correction engine calculates topocentric semidiameter augmentation from horizontal parallax and apparent altitude, then applies it with the selected limb sign.
- Moon semidiameter is an unsigned magnitude; the selected limb applies its sign.
- Star sights cannot accept parallax or semidiameter.
- Bennett refraction is marked computed/approximate; manually supplied or Nautical Almanac refraction retains its source.
- The engine returns a signed correction ledger and warnings, including missing atmospheric defaults and omitted solar-system parallax.

The executable result includes Ha and Ho separately. This is necessary because refraction, parallax and lunar semidiameter augmentation are calculated from apparent altitude Ha, not from Hs.


## Phase 3 method contracts

The executable implementations are src/utils/sightCalculations/meridianPassage.ts and exMeridian.ts.

    interface MeridianLatitudeInput {
      transit: 'upper' | 'lower';
      observedAltitudeDegrees: number;
      declinationDegrees: number;
      bodyBearing?: 'north' | 'south';
      estimatedLatitudeDegrees?: number;
    }

    interface ExMeridianInput {
      observedAltitudeDegrees: number;
      estimatedLatitudeDegrees: number;
      longitudeDegrees: number;
      ghaDegrees: number;
      declinationDegrees: number;
      transit: 'upper' | 'lower';
      bodyBearing?: 'north' | 'south';
      exMeridianLimitMinutes?: number;
    }

- Meridian latitude returns every valid branch, a selected latitude only when the branch is resolved, and warnings when ambiguity remains. If DR latitude chooses the nearest branch, that assumption is explicitly warned.
- Body transit uses both observer latitude and longitude. Star transit uses date-appropriate GHA Aries and supplied SHA; rounded catalogue SHA is marked approximate. Body transit returns the next event after 00:00 UTC and flags an adjacent-date result.
- Ex-meridian returns signed reduction, meridian altitude, LHA, azimuth, position-line bearing and latitude branches.
- Ex-meridian observed sextant altitude must be at or above the horizon. An exact EML from Nautical Tables overrides the approximate upper-transit rule based on the DR latitude/declination difference. Lower-transit EML is unverified unless the exact table limit is supplied.


## Phase 4 method contract

The longitude-by-chronometer solver is implemented in src/utils/sightCalculations/longitudeByChron.ts.

    interface LongitudeByChronInput {
      observedAltitudeDegrees: number;
      latitudeDegrees: number;
      ghaDegrees: number;
      declinationDegrees: number;
      bodyMeridianSide?: 'east' | 'west';
    }

The result contains the polar angle, all valid LHA/longitude branches, longitude hemisphere, computed altitude, azimuth, position-line bearing and warnings. If the body side of the meridian is unknown, both branches are returned; do not silently choose one.


## Phase 5 method contract

The intercept engine is implemented in src/utils/sightCalculations/interceptMethod.ts.

    interface InterceptMethodInput {
      observedAltitudeDegrees: number;
      ghaDegrees: number;
      declinationDegrees: number;
      estimatedLatitudeDegrees: number;
      estimatedLongitudeDegrees: number;
      lineHalfLengthNm?: number;
    }

The result includes Hc, LHA, Zn, signed intercept, towards/away, intercept point, position-line bearing/orientation, short segment endpoints and warnings. Position-line coordinates are explicitly marked as a local tangent approximation.


## Phase 6 reverse contracts

Reverse methods are implemented in src/utils/sightCalculations/reverseCalculations.ts.

- reverseExpectedAltitude accepts GHA, declination and position and returns Hc, azimuth and LHA.
- reverseAltitudeFromIntercept accepts Hc and a signed intercept and returns Ho.
- reverseSextantReading accepts the forward correction inputs (excluding Hs) plus target Ho and returns the matching Hs and full correction ledger.
- reverseObservedAltitudeFromExMeridian inverts the upper/lower ex-meridian reduction.
- reverseObservationTimeFromAltitude accepts a UTC date, body, corrected target altitude and position. It returns every rising, setting or tangent solution.
- reverseMeridianPassageTime delegates to the body ephemeris or star GHA Aries/SHA transit engine.

Reverse time input is corrected Ho, not raw Hs. Apply the shared sextant correction engine before using the result.

## Validation rules

- Reject non-finite values.
- Latitude must be within [-90°, +90°]; longitude input within [-180°, +180°] or explicitly normalized at a documented boundary.
- Declination and altitude must be within [-90°, +90°].
- Hs, Ha and Ho must be within physically meaningful altitude bounds; correction totals must not silently produce an impossible altitude.
- Index correction, chronometer error, eye height and atmospheric inputs must be finite and bounded.
- Reject impossible inverse-trigonometric geometry beyond floating-point tolerance; clamp only tiny numerical overshoot.
- Do not calculate a unique azimuth at the zenith/nadir or geographic poles; return null plus an explanatory warning.
- Do not present a single intercept line as a position fix.
- Do not return a unique reverse solution when more than one branch is valid.
- All dates and UTC instants must be strictly validated, including midnight rollover.

## Local-first integration

- Reuse existing ObserverPosition for default DR/observer values, but copy selected values into a sight record at calculation time so later observer changes do not rewrite historical results.
- Reuse CalculationType = 'sight' for history/backup compatibility.
- Do not introduce a new storage key until existing localStore and backup schemas have been reviewed. Save only user-requested records.
- Lazy-load the new feature tab from src/App.tsx.
- Keep the calculation engine independent of React and storage so it remains testable and usable offline.

## Acceptance criteria for later phases

1. Every forward method exposes intermediate values and a calculation worksheet.
2. Every reverse method returns all valid branches or an explicit no-solution result.
3. Every correction has a signed value, source and explanation.
4. No remote service is required at runtime.
5. The result is deterministic for the same inputs and ephemeris version.
6. Independent reference cases cover both hemispheres, date rollover, LHA wrap, near-meridian geometry and invalid domains.

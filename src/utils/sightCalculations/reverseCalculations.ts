import {
  getAltAz,
  getGHAAries,
  getMoonCoordinates,
  getPlanetCoordinates,
  getSunCoordinates,
  norm360,
} from '../astronomy';
import { isValidDateString, isValidObserverCoordinates } from '../inputValidation';
import { solveLongitudeByChronometer, LongitudeByChronResult, LongitudeByChronInput } from './longitudeByChron';
import {
  calculateMeridianLatitude,
  findBodyMeridianPassageUtc,
  findStarMeridianPassageUtc,
  MeridianLatitudeInput,
  MeridianLatitudeResult,
  MeridianBody,
  MeridianTransitTimeResult,
  StarTransitTimeInput,
  StarTransitTimeResult,
} from './meridianPassage';
import { MeridianTransit } from './meridianPassage';
import { correctSextantAltitude } from './altitudeCorrections';
import { CorrectSextantAltitudeInput, CorrectedSextantAltitude } from './types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const DAY_MS = 86400000;
const JULIAN_UNIX_EPOCH = 2440587.5;
const ROOT_TIME_TOLERANCE_MS = 100;
const ROOT_ALTITUDE_TOLERANCE_DEGREES = 1e-7;
const TANGENT_ALTITUDE_TOLERANCE_DEGREES = 1e-4;

export type ReverseEphemerisBody =
  | 'sun'
  | 'moon'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'star';


export type ReverseSextantReadingInput =
  Omit<CorrectSextantAltitudeInput, 'hsDegrees'> & {
    targetHoDegrees: number;
  };

export interface ReverseSextantReadingResult {
  hsDegrees: number;
  corrected: CorrectedSextantAltitude;
}

/**
 * Solves backwards for Hs by inverting the shared Hs→Ho correction engine.
 * This keeps dip, refraction, parallax, semidiameter and manual corrections
 * consistent with the forward calculation.
 */
export function reverseSextantReading(
  input: ReverseSextantReadingInput,
): ReverseSextantReadingResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Reverse sextant-reading input is required.');
  }
  validateAngularValue('Target observed altitude', input.targetHoDegrees, 0, 90);

  const { targetHoDegrees, ...correctionInput } = input;
  const evaluate = (hsDegrees: number): CorrectedSextantAltitude | null => {
    try {
      return correctSextantAltitude({ ...correctionInput, hsDegrees });
    } catch (error) {
      if (error instanceof RangeError) return null;
      throw error;
    }
  };

  const scanStepDegrees = 0.25;
  let previous: { hsDegrees: number; difference: number } | null = null;
  let low = 0;
  let high = 0;
  let lowDifference = 0;
  let bracketFound = false;

  for (let hs = 0; hs <= 90; hs += scanStepDegrees) {
    const corrected = evaluate(hs);
    if (!corrected) continue;
    const difference = corrected.hoDegrees - targetHoDegrees;

    if (Math.abs(difference) < 1e-9) {
      return { hsDegrees: hs, corrected };
    }
    if (previous && previous.difference * difference < 0) {
      low = previous.hsDegrees;
      high = hs;
      lowDifference = previous.difference;
      bracketFound = true;
      break;
    }
    previous = { hsDegrees: hs, difference };
  }

  if (!bracketFound) {
    throw new RangeError('No valid sextant altitude produces the requested observed altitude with these corrections.');
  }

  let correctedAtSolution: CorrectedSextantAltitude | null = null;
  let exactSolutionHs: number | null = null;
  for (let iteration = 0; iteration < 60 && high - low > 1e-9; iteration += 1) {
    const middle = (low + high) / 2;
    const corrected = evaluate(middle);
    if (!corrected) {
      throw new RangeError('Reverse sextant calculation left the valid correction domain.');
    }
    const difference = corrected.hoDegrees - targetHoDegrees;
    correctedAtSolution = corrected;

    if (Math.abs(difference) < 1e-9) {
      exactSolutionHs = middle;
      break;
    }
    if (lowDifference * difference <= 0) {
      high = middle;
    } else {
      low = middle;
      lowDifference = difference;
    }
  }

  const hsDegrees = exactSolutionHs ?? (low + high) / 2;
  correctedAtSolution = evaluate(hsDegrees) ?? correctedAtSolution;
  if (!correctedAtSolution) {
    throw new RangeError('Could not resolve a valid sextant reading.');
  }

  return { hsDegrees, corrected: correctedAtSolution };
}

export interface ReverseExpectedAltitudeInput {
  ghaDegrees: number;
  declinationDegrees: number;
  latitudeDegrees: number;
  longitudeDegrees: number;
}

export interface ReverseExpectedAltitudeResult {
  altitudeDegrees: number;
  azimuthDegrees: number | null;
  lhaDegrees: number;
}

export interface ReverseAltitudeFromInterceptInput {
  computedAltitudeDegrees: number;
  /** Signed intercept in nautical miles: positive towards, negative away. */
  interceptNm: number;
}

export interface ReverseAltitudeFromInterceptResult {
  observedAltitudeDegrees: number;
}

export interface ReverseExMeridianInput {
  meridianAltitudeDegrees: number;
  estimatedLatitudeDegrees: number;
  longitudeDegrees: number;
  ghaDegrees: number;
  declinationDegrees: number;
  transit: MeridianTransit;
}

export interface ReverseExMeridianResult {
  observedAltitudeDegrees: number;
  lhaDegrees: number;
  polarAngleDegrees: number;
}

export interface ReverseTimeInput {
  dateUtc: string;
  body: ReverseEphemerisBody;
  targetAltitudeDegrees: number;
  latitudeDegrees: number;
  longitudeDegrees: number;
  /** Required for stars. */
  shaDegrees?: number;
  /** Required for stars. */
  declinationDegrees?: number;
  shaSource?: 'nautical-almanac' | 'rounded-catalogue';
  scanStepMinutes?: number;
}

export interface ReverseTimeSolution {
  utc: string;
  altitudeDegrees: number;
  direction: 'rising' | 'setting' | 'tangent';
}

export interface ReverseTimeWarning {
  code: string;
  severity: 'warning';
  message: string;
}

export interface ReverseTimeResult {
  requestedUtcDate: string;
  solutions: ReverseTimeSolution[];
  warnings: ReverseTimeWarning[];
}

export type ReverseMeridianPassageInput =
  | {
      kind: 'body';
      body: MeridianBody;
      dateUtc: string;
      latitudeDegrees: number;
      longitudeDegrees: number;
    }
  | {
      kind: 'star';
      dateUtc: string;
      longitudeDegrees: number;
      shaDegrees: number;
      shaSource: 'nautical-almanac' | 'rounded-catalogue';
    };

export type ReverseMeridianPassageResult =
  | MeridianTransitTimeResult
  | StarTransitTimeResult;

function haversineDegrees(angleDegrees: number): number {
  const sine = Math.sin((angleDegrees * DEG_TO_RAD) / 2);
  return sine * sine;
}

function validateAngularValue(name: string, value: number, minimum: number, maximum: number): void {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new RangeError(name + ' must be between ' + minimum + '° and ' + maximum + '°.');
  }
}

export function reverseExpectedAltitude(
  input: ReverseExpectedAltitudeInput,
): ReverseExpectedAltitudeResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Reverse expected-altitude input is required.');
  }
  validateAngularValue('GHA', input.ghaDegrees, 0, 360);
  validateAngularValue('Declination', input.declinationDegrees, -90, 90);
  if (!isValidObserverCoordinates(input.latitudeDegrees, input.longitudeDegrees)) {
    throw new RangeError('Latitude and longitude must be valid geographic coordinates.');
  }

  const result = getAltAz(
    input.ghaDegrees,
    input.declinationDegrees,
    input.latitudeDegrees,
    input.longitudeDegrees,
  );
  return {
    altitudeDegrees: result.alt,
    azimuthDegrees: result.az,
    lhaDegrees: result.lha,
  };
}

export function reverseLongitudeByChronometer(
  input: LongitudeByChronInput,
): LongitudeByChronResult {
  return solveLongitudeByChronometer(input);
}

export function reverseLatitudeFromMeridian(
  input: MeridianLatitudeInput,
): MeridianLatitudeResult {
  return calculateMeridianLatitude(input);
}

export function reverseAltitudeFromIntercept(
  input: ReverseAltitudeFromInterceptInput,
): ReverseAltitudeFromInterceptResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Reverse intercept input is required.');
  }
  validateAngularValue('Computed altitude', input.computedAltitudeDegrees, -90, 90);
  if (!Number.isFinite(input.interceptNm) || input.interceptNm < -10800 || input.interceptNm > 10800) {
    throw new RangeError('Signed intercept must be between −10800 and +10800 nautical miles.');
  }

  const observedAltitudeDegrees = input.computedAltitudeDegrees + input.interceptNm / 60;
  if (observedAltitudeDegrees < 0 || observedAltitudeDegrees > 90) {
    throw new RangeError('Reverse intercept produces an observed altitude outside 0°–90°.');
  }
  return { observedAltitudeDegrees };
}

/** Inverts the upper/lower ex-meridian haversine relationship. */
export function reverseObservedAltitudeFromExMeridian(
  input: ReverseExMeridianInput,
): ReverseExMeridianResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Reverse ex-meridian input is required.');
  }
  if (input.transit !== 'upper' && input.transit !== 'lower') {
    throw new RangeError('Transit must be upper or lower.');
  }
  validateAngularValue('Meridian altitude', input.meridianAltitudeDegrees, -90, 90);
  validateAngularValue('Declination', input.declinationDegrees, -90, 90);
  if (!isValidObserverCoordinates(input.estimatedLatitudeDegrees, input.longitudeDegrees)) {
    throw new RangeError('Estimated latitude and longitude must be valid geographic coordinates.');
  }
  validateAngularValue('GHA', input.ghaDegrees, 0, 360);

  const lhaDegrees = norm360(input.ghaDegrees + input.longitudeDegrees);
  const polarAngleDegrees = input.transit === 'upper'
    ? Math.min(lhaDegrees, 360 - lhaDegrees)
    : Math.abs(180 - lhaDegrees);
  const meridianZenithDistance = 90 - input.meridianAltitudeDegrees;
  const havMeridianZenithDistance = haversineDegrees(meridianZenithDistance);
  const havPolarAngle = haversineDegrees(polarAngleDegrees);
  const geometryFactor =
    Math.cos(input.estimatedLatitudeDegrees * DEG_TO_RAD) *
    Math.cos(input.declinationDegrees * DEG_TO_RAD);

  const havTrueZenithDistance = havMeridianZenithDistance +
    (input.transit === 'upper' ? 1 : -1) * havPolarAngle * geometryFactor;
  const tolerance = 1e-12;
  if (!Number.isFinite(havTrueZenithDistance) ||
      havTrueZenithDistance < -tolerance ||
      havTrueZenithDistance > 1 + tolerance) {
    throw new RangeError('Reverse ex-meridian geometry is outside the valid spherical-triangle domain.');
  }

  const safeHaversine = Math.max(0, Math.min(1, havTrueZenithDistance));
  const trueZenithDistance =
    2 * Math.asin(Math.sqrt(safeHaversine)) * RAD_TO_DEG;
  const observedAltitudeDegrees = 90 - trueZenithDistance;

  if (observedAltitudeDegrees < 0 || observedAltitudeDegrees > 90) {
    throw new RangeError('Reverse ex-meridian result is below the horizon or above the zenith.');
  }

  return {
    observedAltitudeDegrees,
    lhaDegrees,
    polarAngleDegrees,
  };
}

function getBodyCoordinates(
  body: ReverseEphemerisBody,
  julianDate: number,
  input: ReverseTimeInput,
): { gha: number; dec: number } {
  if (body === 'sun') return getSunCoordinates(julianDate);
  if (body === 'moon') return getMoonCoordinates(julianDate);
  if (body === 'venus' || body === 'mars' || body === 'jupiter' || body === 'saturn') {
    return getPlanetCoordinates(body, julianDate);
  }
  return {
    gha: norm360(getGHAAries(julianDate) + input.shaDegrees!),
    dec: input.declinationDegrees!,
  };
}

function altitudeAt(
  utcMilliseconds: number,
  input: ReverseTimeInput,
): number {
  const julianDate = utcMilliseconds / DAY_MS + JULIAN_UNIX_EPOCH;
  const coordinates = getBodyCoordinates(input.body, julianDate, input);
  return getAltAz(
    coordinates.gha,
    coordinates.dec,
    input.latitudeDegrees,
    input.longitudeDegrees,
  ).alt;
}

function bisectAltitudeRoot(
  lowMs: number,
  highMs: number,
  lowValue: number,
  input: ReverseTimeInput,
): number {
  let low = lowMs;
  let high = highMs;
  let fLow = lowValue;

  for (let iteration = 0; iteration < 60 && high - low > ROOT_TIME_TOLERANCE_MS; iteration += 1) {
    const middle = (low + high) / 2;
    const fMiddle = altitudeAt(middle, input) - input.targetAltitudeDegrees;
    if (Math.abs(fMiddle) < ROOT_ALTITUDE_TOLERANCE_DEGREES) return middle;

    if ((fLow <= 0 && fMiddle >= 0) || (fLow >= 0 && fMiddle <= 0)) {
      high = middle;
    } else {
      low = middle;
      fLow = fMiddle;
    }
  }
  return (low + high) / 2;
}

function refineAltitudeExtremum(
  startMs: number,
  endMs: number,
  maximize: boolean,
  input: ReverseTimeInput,
): number {
  let low = startMs;
  let high = endMs;

  while (high - low > ROOT_TIME_TOLERANCE_MS) {
    const first = low + (high - low) / 3;
    const second = high - (high - low) / 3;
    const firstAltitude = altitudeAt(first, input);
    const secondAltitude = altitudeAt(second, input);
    const moveLow = maximize
      ? firstAltitude < secondAltitude
      : firstAltitude > secondAltitude;
    if (moveLow) low = first;
    else high = second;
  }
  return (low + high) / 2;
}

/**
 * Finds every UTC time on the selected date when the body reaches the target
 * altitude. Rising and setting branches are retained separately.
 */
export function reverseObservationTimeFromAltitude(
  input: ReverseTimeInput,
): ReverseTimeResult {
  if (!input || !isValidDateString(input.dateUtc)) {
    throw new RangeError('A valid UTC calendar date is required.');
  }
  if (!isValidObserverCoordinates(input.latitudeDegrees, input.longitudeDegrees)) {
    throw new RangeError('Latitude and longitude must be valid geographic coordinates.');
  }
  validateAngularValue('Target altitude', input.targetAltitudeDegrees, 0, 90);

  const validBodies: ReverseEphemerisBody[] = [
    'sun', 'moon', 'venus', 'mars', 'jupiter', 'saturn', 'star',
  ];
  if (!validBodies.includes(input.body)) {
    throw new RangeError('Unsupported celestial body.');
  }
  if (input.body === 'star') {
    validateAngularValue('Star SHA', input.shaDegrees ?? Number.NaN, 0, 360);
    validateAngularValue('Star declination', input.declinationDegrees ?? Number.NaN, -90, 90);
    if (input.shaSource !== 'nautical-almanac' && input.shaSource !== 'rounded-catalogue') {
      throw new RangeError('Star SHA source must be identified.');
    }
  }
  const scanStepMinutes = input.scanStepMinutes ?? 2;
  if (!Number.isFinite(scanStepMinutes) || scanStepMinutes < 1 || scanStepMinutes > 15) {
    throw new RangeError('Time search interval must be between 1 and 15 minutes.');
  }

  const startMs = new Date(input.dateUtc + 'T00:00:00Z').getTime();
  const endMs = startMs + DAY_MS - 1;
  const stepMs = scanStepMinutes * 60000;
  const scanStartMs = startMs - stepMs;
  const scanEndMs = endMs + stepMs;
  const sampleTimes: number[] = [];
  const sampleValues: number[] = [];

  for (let time = scanStartMs; time <= scanEndMs; time += stepMs) {
    const sampleTime = Math.min(time, scanEndMs);
    if (sampleTimes.length > 0 && sampleTimes[sampleTimes.length - 1] === sampleTime) break;
    sampleTimes.push(sampleTime);
    sampleValues.push(altitudeAt(sampleTime, input) - input.targetAltitudeDegrees);
    if (sampleTime === endMs) break;
  }
  if (sampleTimes[sampleTimes.length - 1] !== endMs) {
    sampleTimes.push(endMs);
    sampleValues.push(altitudeAt(endMs, input) - input.targetAltitudeDegrees);
  }

  const roots: Array<{ timeMs: number; direction: ReverseTimeSolution['direction'] }> = [];
  const addRoot = (timeMs: number, direction: ReverseTimeSolution['direction']) => {
    const existing = roots.find(root => Math.abs(root.timeMs - timeMs) < 500);
    if (existing) {
      if (direction === 'tangent') existing.direction = 'tangent';
      return;
    }
    roots.push({ timeMs, direction });
  };

  for (let index = 0; index < sampleTimes.length - 1; index += 1) {
    const lowValue = sampleValues[index];
    const highValue = sampleValues[index + 1];
    if (Math.abs(lowValue) < ROOT_ALTITUDE_TOLERANCE_DEGREES) {
      const time = sampleTimes[index];
      const before = altitudeAt(time - 1000, input);
      const after = altitudeAt(time + 1000, input);
      addRoot(time, Math.abs(after - before) < 1e-7 ? 'tangent' : after > before ? 'rising' : 'setting');
    }
    if (lowValue * highValue < 0) {
      const root = bisectAltitudeRoot(
        sampleTimes[index],
        sampleTimes[index + 1],
        lowValue,
        input,
      );
      addRoot(root, lowValue < highValue ? 'rising' : 'setting');
    }
  }

  const finalIndex = sampleTimes.length - 1;
  if (Math.abs(sampleValues[finalIndex]) < ROOT_ALTITUDE_TOLERANCE_DEGREES) {
    const finalTime = sampleTimes[finalIndex];
    const before = altitudeAt(finalTime - 1000, input);
    const after = altitudeAt(finalTime + 1000, input);
    addRoot(finalTime, Math.abs(after - before) < 1e-7 ? 'tangent' : after > before ? 'rising' : 'setting');
  }

  // A target exactly at culmination/anti-culmination is a tangent root and does
  // not change sign. Refine local altitude extrema to catch that case.
  for (let index = 1; index < sampleTimes.length - 1; index += 1) {
    const previous = sampleValues[index - 1];
    const current = sampleValues[index];
    const next = sampleValues[index + 1];
    const isMaximum = current >= previous && current >= next &&
      (current > previous || current > next);
    const isMinimum = current <= previous && current <= next &&
      (current < previous || current < next);
    if (!isMaximum && !isMinimum) continue;

    const extremumTime = refineAltitudeExtremum(
      sampleTimes[index - 1],
      sampleTimes[index + 1],
      isMaximum,
      input,
    );
    const extremumAltitude = altitudeAt(extremumTime, input);
    const extremumValue = extremumAltitude - input.targetAltitudeDegrees;
    const previousValue = sampleValues[index - 1];
    const nextValue = sampleValues[index + 1];

    if (Math.abs(extremumValue) < TANGENT_ALTITUDE_TOLERANCE_DEGREES) {
      addRoot(extremumTime, 'tangent');
    } else if (isMaximum && extremumValue > 0) {
      // The true maximum can exceed the target even when the nearest time-grid
      // sample does not. Bracket both roots around the refined maximum.
      if (previousValue < 0) {
        addRoot(
          bisectAltitudeRoot(sampleTimes[index - 1], extremumTime, previousValue, input),
          'rising',
        );
      }
      if (nextValue < 0) {
        addRoot(
          bisectAltitudeRoot(extremumTime, sampleTimes[index + 1], extremumValue, input),
          'setting',
        );
      }
    } else if (isMinimum && extremumValue < 0) {
      if (previousValue > 0) {
        addRoot(
          bisectAltitudeRoot(sampleTimes[index - 1], extremumTime, previousValue, input),
          'setting',
        );
      }
      if (nextValue > 0) {
        addRoot(
          bisectAltitudeRoot(extremumTime, sampleTimes[index + 1], extremumValue, input),
          'rising',
        );
      }
    }
  }

  roots.sort((a, b) => a.timeMs - b.timeMs);
  const solutions = roots
    .filter(root => root.timeMs >= startMs && root.timeMs <= endMs)
    .map(root => ({
      utc: new Date(root.timeMs).toISOString(),
      altitudeDegrees: altitudeAt(root.timeMs, input),
      direction: root.direction,
    }));
  const warnings: ReverseTimeWarning[] = [];

  if (solutions.length === 0) {
    warnings.push({
      code: 'NO_REVERSE_TIME_SOLUTION',
      severity: 'warning',
      message: 'The selected body does not reach the target altitude on this UTC date at the entered position.',
    });
  }
  if (solutions.length > 1) {
    warnings.push({
      code: 'MULTIPLE_REVERSE_TIME_SOLUTIONS',
      severity: 'warning',
      message: 'More than one observation time satisfies the altitude. Use rising/setting geometry and the actual observation period to select the correct solution.',
    });
  }
  if (input.body === 'star' && input.shaSource === 'rounded-catalogue') {
    warnings.push({
      code: 'REVERSE_STAR_SHA_APPROXIMATE',
      severity: 'warning',
      message: 'Time solutions use rounded catalogue SHA. Use Nautical Almanac SHA for precise work.',
    });
  }

  return {
    requestedUtcDate: input.dateUtc,
    solutions,
    warnings,
  };
}

export function reverseMeridianPassageTime(
  input: ReverseMeridianPassageInput,
): ReverseMeridianPassageResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Reverse meridian-passage input is required.');
  }
  if (input.kind === 'body') {
    return findBodyMeridianPassageUtc(
      input.body,
      input.dateUtc,
      input.latitudeDegrees,
      input.longitudeDegrees,
    );
  }
  if (input.kind === 'star') {
    const starInput: StarTransitTimeInput = {
      dateUtc: input.dateUtc,
      longitudeDegrees: input.longitudeDegrees,
      shaDegrees: input.shaDegrees,
      shaSource: input.shaSource,
    };
    return findStarMeridianPassageUtc(starInput);
  }
  throw new RangeError('Reverse meridian-passage kind must be body or star.');
}

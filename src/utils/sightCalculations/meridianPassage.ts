import { Body, MakeTime, Observer, SearchHourAngle } from 'astronomy-engine';
import { getGHAAries, getJulianDate, norm360 } from '../astronomy';
import { isValidDateString, isValidObserverCoordinates } from '../inputValidation';

export type MeridianTransit = 'upper' | 'lower';
export type MeridianBearing = 'north' | 'south';
export type MeridianBody = 'sun' | 'moon' | 'venus' | 'mars' | 'jupiter' | 'saturn';

export interface MeridianLatitudeInput {
  transit: MeridianTransit;
  observedAltitudeDegrees: number;
  declinationDegrees: number;
  /** Body's meridian bearing relative to the observer's zenith, not compass east/west. */
  bodyBearing?: MeridianBearing;
  /** DR latitude used to resolve the two possible geometric branches. */
  estimatedLatitudeDegrees?: number;
}

export interface MeridianLatitudeSolution {
  latitudeDegrees: number;
  branchLabel: string;
}

export interface MeridianCalculationWarning {
  code: string;
  severity: 'warning';
  message: string;
}

export interface MeridianLatitudeResult {
  transit: MeridianTransit;
  zenithDistanceDegrees: number;
  solutions: MeridianLatitudeSolution[];
  selectedLatitudeDegrees: number | null;
  warnings: MeridianCalculationWarning[];
}

export interface MeridianTransitTimeResult {
  body: MeridianBody;
  requestedUtcDate: string;
  latitudeDegrees: number;
  longitudeDegrees: number;
  transitUtc: string;
  fallsOnRequestedUtcDate: boolean;
  precision: 'ephemeris';
  warnings: MeridianCalculationWarning[];
}

export interface StarTransitTimeInput {
  dateUtc: string;
  longitudeDegrees: number;
  shaDegrees: number;
  shaSource: 'nautical-almanac' | 'annual-catalogue';
}

export interface StarTransitTimeResult {
  requestedUtcDate: string;
  transitUtc: string;
  fallsOnRequestedUtcDate: boolean;
  precision: 'almanac-input' | 'approximate';
  warnings: MeridianCalculationWarning[];
}

const BODY_MAP: Record<MeridianBody, Body> = {
  sun: Body.Sun,
  moon: Body.Moon,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
};

function validateTransit(transit: string): asserts transit is MeridianTransit {
  if (transit !== 'upper' && transit !== 'lower') {
    throw new RangeError('Transit must be upper or lower.');
  }
}

export interface MeridianAltitudeFromLatitudeInput {
  latitudeDegrees: number;
  declinationDegrees: number;
  transit: MeridianTransit;
}

export interface MeridianAltitudeFromLatitudeResult {
  altitudeDegrees: number;
  zenithDistanceDegrees: number;
}

/** Inverse meridian geometry: derives altitude from known latitude and declination. */
export function calculateMeridianAltitudeFromLatitude(input: MeridianAltitudeFromLatitudeInput): MeridianAltitudeFromLatitudeResult {
  if (!input || typeof input !== 'object') throw new RangeError('Meridian altitude input is required.');
  validateTransit(input.transit);
  if (!Number.isFinite(input.latitudeDegrees) || input.latitudeDegrees < -90 || input.latitudeDegrees > 90) {
    throw new RangeError('Latitude must be between −90° and +90°.');
  }
  if (!Number.isFinite(input.declinationDegrees) || input.declinationDegrees < -90 || input.declinationDegrees > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }
  const latitudeDeclination = input.transit === 'upper'
    ? input.latitudeDegrees - input.declinationDegrees
    : input.latitudeDegrees + input.declinationDegrees;
  const altitudeDegrees = input.transit === 'upper'
    ? 90 - Math.abs(latitudeDeclination)
    : Math.abs(latitudeDeclination) - 90;
  if (!Number.isFinite(altitudeDegrees) || altitudeDegrees < 0 || altitudeDegrees > 90) {
    throw new RangeError('The selected meridian transit places the body below the visible horizon or outside the supported altitude range.');
  }
  return { altitudeDegrees, zenithDistanceDegrees: 90 - altitudeDegrees };
}

function normalizeCandidates(candidates: MeridianLatitudeSolution[]): MeridianLatitudeSolution[] {
  const unique: MeridianLatitudeSolution[] = [];
  for (const candidate of candidates) {
    if (candidate.latitudeDegrees < -90 - 1e-9 || candidate.latitudeDegrees > 90 + 1e-9) continue;
    const latitude = Math.max(-90, Math.min(90, candidate.latitudeDegrees));
    if (!unique.some(item => Math.abs(item.latitudeDegrees - latitude) < 1e-8)) {
      unique.push({ ...candidate, latitudeDegrees: latitude });
    }
  }
  return unique;
}

/**
 * Solves latitude from a corrected meridian altitude.
 * North/south bearing selects the correct meridian branch. If no bearing is
 * supplied, the optional DR latitude can select the nearest valid solution.
 */
export function calculateMeridianLatitude(input: MeridianLatitudeInput): MeridianLatitudeResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Meridian latitude input is required.');
  }
  validateTransit(input.transit);

  const altitude = input.observedAltitudeDegrees;
  const declination = input.declinationDegrees;
  if (!Number.isFinite(altitude) || altitude < -90 || altitude > 90) {
    throw new RangeError('Corrected meridian altitude must be between −90° and +90°.');
  }
  if (!Number.isFinite(declination) || declination < -90 || declination > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }
  if (input.bodyBearing !== undefined &&
      input.bodyBearing !== 'north' && input.bodyBearing !== 'south') {
    throw new RangeError('Meridian bearing must be north or south.');
  }
  if (input.estimatedLatitudeDegrees !== undefined &&
      (!Number.isFinite(input.estimatedLatitudeDegrees) ||
       input.estimatedLatitudeDegrees < -90 || input.estimatedLatitudeDegrees > 90)) {
    throw new RangeError('Estimated latitude must be between −90° and +90°.');
  }

  const zenithDistance = 90 - altitude;
  const candidates: MeridianLatitudeSolution[] = [];

  if (input.transit === 'upper') {
    const northBranch = {
      latitudeDegrees: declination - zenithDistance,
      branchLabel: 'Body north of zenith at upper transit',
    };
    const southBranch = {
      latitudeDegrees: declination + zenithDistance,
      branchLabel: 'Body south of zenith at upper transit',
    };
    if (!input.bodyBearing || input.bodyBearing === 'north') candidates.push(northBranch);
    if (!input.bodyBearing || input.bodyBearing === 'south') candidates.push(southBranch);
  } else {
    const lowerPolarDistance = 180 - zenithDistance;
    const northBranch = {
      latitudeDegrees: lowerPolarDistance - declination,
      branchLabel: 'Body north of zenith at lower transit',
    };
    const southBranch = {
      latitudeDegrees: -lowerPolarDistance - declination,
      branchLabel: 'Body south of zenith at lower transit',
    };
    if (!input.bodyBearing || input.bodyBearing === 'north') candidates.push(northBranch);
    if (!input.bodyBearing || input.bodyBearing === 'south') candidates.push(southBranch);
  }

  const solutions = normalizeCandidates(candidates);
  const warnings: MeridianCalculationWarning[] = [];
  let selectedLatitudeDegrees: number | null = null;

  if (solutions.length === 0) {
    warnings.push({
      code: 'MERIDIAN_NO_VALID_BRANCH',
      severity: 'warning',
      message: 'No latitude branch falls within the valid geographic range for this altitude and declination.',
    });
  } else if (solutions.length === 1) {
    selectedLatitudeDegrees = solutions[0].latitudeDegrees;
  } else if (input.estimatedLatitudeDegrees !== undefined) {
    const ranked = solutions
      .map(solution => ({
        solution,
        difference: Math.abs(solution.latitudeDegrees - input.estimatedLatitudeDegrees!),
      }))
      .sort((a, b) => a.difference - b.difference);
    if (Math.abs(ranked[0].difference - ranked[1].difference) < 1e-8) {
      warnings.push({
        code: 'MERIDIAN_BRANCH_AMBIGUOUS',
        severity: 'warning',
        message: 'The estimated latitude is equally close to both meridian solutions. Select the observed north/south bearing.',
      });
    } else {
      selectedLatitudeDegrees = ranked[0].solution.latitudeDegrees;
      warnings.push({
        code: 'MERIDIAN_BRANCH_SELECTED_BY_DR',
        severity: 'warning',
        message: 'The nearest DR latitude selected this branch. Verify the north/south bearing at meridian passage.',
      });
    }
  } else {
    warnings.push({
      code: 'MERIDIAN_BRANCH_AMBIGUOUS',
      severity: 'warning',
      message: 'Two latitude solutions are possible. Identify whether the body was north or south of the zenith at transit.',
    });
  }

  return {
    transit: input.transit,
    zenithDistanceDegrees: zenithDistance,
    solutions,
    selectedLatitudeDegrees,
    warnings,
  };
}

/** Finds the next ephemeris transit after 00:00 UTC on the requested date. */
export function findBodyMeridianPassageUtc(
  body: MeridianBody,
  dateUtc: string,
  latitudeDegrees: number,
  longitudeDegrees: number,
): MeridianTransitTimeResult {
  if (!isValidDateString(dateUtc)) {
    throw new RangeError('A valid UTC calendar date is required.');
  }
  if (!Object.prototype.hasOwnProperty.call(BODY_MAP, body)) {
    throw new RangeError('Unsupported celestial body for meridian passage.');
  }
  if (!isValidObserverCoordinates(latitudeDegrees, longitudeDegrees)) {
    throw new RangeError('Latitude and longitude must be valid geographic coordinates.');
  }

  const observer = new Observer(latitudeDegrees, longitudeDegrees, 0);
  const startTime = MakeTime(new Date(dateUtc + 'T00:00:00Z'));
  let transitDate: Date | undefined;

  try {
    const transit = SearchHourAngle(BODY_MAP[body], observer, 0, startTime);
    transitDate = transit?.time?.date;
  } catch {
    throw new RangeError('The astronomy engine could not determine the next meridian passage.');
  }

  if (!(transitDate instanceof Date) || !Number.isFinite(transitDate.getTime())) {
    throw new RangeError('No meridian passage time was returned for this body and date.');
  }

  const transitUtc = transitDate.toISOString();
  const fallsOnRequestedUtcDate = transitUtc.slice(0, 10) === dateUtc;
  const warnings: MeridianCalculationWarning[] = [];
  if (!fallsOnRequestedUtcDate) {
    warnings.push({
      code: 'TRANSIT_ON_ADJACENT_UTC_DATE',
      severity: 'warning',
      message: 'The next transit after 00:00 UTC falls on an adjacent UTC date. Check the date boundary before planning the sight.',
    });
  }

  return {
    body,
    requestedUtcDate: dateUtc,
    latitudeDegrees,
    longitudeDegrees,
    transitUtc,
    fallsOnRequestedUtcDate,
    precision: 'ephemeris',
    warnings,
  };
}

function signedAngleDifference(target: number, current: number): number {
  return ((target - current + 540) % 360) - 180;
}

/**
 * Finds star transit from GHA Aries + SHA + east-positive longitude = 360°.
 * A rounded catalogue SHA is explicitly marked approximate.
 */
export function findStarMeridianPassageUtc(input: StarTransitTimeInput): StarTransitTimeResult {
  if (!input || !isValidDateString(input.dateUtc)) {
    throw new RangeError('A valid UTC calendar date is required.');
  }
  if (!isValidObserverCoordinates(0, input.longitudeDegrees)) {
    throw new RangeError('Longitude must be finite and between −180° and +180°.');
  }
  if (!Number.isFinite(input.shaDegrees) || input.shaDegrees < 0 || input.shaDegrees > 360) {
    throw new RangeError('SHA must be between 0° and 360°.');
  }
  if (input.shaSource !== 'nautical-almanac' && input.shaSource !== 'annual-catalogue') {
    throw new RangeError('SHA source must be Nautical Almanac or annual USNO catalogue.');
  }

  const targetGhaAries = norm360(360 - input.longitudeDegrees - input.shaDegrees);
  const startJd = getJulianDate(input.dateUtc, '00:00:00');
  const siderealDayRatio = 0.997269566329084;
  const initialDifference = norm360(targetGhaAries - getGHAAries(startJd));
  let transitJd = startJd + (initialDifference / 360) * siderealDayRatio;

  // Refine the sidereal-rate estimate against the application's GHA Aries function.
  for (let iteration = 0; iteration < 5; iteration += 1) {
    const errorDegrees = signedAngleDifference(targetGhaAries, getGHAAries(transitJd));
    transitJd += (errorDegrees / 360) * siderealDayRatio;
  }

  const transitDate = new Date((transitJd - 2440587.5) * 86400000);
  if (!Number.isFinite(transitDate.getTime())) {
    throw new RangeError('Could not resolve the star meridian passage time.');
  }

  const transitUtc = transitDate.toISOString();
  const fallsOnRequestedUtcDate = transitUtc.slice(0, 10) === input.dateUtc;
  const warnings: MeridianCalculationWarning[] = [];

  if (input.shaSource === 'annual-catalogue') {
    warnings.push({
      code: 'ANNUAL_STAR_SHA',
      severity: 'warning',
      message: 'Transit time uses the 2026 USNO annual star reference. Use the applicable Nautical Almanac SHA for another year or when a date-specific value is required.',
    });
  }
  if (!fallsOnRequestedUtcDate) {
    warnings.push({
      code: 'TRANSIT_ON_ADJACENT_UTC_DATE',
      severity: 'warning',
      message: 'The calculated transit falls on an adjacent UTC date. Check the date boundary before planning the sight.',
    });
  }

  return {
    requestedUtcDate: input.dateUtc,
    transitUtc,
    fallsOnRequestedUtcDate,
    precision: input.shaSource === 'nautical-almanac' ? 'almanac-input' : 'approximate',
    warnings,
  };
}

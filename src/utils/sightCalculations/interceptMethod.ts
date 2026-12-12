import { getAltAz, norm360 } from '../astronomy';
import { isValidObserverCoordinates } from '../inputValidation';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EARTH_RADIUS_NM = (60 * 180) / Math.PI;
const INTERCEPT_EPSILON_NM = 1e-8;

export interface GeographicPoint {
  latitudeDegrees: number;
  longitudeDegrees: number;
}

export interface PositionLineSegment {
  start: GeographicPoint;
  end: GeographicPoint;
}

export interface InterceptMethodInput {
  /** Corrected observed altitude Ho, decimal degrees. */
  observedAltitudeDegrees: number;
  ghaDegrees: number;
  declinationDegrees: number;
  estimatedLatitudeDegrees: number;
  estimatedLongitudeDegrees: number;
  /** Half-length of the displayed position-line segment, in nautical miles. */
  lineHalfLengthNm?: number;
}

export interface InterceptMethodWarning {
  code: string;
  severity: 'warning';
  message: string;
}

export interface InterceptMethodResult {
  lhaDegrees: number;
  computedAltitudeDegrees: number;
  observedAltitudeDegrees: number;
  azimuthDegrees: number | null;
  interceptMinutes: number;
  interceptNm: number;
  interceptDirection: 'towards' | 'away' | 'on';
  interceptPoint: GeographicPoint | null;
  positionLineBearingDegrees: number | null;
  positionLineOrientationDegrees: number | null;
  positionLineSegment: PositionLineSegment | null;
  positionLineModel: 'local-tangent';
  warnings: InterceptMethodWarning[];
}

function normalizeLongitude(longitudeDegrees: number): number {
  const normalized = ((longitudeDegrees + 180) % 360 + 360) % 360 - 180;
  return Math.abs(normalized) < 1e-10 ? 0 : normalized;
}

/** Destination point on a spherical Earth from a start point, bearing and distance. */
export function destinationPoint(
  start: GeographicPoint,
  bearingDegrees: number,
  distanceNm: number,
): GeographicPoint {
  if (!start || typeof start !== 'object' ||
      !isValidObserverCoordinates(start.latitudeDegrees, start.longitudeDegrees)) {
    throw new RangeError('Start point must contain valid latitude and longitude.');
  }
  if (!Number.isFinite(bearingDegrees)) {
    throw new RangeError('Bearing must be finite.');
  }
  if (!Number.isFinite(distanceNm) || distanceNm < 0 || distanceNm > 10800) {
    throw new RangeError('Distance must be between 0 and 10800 nautical miles.');
  }

  if (distanceNm === 0) {
    return {
      latitudeDegrees: start.latitudeDegrees,
      longitudeDegrees: normalizeLongitude(start.longitudeDegrees),
    };
  }

  const latitude1 = start.latitudeDegrees * DEG_TO_RAD;
  const longitude1 = start.longitudeDegrees * DEG_TO_RAD;
  const bearing = norm360(bearingDegrees) * DEG_TO_RAD;
  const angularDistance = distanceNm / EARTH_RADIUS_NM;

  const sinLatitude2 =
    Math.sin(latitude1) * Math.cos(angularDistance) +
    Math.cos(latitude1) * Math.sin(angularDistance) * Math.cos(bearing);
  const latitude2 = Math.asin(Math.max(-1, Math.min(1, sinLatitude2)));
  const longitude2 = longitude1 + Math.atan2(
    Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latitude1),
    Math.cos(angularDistance) - Math.sin(latitude1) * Math.sin(latitude2),
  );

  return {
    latitudeDegrees: latitude2 * RAD_TO_DEG,
    longitudeDegrees: normalizeLongitude(longitude2 * RAD_TO_DEG),
  };
}

/**
 * Marcq St. Hilaire intercept reduction.
 * Positive (Ho - Hc) is towards; negative is away.
 * The position-line segment is a short local tangent approximation.
 */
export function calculateIntercept(
  input: InterceptMethodInput,
): InterceptMethodResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Intercept calculation input is required.');
  }
  if (!Number.isFinite(input.observedAltitudeDegrees) ||
      input.observedAltitudeDegrees < 0 || input.observedAltitudeDegrees > 90) {
    throw new RangeError('Corrected observed altitude must be between 0° and 90°.');
  }
  if (!isValidObserverCoordinates(input.estimatedLatitudeDegrees, input.estimatedLongitudeDegrees)) {
    throw new RangeError('Estimated position must contain valid latitude and longitude.');
  }
  if (!Number.isFinite(input.ghaDegrees) || input.ghaDegrees < 0 || input.ghaDegrees > 360) {
    throw new RangeError('GHA must be between 0° and 360°.');
  }
  if (!Number.isFinite(input.declinationDegrees) ||
      input.declinationDegrees < -90 || input.declinationDegrees > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }

  const lineHalfLengthNm = input.lineHalfLengthNm ?? 30;
  if (!Number.isFinite(lineHalfLengthNm) || lineHalfLengthNm < 1 || lineHalfLengthNm > 200) {
    throw new RangeError('Position-line half-length must be between 1 and 200 nautical miles.');
  }

  const altAz = getAltAz(
    input.ghaDegrees,
    input.declinationDegrees,
    input.estimatedLatitudeDegrees,
    input.estimatedLongitudeDegrees,
  );
  const computedAltitudeDegrees = altAz.alt;
  const azimuthDegrees = altAz.az;
  const interceptMinutes =
    (input.observedAltitudeDegrees - computedAltitudeDegrees) * 60;
  const interceptNm = interceptMinutes;
  const interceptDirection = interceptNm > INTERCEPT_EPSILON_NM
    ? 'towards'
    : interceptNm < -INTERCEPT_EPSILON_NM
      ? 'away'
      : 'on';

  const estimatedPosition = {
    latitudeDegrees: input.estimatedLatitudeDegrees,
    longitudeDegrees: normalizeLongitude(input.estimatedLongitudeDegrees),
  };

  let interceptPoint: GeographicPoint | null = null;
  let positionLineBearingDegrees: number | null = null;
  let positionLineOrientationDegrees: number | null = null;
  let positionLineSegment: PositionLineSegment | null = null;

  if (azimuthDegrees !== null) {
    const interceptBearing = interceptDirection === 'away'
      ? norm360(azimuthDegrees + 180)
      : azimuthDegrees;
    interceptPoint = interceptDirection === 'on'
      ? estimatedPosition
      : destinationPoint(estimatedPosition, interceptBearing, Math.abs(interceptNm));

    positionLineBearingDegrees = norm360(azimuthDegrees + 90);
    positionLineOrientationDegrees = positionLineBearingDegrees % 180;
    positionLineSegment = {
      start: destinationPoint(
        interceptPoint,
        norm360(positionLineBearingDegrees + 180),
        lineHalfLengthNm,
      ),
      end: destinationPoint(interceptPoint, positionLineBearingDegrees, lineHalfLengthNm),
    };
  } else if (interceptDirection === 'on') {
    interceptPoint = estimatedPosition;
  }

  const warnings: InterceptMethodWarning[] = [];
  if (azimuthDegrees === null) {
    warnings.push({
      code: 'INTERCEPT_AZIMUTH_UNDEFINED',
      severity: 'warning',
      message: 'Azimuth is undefined at the zenith, nadir or geographic pole. The intercept point and position line cannot be plotted.',
    });
  }
  if (Math.abs(interceptNm) > 60) {
    warnings.push({
      code: 'LARGE_INTERCEPT',
      severity: 'warning',
      message: 'The intercept exceeds 60 nautical miles. Check the assumed position, observation time, altitude corrections and celestial data.',
    });
  }
  if (input.observedAltitudeDegrees < 5) {
    warnings.push({
      code: 'LOW_ALTITUDE_SIGHT',
      severity: 'warning',
      message: 'Low-altitude sights are sensitive to refraction and horizon conditions. Verify the altitude corrections.',
    });
  }
  if (input.observedAltitudeDegrees > 89.5) {
    warnings.push({
      code: 'INTERCEPT_NEAR_ZENITH',
      severity: 'warning',
      message: 'The sight is close to the zenith. Azimuth and position-line direction become unstable.',
    });
  }

  return {
    lhaDegrees: altAz.lha,
    computedAltitudeDegrees,
    observedAltitudeDegrees: input.observedAltitudeDegrees,
    azimuthDegrees,
    interceptMinutes,
    interceptNm,
    interceptDirection,
    interceptPoint,
    positionLineBearingDegrees,
    positionLineOrientationDegrees,
    positionLineSegment,
    positionLineModel: 'local-tangent',
    warnings,
  };
}

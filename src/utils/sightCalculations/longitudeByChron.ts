import { getAltAz, norm360 } from '../astronomy';
import { isValidObserverCoordinates } from '../inputValidation';

export type MeridianSide = 'east' | 'west';
export type LongitudeHemisphere = 'east' | 'west' | 'greenwich' | 'antimeridian';

export interface LongitudeByChronInput {
  /** Corrected observed altitude Ho, decimal degrees. */
  observedAltitudeDegrees: number;
  /** Known latitude, north positive. */
  latitudeDegrees: number;
  /** GHA at the corrected observation time. */
  ghaDegrees: number;
  /** Declination at the corrected observation time, north positive. */
  declinationDegrees: number;
  /** Observed body position relative to the observer's meridian. */
  bodyMeridianSide?: MeridianSide;
}

export interface LongitudeByChronSolution {
  lhaDegrees: number;
  longitudeDegrees: number;
  longitudeHemisphere: LongitudeHemisphere;
  branchLabel: string;
  computedAltitudeDegrees: number;
  azimuthDegrees: number | null;
  positionLineBearingDegrees: number | null;
  positionLineOrientationDegrees: number | null;
}

export interface LongitudeByChronWarning {
  code: string;
  severity: 'warning';
  message: string;
}

export interface LongitudeByChronResult {
  cosinePolarAngle: number;
  polarAngleDegrees: number;
  solutions: LongitudeByChronSolution[];
  selectedLongitudeDegrees: number | null;
  warnings: LongitudeByChronWarning[];
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function normalizeSignedLongitude(degrees: number): number {
  const normalized = ((degrees + 180) % 360 + 360) % 360 - 180;
  return Math.abs(normalized) < 1e-10 ? 0 : normalized;
}

function getLongitudeHemisphere(longitude: number): LongitudeHemisphere {
  if (Math.abs(Math.abs(longitude) - 180) < 1e-9) return 'antimeridian';
  if (Math.abs(longitude) < 1e-9) return 'greenwich';
  return longitude > 0 ? 'east' : 'west';
}

/**
 * Solves longitude from a corrected observed altitude, known latitude,
 * declination and GHA. Inverse cosine produces two possible LHA branches;
 * the observed east/west side of the meridian resolves that ambiguity.
 */
export function solveLongitudeByChronometer(
  input: LongitudeByChronInput,
): LongitudeByChronResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Longitude-by-chronometer input is required.');
  }
  if (!Number.isFinite(input.observedAltitudeDegrees) ||
      input.observedAltitudeDegrees < 0 || input.observedAltitudeDegrees > 90) {
    throw new RangeError('Corrected observed altitude must be between 0° and 90°.');
  }
  if (!isValidObserverCoordinates(input.latitudeDegrees, 0)) {
    throw new RangeError('Latitude must be between −90° and +90°.');
  }
  if (!Number.isFinite(input.ghaDegrees) || input.ghaDegrees < 0 || input.ghaDegrees > 360) {
    throw new RangeError('GHA must be between 0° and 360°.');
  }
  if (!Number.isFinite(input.declinationDegrees) ||
      input.declinationDegrees < -90 || input.declinationDegrees > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }
  if (input.bodyMeridianSide !== undefined &&
      input.bodyMeridianSide !== 'east' && input.bodyMeridianSide !== 'west') {
    throw new RangeError('Body meridian side must be east or west.');
  }

  const latitudeRadians = input.latitudeDegrees * DEG_TO_RAD;
  const declinationRadians = input.declinationDegrees * DEG_TO_RAD;
  const denominator = Math.cos(latitudeRadians) * Math.cos(declinationRadians);
  if (Math.abs(denominator) < 1e-12) {
    throw new RangeError('Longitude by chronometer is singular at this latitude or declination.');
  }

  const numerator =
    Math.sin(input.observedAltitudeDegrees * DEG_TO_RAD) -
    Math.sin(latitudeRadians) * Math.sin(declinationRadians);
  const cosinePolarAngle = numerator / denominator;
  const tolerance = 1e-10;

  if (!Number.isFinite(cosinePolarAngle) ||
      cosinePolarAngle < -1 - tolerance ||
      cosinePolarAngle > 1 + tolerance) {
    throw new RangeError('Observed altitude, latitude and declination do not form a valid PZX triangle.');
  }

  const safeCosine = Math.max(-1, Math.min(1, cosinePolarAngle));
  const polarAngleDegrees = Math.acos(safeCosine) * RAD_TO_DEG;
  const candidateLhas = input.bodyMeridianSide === 'east'
    ? [norm360(360 - polarAngleDegrees)]
    : input.bodyMeridianSide === 'west'
      ? [norm360(polarAngleDegrees)]
      : [norm360(polarAngleDegrees), norm360(360 - polarAngleDegrees)];

  const uniqueLhas = candidateLhas.filter((lha, index, values) =>
    values.findIndex(value => Math.abs(value - lha) < 1e-8 ||
      Math.abs(Math.abs(value - lha) - 360) < 1e-8) === index);

  const solutions: LongitudeByChronSolution[] = uniqueLhas.map(lhaDegrees => {
    const longitudeDegrees = normalizeSignedLongitude(lhaDegrees - input.ghaDegrees);
    const altAz = getAltAz(
      input.ghaDegrees,
      input.declinationDegrees,
      input.latitudeDegrees,
      longitudeDegrees,
    );
    const azimuthDegrees = altAz.az;
    const positionLineBearingDegrees = azimuthDegrees === null
      ? null
      : norm360(azimuthDegrees + 90);
    const positionLineOrientationDegrees = azimuthDegrees === null
      ? null
      : norm360(azimuthDegrees + 90) % 180;

    return {
      lhaDegrees,
      longitudeDegrees,
      longitudeHemisphere: getLongitudeHemisphere(longitudeDegrees),
      branchLabel: lhaDegrees > 180
        ? 'Body east of meridian'
        : lhaDegrees < 180
          ? 'Body west of meridian'
          : 'Body on opposite meridian',
      computedAltitudeDegrees: altAz.alt,
      azimuthDegrees,
      positionLineBearingDegrees,
      positionLineOrientationDegrees,
    };
  });

  const warnings: LongitudeByChronWarning[] = [];
  if (solutions.length > 1) {
    warnings.push({
      code: 'LONGITUDE_BRANCH_AMBIGUOUS',
      severity: 'warning',
      message: 'Two longitude solutions are possible. Select whether the body was east or west of the meridian at the time of observation.',
    });
  }
  if (solutions.some(solution => solution.azimuthDegrees === null)) {
    warnings.push({
      code: 'LONGITUDE_AZIMUTH_UNDEFINED',
      severity: 'warning',
      message: 'Azimuth is undefined at the zenith, nadir or geographic pole; a position-line direction cannot be shown.',
    });
  }
  if (input.observedAltitudeDegrees > 89.5) {
    warnings.push({
      code: 'LONGITUDE_NEAR_ZENITH',
      severity: 'warning',
      message: 'The sight is very close to the zenith. Small altitude errors can cause large longitude changes.',
    });
  }

  return {
    cosinePolarAngle,
    polarAngleDegrees,
    solutions,
    selectedLongitudeDegrees: solutions.length === 1 ? solutions[0].longitudeDegrees : null,
    warnings,
  };
}

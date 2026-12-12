import { getAltAz, norm360 } from '../astronomy';
import { isValidObserverCoordinates } from '../inputValidation';
import {
  calculateMeridianLatitude,
  MeridianBearing,
  MeridianCalculationWarning,
  MeridianTransit,
} from './meridianPassage';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface ExMeridianInput {
  observedAltitudeDegrees: number;
  estimatedLatitudeDegrees: number;
  longitudeDegrees: number;
  ghaDegrees: number;
  declinationDegrees: number;
  transit: MeridianTransit;
  bodyBearing?: MeridianBearing;
}

export interface ExMeridianResult {
  lhaDegrees: number;
  polarAngleDegrees: number;
  trueZenithDistanceDegrees: number;
  meridianZenithDistanceDegrees: number;
  meridianAltitudeDegrees: number;
  reductionToMeridianDegrees: number;
  reductionToMeridianMinutes: number;
  actualHourAngleMinutes: number;
  ruleOfThumbLimitMinutes: number;
  withinRuleOfThumbLimit: boolean;
  azimuthDegrees: number | null;
  positionLineBearingDegrees: number | null;
  positionLineOrientationDegrees: number | null;
  latitudeSolutions: ReturnType<typeof calculateMeridianLatitude>['solutions'];
  selectedLatitudeDegrees: number | null;
  warnings: MeridianCalculationWarning[];
}

function haversineDegrees(angleDegrees: number): number {
  const sine = Math.sin((angleDegrees * DEG_TO_RAD) / 2);
  return sine * sine;
}

/**
 * Reduces an ex-meridian altitude to the selected upper/lower meridian.
 * The signed correction follows the meridian geometry:
 * upper transit adds the reduction; lower transit subtracts it.
 */
export function calculateExMeridian(input: ExMeridianInput): ExMeridianResult {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Ex-meridian input is required.');
  }
  if (input.transit !== 'upper' && input.transit !== 'lower') {
    throw new RangeError('Transit must be upper or lower.');
  }
  if (!Number.isFinite(input.observedAltitudeDegrees) ||
      input.observedAltitudeDegrees < -90 || input.observedAltitudeDegrees > 90) {
    throw new RangeError('Observed altitude must be between −90° and +90°.');
  }
  if (!isValidObserverCoordinates(input.estimatedLatitudeDegrees, input.longitudeDegrees)) {
    throw new RangeError('Estimated latitude and longitude must be valid geographic coordinates.');
  }
  if (!Number.isFinite(input.ghaDegrees) || input.ghaDegrees < 0 || input.ghaDegrees > 360) {
    throw new RangeError('GHA must be between 0° and 360°.');
  }
  if (!Number.isFinite(input.declinationDegrees) ||
      input.declinationDegrees < -90 || input.declinationDegrees > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }
  if (input.bodyBearing !== undefined &&
      input.bodyBearing !== 'north' && input.bodyBearing !== 'south') {
    throw new RangeError('Meridian bearing must be north or south.');
  }

  const latitudeRadians = input.estimatedLatitudeDegrees * DEG_TO_RAD;
  const declinationRadians = input.declinationDegrees * DEG_TO_RAD;
  const lhaDegrees = norm360(input.ghaDegrees + input.longitudeDegrees);
  const polarAngleDegrees = input.transit === 'upper'
    ? Math.min(lhaDegrees, 360 - lhaDegrees)
    : Math.abs(180 - lhaDegrees);
  const trueZenithDistanceDegrees = 90 - input.observedAltitudeDegrees;
  const havTrueZenithDistance = haversineDegrees(trueZenithDistanceDegrees);
  const havPolarAngle = haversineDegrees(polarAngleDegrees);
  const latitudeDeclinationFactor = Math.cos(latitudeRadians) * Math.cos(declinationRadians);

  const havMeridianZenithDistance = havTrueZenithDistance +
    (input.transit === 'upper' ? -1 : 1) * havPolarAngle * latitudeDeclinationFactor;

  const tolerance = 1e-12;
  if (!Number.isFinite(havMeridianZenithDistance) ||
      havMeridianZenithDistance < -tolerance ||
      havMeridianZenithDistance > 1 + tolerance) {
    throw new RangeError('Ex-meridian geometry is outside the valid spherical-triangle domain.');
  }

  const safeHaversine = Math.max(0, Math.min(1, havMeridianZenithDistance));
  const meridianZenithDistanceDegrees =
    2 * Math.asin(Math.sqrt(safeHaversine)) * RAD_TO_DEG;
  const meridianAltitudeDegrees = 90 - meridianZenithDistanceDegrees;
  const reductionToMeridianDegrees =
    trueZenithDistanceDegrees - meridianZenithDistanceDegrees;
  const reductionToMeridianMinutes = reductionToMeridianDegrees * 60;

  // Educational rule of thumb: minutes of time from transit should not exceed
  // degrees of meridian zenith distance. This is advisory, not a replacement
  // for the applicable textbook/table limit.
  const actualHourAngleMinutes = polarAngleDegrees * 4;
  const ruleOfThumbLimitMinutes = meridianZenithDistanceDegrees;
  const withinRuleOfThumbLimit = actualHourAngleMinutes <= ruleOfThumbLimitMinutes + 1e-9;

  const latitudeResult = calculateMeridianLatitude({
    transit: input.transit,
    observedAltitudeDegrees: meridianAltitudeDegrees,
    declinationDegrees: input.declinationDegrees,
    bodyBearing: input.bodyBearing,
    estimatedLatitudeDegrees: input.estimatedLatitudeDegrees,
  });

  const altAz = getAltAz(
    input.ghaDegrees,
    input.declinationDegrees,
    input.estimatedLatitudeDegrees,
    input.longitudeDegrees,
  );
  const azimuthDegrees = altAz.az;
  const positionLineBearingDegrees = azimuthDegrees === null
    ? null
    : norm360(azimuthDegrees + 90);
  const positionLineOrientationDegrees = azimuthDegrees === null
    ? null
    : norm360(azimuthDegrees + 90) % 180;

  const warnings = [...latitudeResult.warnings];
  if (!withinRuleOfThumbLimit) {
    warnings.push({
      code: 'EX_MERIDIAN_OUTSIDE_RULE_OF_THUMB',
      severity: 'warning',
      message: 'The sight exceeds the general ex-meridian rule of thumb. Use the textbook/Nautical Almanac limits or reduce it by the general intercept method.',
    });
  }
  if (meridianZenithDistanceDegrees < 4) {
    warnings.push({
      code: 'EX_MERIDIAN_NEAR_ZENITH',
      severity: 'warning',
      message: 'The meridian zenith distance is below 4°. Ex-meridian latitude becomes unreliable near the zenith.',
    });
  }
  if (azimuthDegrees === null) {
    warnings.push({
      code: 'EX_MERIDIAN_AZIMUTH_UNDEFINED',
      severity: 'warning',
      message: 'Azimuth is undefined at the zenith, nadir or geographic pole; a position-line direction cannot be shown.',
    });
  }

  return {
    lhaDegrees,
    polarAngleDegrees,
    trueZenithDistanceDegrees,
    meridianZenithDistanceDegrees,
    meridianAltitudeDegrees,
    reductionToMeridianDegrees,
    reductionToMeridianMinutes,
    actualHourAngleMinutes,
    ruleOfThumbLimitMinutes,
    withinRuleOfThumbLimit,
    azimuthDegrees,
    positionLineBearingDegrees,
    positionLineOrientationDegrees,
    latitudeSolutions: latitudeResult.solutions,
    selectedLatitudeDegrees: latitudeResult.selectedLatitudeDegrees,
    warnings,
  };
}

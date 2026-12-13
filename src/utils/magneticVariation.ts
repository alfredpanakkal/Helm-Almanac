export type MagneticDirection = 'E' | 'W';

export interface MagneticVariationInput {
  /** Chart epoch year. The reference epoch is treated as January of this year. */
  referenceYear: number;
  /** Year for which the variation is required. */
  targetYear: number;
  /** Calendar month for the target date (1 = January, 12 = December). */
  targetMonth: number;
  /** Initial charted variation, expressed as degrees and minutes. */
  initialDegrees: number;
  initialMinutes: number;
  initialDirection: MagneticDirection;
  /** Annual change in minutes per year; direction is independent of initial variation. */
  annualChangeMinutes: number;
  annualChangeDirection: MagneticDirection;
}

export interface MagneticVariationResult {
  elapsedMonths: number;
  elapsedYears: number;
  initialSignedMinutes: number;
  annualChangeSignedMinutesPerYear: number;
  appliedChangeMinutes: number;
  finalSignedMinutes: number;
  degrees: number;
  minutes: number;
  direction: MagneticDirection;
}

const MINUTES_PER_DEGREE = 60;
const MINUTES_PER_CIRCLE = 360 * MINUTES_PER_DEGREE;
const HALF_CIRCLE_MINUTES = MINUTES_PER_CIRCLE / 2;

function assertDirection(value: string, field: string): asserts value is MagneticDirection {
  if (value !== 'E' && value !== 'W') {
    throw new TypeError(`${field} must be 'E' or 'W'.`);
  }
}

function signedMagnitude(value: number, direction: MagneticDirection): number {
  return value * (direction === 'E' ? 1 : -1);
}

/** Normalise a signed angular value while preserving the sign at exactly 180°. */
function normalizeVariationMinutes(value: number): number {
  let normalized = ((value + HALF_CIRCLE_MINUTES) % MINUTES_PER_CIRCLE + MINUTES_PER_CIRCLE) % MINUTES_PER_CIRCLE
    - HALF_CIRCLE_MINUTES;
  if (normalized === -HALF_CIRCLE_MINUTES && value > 0) normalized = HALF_CIRCLE_MINUTES;
  return Object.is(normalized, -0) ? 0 : normalized;
}

/**
 * Apply charted annual magnetic variation change to a target calendar month.
 *
 * The reference epoch is January of referenceYear. Each elapsed calendar month
 * contributes 1/12 year, so 18 months = 1.5 years. East is positive and West
 * is negative. The final signed angle is normalised to the valid ±180° range.
 */
export function calculateMagneticVariation(input: MagneticVariationInput): MagneticVariationResult {
  const {
    referenceYear,
    targetYear,
    targetMonth,
    initialDegrees,
    initialMinutes,
    initialDirection,
    annualChangeMinutes,
    annualChangeDirection
  } = input;

  if (!Number.isInteger(referenceYear) || referenceYear < 1 || referenceYear > 9999) {
    throw new RangeError('Reference year must be an integer between 1 and 9999.');
  }
  if (!Number.isInteger(targetYear) || targetYear < 1 || targetYear > 9999) {
    throw new RangeError('Target year must be an integer between 1 and 9999.');
  }
  if (!Number.isInteger(targetMonth) || targetMonth < 1 || targetMonth > 12) {
    throw new RangeError('Target month must be an integer between 1 and 12.');
  }
  if (!Number.isInteger(initialDegrees) || initialDegrees < 0 || initialDegrees > 180) {
    throw new RangeError('Initial variation degrees must be an integer between 0 and 180.');
  }
  if (!Number.isFinite(initialMinutes) || initialMinutes < 0 || initialMinutes >= 60) {
    throw new RangeError('Initial variation minutes must be between 0 (inclusive) and 60 (exclusive).');
  }
  if (initialDegrees === 180 && initialMinutes !== 0) {
    throw new RangeError('Initial variation cannot exceed 180°.');
  }
  if (!Number.isFinite(annualChangeMinutes) || annualChangeMinutes < 0) {
    throw new RangeError('Annual change must be a finite, non-negative number of minutes.');
  }
  assertDirection(initialDirection, 'Initial variation direction');
  assertDirection(annualChangeDirection, 'Annual change direction');

  const elapsedMonths = (targetYear - referenceYear) * 12 + targetMonth - 1;
  const elapsedYears = elapsedMonths / 12;
  const initialMagnitudeMinutes = initialDegrees * MINUTES_PER_DEGREE + initialMinutes;
  const initialSignedMinutes = signedMagnitude(initialMagnitudeMinutes, initialDirection);
  const annualChangeSignedMinutesPerYear = signedMagnitude(annualChangeMinutes, annualChangeDirection);
  const appliedChangeMinutes = annualChangeSignedMinutesPerYear * elapsedYears;
  const finalSignedMinutes = normalizeVariationMinutes(initialSignedMinutes + appliedChangeMinutes);
  const absoluteMinutes = Math.abs(finalSignedMinutes);
  const degrees = Math.floor(absoluteMinutes / MINUTES_PER_DEGREE);
  const minutes = absoluteMinutes - degrees * MINUTES_PER_DEGREE;

  return {
    elapsedMonths,
    elapsedYears,
    initialSignedMinutes,
    annualChangeSignedMinutesPerYear,
    appliedChangeMinutes,
    finalSignedMinutes,
    degrees,
    minutes,
    direction: finalSignedMinutes < 0 ? 'W' : 'E'
  };
}

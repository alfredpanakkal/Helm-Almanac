export interface CompassErrorInput {
  trueBearing: number;
  gyroBearing: number;
  gyroHeading: number;
  compassHeading: number;
  variation: number;
  variationDirection: 'E' | 'W';
}

export interface CompassErrorResult {
  gyroError: number;
  trueHeading: number;
  compassError: number;
  deviation: number;
}

/** Returns the shortest signed angular difference (to - from), East positive. */
export function signedAngleDifference(to: number, from: number): number {
  return ((to - from + 540) % 360) - 180;
}

export function normalizeHeading(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

export function calculateCompassError(input: CompassErrorInput): CompassErrorResult {
  const values = [input.trueBearing, input.gyroBearing, input.gyroHeading, input.compassHeading, input.variation];
  if (!values.every(Number.isFinite)) throw new TypeError('All compass readings must be finite numbers.');
  if ([input.trueBearing, input.gyroBearing, input.gyroHeading, input.compassHeading].some(value => value < 0 || value > 360)) {
    throw new RangeError('Bearings and headings must be between 0° and 360°.');
  }
  if (input.variation < 0 || input.variation > 180) throw new RangeError('Variation magnitude must be between 0° and 180°.');

  const gyroError = signedAngleDifference(input.trueBearing, input.gyroBearing);
  const trueHeading = normalizeHeading(input.gyroHeading + gyroError);
  const compassError = signedAngleDifference(trueHeading, input.compassHeading);
  const signedVariation = input.variation * (input.variationDirection === 'E' ? 1 : -1);
  const deviation = signedAngleDifference(compassError, signedVariation);

  return { gyroError, trueHeading, compassError, deviation };
}

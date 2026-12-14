export function formatOptionalVariation(variation: number | null, direction: 'E' | 'W'): string {
  if (variation === null) return 'Not entered';
  if (!Number.isFinite(variation) || variation < 0 || variation > 180) {
    throw new RangeError('Variation magnitude must be between 0° and 180°.');
  }
  return `${variation.toFixed(1)}° ${direction}`;
}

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


/** Deviation is unavailable until variation is supplied; zero remains a valid value. */
export function calculateDeviationWithOptionalVariation(
  compassError: number | null,
  variation: number | null,
  direction: 'E' | 'W'
): number | null {
  if (compassError === null || variation === null) return null;
  if (!Number.isFinite(compassError)) throw new TypeError('Compass error must be a finite number.');
  if (!Number.isFinite(variation) || variation < 0 || variation > 180) {
    throw new RangeError('Variation magnitude must be between 0° and 180°.');
  }
  const signedVariation = variation * (direction === 'E' ? 1 : -1);
  return signedAngleDifference(compassError, signedVariation);
}

export interface DeviationCardPoint {
  heading: number;
  deviation: number;
}

/** Reverse the compass-error equation. East is positive and West is negative. */
export function calculateRequiredCompassHeading(
  trueHeading: number,
  variation: number,
  targetDeviation: number
): number {
  if (![trueHeading, variation, targetDeviation].every(Number.isFinite)) {
    throw new TypeError('Heading, variation and target deviation must be finite numbers.');
  }
  if (trueHeading < 0 || trueHeading > 360) throw new RangeError('True heading must be between 0° and 360°.');
  if (Math.abs(variation) > 180 || Math.abs(targetDeviation) > 180) {
    throw new RangeError('Variation and deviation must be within ±180°.');
  }
  return normalizeHeading(trueHeading - variation - targetDeviation);
}

/** Solve true heading = compass heading + variation + card deviation. */
export function calculateCompassHeadingFromDeviationCard(
  trueHeading: number,
  variation: number,
  points: DeviationCardPoint[]
): number {
  if (!Number.isFinite(trueHeading) || trueHeading < 0 || trueHeading > 360 ||
      !Number.isFinite(variation) || Math.abs(variation) > 180) {
    throw new RangeError('True heading and signed variation are outside their valid ranges.');
  }
  if (points.length < 2) throw new RangeError('At least two deviation-card points are required.');

  const sorted = points.map(point => {
    if (!Number.isFinite(point.heading) || point.heading < 0 || point.heading > 360 ||
        !Number.isFinite(point.deviation) || Math.abs(point.deviation) > 180) {
      throw new RangeError('Deviation-card entries contain an invalid heading or deviation.');
    }
    return { heading: normalizeHeading(point.heading), deviation: point.deviation };
  }).sort((a, b) => a.heading - b.heading);
  if (sorted.some((point, index) => index > 0 && point.heading === sorted[index - 1].heading)) {
    throw new RangeError('Deviation-card headings must be unique.');
  }

  // On each interpolation segment, heading + variation + deviation is linear.
  // Solve each segment exactly instead of assuming a coarse-grid minimum is unimodal.
  const tolerance = 1e-9;
  const solutions: number[] = [];
  let hasContinuousSolution = false;

  for (let index = 0; index < sorted.length; index++) {
    const start = sorted[index];
    const next = sorted[(index + 1) % sorted.length];
    const startHeading = start.heading;
    const endHeading = next.heading + (index === sorted.length - 1 ? 360 : 0);
    const deviationChange = signedAngleDifference(next.deviation, start.deviation);
    const startValue = startHeading + variation + start.deviation;
    const endValue = endHeading + variation + start.deviation + deviationChange;
    const valueChange = endValue - startValue;

    if (Math.abs(valueChange) <= tolerance) {
      const turns = Math.round((startValue - trueHeading) / 360);
      if (Math.abs(startValue - (trueHeading + turns * 360)) <= tolerance) {
        hasContinuousSolution = true;
      }
      continue;
    }

    const firstTurn = Math.ceil((Math.min(startValue, endValue) - trueHeading - tolerance) / 360);
    const lastTurn = Math.floor((Math.max(startValue, endValue) - trueHeading + tolerance) / 360);
    for (let turn = firstTurn; turn <= lastTurn; turn++) {
      const target = trueHeading + turn * 360;
      const fraction = (target - startValue) / valueChange;
      if (fraction < -tolerance || fraction > 1 + tolerance) continue;
      const boundedFraction = Math.max(0, Math.min(1, fraction));
      const heading = normalizeHeading(startHeading + boundedFraction * (endHeading - startHeading));
      if (!solutions.some(existing => Math.abs(signedAngleDifference(heading, existing)) <= 1e-6)) {
        solutions.push(heading);
      }
    }
  }

  if (hasContinuousSolution || solutions.length > 1) {
    throw new RangeError('The selected deviation card has multiple possible reverse solutions for this true heading.');
  }
  if (solutions.length === 0) {
    throw new RangeError('The selected deviation card does not provide a stable reverse solution for this true heading.');
  }
  return solutions[0];
}

/** Interpolate deviation-card values on a circular 000°–360° heading scale. */
export function interpolateDeviationCard(
  heading: number,
  points: DeviationCardPoint[]
): number {
  if (!Number.isFinite(heading) || heading < 0 || heading > 360) {
    throw new RangeError('Compass heading must be between 0° and 360°.');
  }
  if (points.length < 2) throw new RangeError('At least two deviation-card points are required.');
  const sorted = points.map(point => {
    if (!Number.isFinite(point.heading) || point.heading < 0 || point.heading > 360 ||
        !Number.isFinite(point.deviation) || Math.abs(point.deviation) > 180) {
      throw new RangeError('Deviation-card entries contain an invalid heading or deviation.');
    }
    return { heading: normalizeHeading(point.heading), deviation: point.deviation };
  }).sort((a, b) => a.heading - b.heading);
  if (sorted.some((point, index) => index > 0 && point.heading === sorted[index - 1].heading)) {
    throw new RangeError('Deviation-card headings must be unique.');
  }

  const target = normalizeHeading(heading);
  let lower = sorted[sorted.length - 1];
  let upper = sorted[0];
  let adjustedTarget = target + (target < sorted[0].heading ? 360 : 0);
  let lowerHeading = lower.heading;
  let upperHeading = upper.heading + 360;

  for (let index = 0; index < sorted.length - 1; index++) {
    if (target >= sorted[index].heading && target <= sorted[index + 1].heading) {
      lower = sorted[index];
      upper = sorted[index + 1];
      adjustedTarget = target;
      lowerHeading = lower.heading;
      upperHeading = upper.heading;
      break;
    }
  }

  const fraction = (adjustedTarget - lowerHeading) / (upperHeading - lowerHeading);
  return lower.deviation + signedAngleDifference(upper.deviation, lower.deviation) * fraction;
}

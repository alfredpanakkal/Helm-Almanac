import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCompassError, calculateDeviationWithOptionalVariation, calculateRequiredCompassHeading, calculateCompassHeadingFromDeviationCard, formatOptionalVariation, interpolateDeviationCard, signedAngleDifference } from '../src/utils/compassError';

describe('optional variation formatting', () => {
  it('formats an omitted variation without throwing', () => {
    assert.equal(formatOptionalVariation(null, 'W'), 'Not entered');
  });

  it('formats an entered variation with its direction', () => {
    assert.equal(formatOptionalVariation(7.5, 'W'), '7.5° W');
    assert.equal(formatOptionalVariation(0, 'E'), '0.0° E');
  });

  it('rejects invalid variation values', () => {
    assert.throws(() => formatOptionalVariation(181, 'E'), RangeError);
    assert.throws(() => formatOptionalVariation(Number.NaN, 'E'), RangeError);
  });
});

describe('deviation with optional variation', () => {
  it('keeps deviation unavailable when variation is blank', () => {
    assert.equal(calculateDeviationWithOptionalVariation(12.5, null, 'E'), null);
    assert.equal(calculateDeviationWithOptionalVariation(null, 7.5, 'W'), null);
  });

  it('treats zero variation as an entered value', () => {
    assert.equal(calculateDeviationWithOptionalVariation(12.5, 0, 'E'), 12.5);
    assert.equal(formatOptionalVariation(0, 'E'), '0.0° E');
  });

  it('applies east and west variation with the correct sign', () => {
    assert.equal(calculateDeviationWithOptionalVariation(10, 3, 'E'), 7);
    assert.equal(calculateDeviationWithOptionalVariation(10, 3, 'W'), 13);
  });

  it('normalises deviation across the signed angle boundary', () => {
    assert.equal(calculateDeviationWithOptionalVariation(-175, 10, 'E'), 175);
  });

  it('rejects non-finite compass error and invalid variation', () => {
    assert.throws(() => calculateDeviationWithOptionalVariation(Number.NaN, 2, 'E'), TypeError);
    assert.throws(() => calculateDeviationWithOptionalVariation(10, 181, 'E'), RangeError);
  });
});

describe('quick compass error calculations', () => {
  it('reproduces the supplied bridge observation example', () => {
    const result = calculateCompassError({
      trueBearing: 193.1,
      gyroBearing: 86,
      gyroHeading: 229,
      compassHeading: 237,
      variation: 7.5,
      variationDirection: 'W'
    });
    assert.equal(Number(result.gyroError.toFixed(1)), 107.1);
    assert.equal(Number(result.trueHeading.toFixed(1)), 336.1);
    assert.equal(Number(result.compassError.toFixed(1)), 99.1);
    assert.equal(Number(result.deviation.toFixed(1)), 106.6);
  });

  it('uses the shortest signed difference across north', () => {
    assert.equal(Number(signedAngleDifference(1, 359).toFixed(1)), 2);
    assert.equal(Number(signedAngleDifference(359, 1).toFixed(1)), -2);
  });

  it('wraps deviation into the signed ±180° range', () => {
    const result = calculateCompassError({
      trueBearing: 190,
      gyroBearing: 0,
      gyroHeading: 0,
      compassHeading: 0,
      variation: 20,
      variationDirection: 'E'
    });
    assert.equal(result.compassError, -170);
    assert.equal(result.deviation, 170);
  });

  it('uses the documented negative sign at the exact 180-degree boundary', () => {
    assert.equal(signedAngleDifference(180, 0), -180);
    assert.equal(signedAngleDifference(0, 180), -180);
  });

  it('applies east and west variation with the correct sign', () => {
    const base = { trueBearing: 193.1, gyroBearing: 86, gyroHeading: 229, compassHeading: 237, variation: 7.5 };
    const east = calculateCompassError({ ...base, variationDirection: 'E' });
    const west = calculateCompassError({ ...base, variationDirection: 'W' });
    assert.equal(Number(east.deviation.toFixed(1)), 91.6);
    assert.equal(Number(west.deviation.toFixed(1)), 106.6);
  });

  it('normalises deviation across the east/west boundary', () => {
    const result = calculateCompassError({
      trueBearing: 170,
      gyroBearing: 0,
      gyroHeading: 0,
      compassHeading: 0,
      variation: 170,
      variationDirection: 'W'
    });
    assert.equal(Number(result.deviation.toFixed(1)), -20);
  });

  it('rejects out-of-range headings and variation', () => {
    assert.throws(() => calculateCompassError({
      trueBearing: 361, gyroBearing: 86, gyroHeading: 229, compassHeading: 237,
      variation: 7.5, variationDirection: 'W'
    }), RangeError);
  });
});

describe('reverse deviation and deviation-card interpolation', () => {
  it('calculates the required compass heading using signed variation and deviation', () => {
    assert.equal(calculateRequiredCompassHeading(120, -3, 2), 121);
    assert.equal(calculateRequiredCompassHeading(2, 3, -2), 1);
  });

  it('reverses compass error, variation and deviation across headings and signs', () => {
    for (const trueHeading of [0, 1, 90, 179, 180, 270, 359, 360]) {
      for (const variation of [-30, -5, 0, 5, 30]) {
        for (const deviation of [-40, -10, 0, 10, 40]) {
          const compassHeading = calculateRequiredCompassHeading(trueHeading, variation, deviation);
          const result = calculateCompassError({
            trueBearing: trueHeading,
            gyroBearing: trueHeading,
            gyroHeading: trueHeading,
            compassHeading,
            variation: Math.abs(variation),
            variationDirection: variation < 0 ? 'W' : 'E'
          });
          assert.ok(Math.abs(result.deviation - deviation) < 1e-10);
        }
      }
    }
  });

  it('interpolates between deviation-card entries', () => {
    const points = [{ heading: 0, deviation: 1 }, { heading: 10, deviation: 3 }];
    assert.equal(interpolateDeviationCard(5, points), 2);
  });

  it('interpolates across north using the shortest deviation change', () => {
    const points = [{ heading: 350, deviation: 2 }, { heading: 10, deviation: 4 }];
    assert.equal(interpolateDeviationCard(0, points), 3);
  });

  it('interpolates deviation through the ±180° boundary by the shortest arc', () => {
    const points = [{ heading: 0, deviation: 179 }, { heading: 10, deviation: -179 }];
    assert.equal(interpolateDeviationCard(5, points), 180);
  });

  it('rejects duplicate card headings and insufficient points', () => {
    assert.throws(() => interpolateDeviationCard(5, [{ heading: 0, deviation: 1 }]), RangeError);
    assert.throws(() => interpolateDeviationCard(5, [{ heading: 0, deviation: 1 }, { heading: 360, deviation: 2 }]), RangeError);
  });
});


describe('reverse calculation using a saved deviation card', () => {
  it('solves the compass heading using the interpolated card deviation', () => {
    const points = [{ heading: 0, deviation: 2 }, { heading: 90, deviation: 2 }, { heading: 180, deviation: 2 }, { heading: 270, deviation: 2 }];
    assert.ok(Math.abs(calculateCompassHeadingFromDeviationCard(105, 3, points) - 100) < 0.01);
  });

  it('handles a card whose deviation changes across north', () => {
    const points = [{ heading: 350, deviation: 1 }, { heading: 10, deviation: 3 }, { heading: 180, deviation: 0 }];
    const compass = calculateCompassHeadingFromDeviationCard(15, 2, points);
    const deviation = interpolateDeviationCard(compass, points);
    assert.ok(Math.abs(signedAngleDifference(compass + 2 + deviation, 15)) < 0.05);
  });

  it('solves a unique reverse heading on a sharp, closely spaced card segment', () => {
    const points = [
      { heading: 33, deviation: 0 },
      { heading: 47, deviation: -20 },
      { heading: 302, deviation: 38 },
      { heading: 309, deviation: -10 },
      { heading: 331, deviation: -12 },
    ];
    const compassHeading = calculateCompassHeadingFromDeviationCard(355.18548387096774, 15, points);
    assert.ok(Math.abs(signedAngleDifference(compassHeading, 348.75)) < 0.001);
  });

  it('rejects a card with multiple possible reverse solutions', () => {
    const points = [
      { heading: 45.17, deviation: -9.880095989004175 },
      { heading: 66.24, deviation: -34.78680637709552 },
      { heading: 86.89, deviation: -69.17166814169641 },
      { heading: 128.89, deviation: -28.17722630669114 },
      { heading: 162.82, deviation: 34.357192912039196 },
      { heading: 267.52, deviation: -39.78327823838649 },
    ];
    assert.throws(() => calculateCompassHeadingFromDeviationCard(20.13028237496016, -5.3943244019140035, points), RangeError);
  });

  it('rejects an incomplete deviation card', () => {
    assert.throws(() => calculateCompassHeadingFromDeviationCard(100, 2, [{ heading: 0, deviation: 1 }]), RangeError);
  });
});

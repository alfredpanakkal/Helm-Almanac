import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCompassError, signedAngleDifference } from '../src/utils/compassError';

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

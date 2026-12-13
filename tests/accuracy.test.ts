import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  averageOrNull,
  calculateAngularDifferenceArcminutes,
  circularMinuteDifference,
  getAccuracyParameter,
  maximumOrNull,
  parseAngularReferenceValue,
  parseLocalTimeToMinutes,
  sameCalculationInstant
} from '../src/utils/accuracy';

function assertArcminutesClose(actual: number | null, expected: number): void {
  assert.notEqual(actual, null);
  assert.ok(Math.abs(actual! - expected) < 1e-9, `expected ${actual} to be within 1e-9 of ${expected}`);
}

describe('accuracy benchmark event handling', () => {
  it('parses only valid 24-hour HH:mm event times', () => {
    assert.equal(parseLocalTimeToMinutes('00:00'), 0);
    assert.equal(parseLocalTimeToMinutes('23:59'), 1439);
    for (const value of ['—', '', '24:00', '12:60', '6:30', '06:30:00', '12:3']) {
      assert.equal(parseLocalTimeToMinutes(value), null, value);
    }
  });

  it('marks missing events as unavailable rather than zero error', () => {
    assert.equal(circularMinuteDifference(null, 371), null);
    assert.equal(circularMinuteDifference(-1, 371), null);
    assert.equal(circularMinuteDifference(1440, 371), null);
    assert.equal(circularMinuteDifference(5, 1440), null);
  });

  it('uses the shortest clock-time difference across midnight', () => {
    assert.equal(circularMinuteDifference(5, 1435), 10);
    assert.equal(circularMinuteDifference(1435, 5), 10);
    assert.equal(circularMinuteDifference(600, 615), 15);
  });

  it('does not manufacture aggregate values for empty result sets', () => {
    assert.equal(averageOrNull([]), null);
    assert.equal(maximumOrNull([]), null);
    assert.equal(averageOrNull([1, 2, 3]), 2);
    assert.equal(maximumOrNull([1, 2, 3]), 3);
    assert.equal(averageOrNull([1, Number.NaN, 3]), 2);
    assert.equal(maximumOrNull([1, Number.POSITIVE_INFINITY, 3]), 3);
    assert.equal(averageOrNull([Number.NaN, Number.POSITIVE_INFINITY]), null);
    assert.equal(maximumOrNull([Number.NaN, Number.NEGATIVE_INFINITY]), null);
  });
});

describe('manual angular reference comparisons', () => {
  it('uses the shortest angular difference for GHA across 000°', () => {
    assertArcminutesClose(calculateAngularDifferenceArcminutes(359.9, 0.1, 'gha'), 12);
    assert.equal(calculateAngularDifferenceArcminutes(10, 11, 'gha'), 60);
  });

  it('compares declination as signed angular values', () => {
    assert.equal(calculateAngularDifferenceArcminutes(-23, -22.5, 'dec'), 30);
    assert.equal(calculateAngularDifferenceArcminutes(-23, 22, 'dec'), 2700);
  });

  it('accepts valid angular limits and handles the exact 180° GHA difference', () => {
    assert.equal(calculateAngularDifferenceArcminutes(0, 180, 'gha'), 10800);
    assertArcminutesClose(calculateAngularDifferenceArcminutes(359.999, 0, 'gha'), 0.06);
    assert.equal(calculateAngularDifferenceArcminutes(90, -90, 'dec'), 10800);
    assert.equal(calculateAngularDifferenceArcminutes(-90, 90, 'dec'), 10800);
  });

  it('returns symmetric differences regardless of comparison order', () => {
    assert.equal(calculateAngularDifferenceArcminutes(12.25, 12.5, 'gha'), 15);
    assert.equal(calculateAngularDifferenceArcminutes(12.5, 12.25, 'gha'), 15);
    assert.equal(calculateAngularDifferenceArcminutes(-10, 10, 'dec'), 1200);
    assert.equal(calculateAngularDifferenceArcminutes(10, -10, 'dec'), 1200);
  });

  it('rejects non-finite and out-of-range calculated or reference values', () => {
    for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      assert.equal(calculateAngularDifferenceArcminutes(invalid, 0, 'gha'), null);
      assert.equal(calculateAngularDifferenceArcminutes(0, invalid, 'dec'), null);
    }
    assert.equal(calculateAngularDifferenceArcminutes(-0.001, 0, 'gha'), null);
    assert.equal(calculateAngularDifferenceArcminutes(360, 0, 'gha'), null);
    assert.equal(calculateAngularDifferenceArcminutes(0, 360, 'gha'), null);
    assert.equal(calculateAngularDifferenceArcminutes(90.001, 0, 'dec'), null);
    assert.equal(calculateAngularDifferenceArcminutes(-90.001, 0, 'dec'), null);
    assert.equal(calculateAngularDifferenceArcminutes(0, 91, 'dec'), null);
  });
});


describe('manual comparison observer instant', () => {
  const original = { date: '2026-12-13', time: '08:30:00', timezone: 5.5 };

  it('matches an unchanged observer instant', () => {
    assert.equal(sameCalculationInstant(original, { ...original }), true);
  });

  it('detects date, time, and timezone changes independently', () => {
    assert.equal(sameCalculationInstant(original, { ...original, date: '2026-12-14' }), false);
    assert.equal(sameCalculationInstant(original, { ...original, time: '08:31:00' }), false);
    assert.equal(sameCalculationInstant(original, { ...original, timezone: 0 }), false);
  });
});


describe('manual comparison input and body selection', () => {
  it('forces Aries to GHA after Declination was selected', () => {
    assert.equal(getAccuracyParameter('aries', 'dec'), 'gha');
    assert.equal(getAccuracyParameter('sun', 'dec'), 'dec');
    assert.equal(getAccuracyParameter('moon', 'gha'), 'gha');
    assert.equal(getAccuracyParameter('venus', 'dec'), 'dec');
  });

  it('rejects blank, non-finite, and out-of-range reference values', () => {
    for (const value of ['', '   ', 'not-a-number', 'Infinity', '-Infinity']) {
      assert.equal(parseAngularReferenceValue(value, 'gha'), null, value);
    }
    assert.equal(parseAngularReferenceValue('-0.001', 'gha'), null);
    assert.equal(parseAngularReferenceValue('360', 'gha'), null);
    assert.equal(parseAngularReferenceValue('-90.001', 'dec'), null);
    assert.equal(parseAngularReferenceValue('90.001', 'dec'), null);
  });

  it('accepts zero and inclusive declination boundaries as valid references', () => {
    assert.equal(parseAngularReferenceValue('0', 'gha'), 0);
    assert.equal(parseAngularReferenceValue('0', 'dec'), 0);
    assert.equal(parseAngularReferenceValue('-90', 'dec'), -90);
    assert.equal(parseAngularReferenceValue('90', 'dec'), 90);
  });
});

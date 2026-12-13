import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  averageOrNull,
  calculateAngularDifferenceArcminutes,
  circularMinuteDifference,
  maximumOrNull,
  parseLocalTimeToMinutes
} from '../src/utils/accuracy';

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
    assert.equal(calculateAngularDifferenceArcminutes(359.9, 0.1, 'gha'), 12);
    assert.equal(calculateAngularDifferenceArcminutes(10, 11, 'gha'), 60);
  });

  it('compares declination as signed angular values', () => {
    assert.equal(calculateAngularDifferenceArcminutes(-23, -22.5, 'dec'), 30);
    assert.equal(calculateAngularDifferenceArcminutes(-23, 22, 'dec'), 2700);
  });

  it('rejects non-finite and out-of-range reference values', () => {
    assert.equal(calculateAngularDifferenceArcminutes(Number.NaN, 0, 'gha'), null);
    assert.equal(calculateAngularDifferenceArcminutes(0, 360, 'gha'), null);
    assert.equal(calculateAngularDifferenceArcminutes(91, 0, 'dec'), null);
    assert.equal(calculateAngularDifferenceArcminutes(0, Number.POSITIVE_INFINITY, 'dec'), null);
  });
});

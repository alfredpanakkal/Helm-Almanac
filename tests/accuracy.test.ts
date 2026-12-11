import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  averageOrNull,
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

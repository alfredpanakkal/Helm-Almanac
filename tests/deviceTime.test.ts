import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUTCOffset,
  getDeviceTimeAndOffset,
  getExpectedTimezoneOffsetFromCoords
} from '../src/utils/deviceTime';

describe('device time utilities', () => {
  it('returns a valid local clock snapshot and matching UTC offset', () => {
    const result = getDeviceTimeAndOffset();
    assert.match(result.dateStr, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(result.timeStr, /^\d{2}:\d{2}:\d{2}$/);
    assert.equal(result.offsetHours, -result.now.getTimezoneOffset() / 60);
    assert.equal(typeof result.timeZoneName, 'string');
    assert.ok(result.now instanceof Date);
  });

  it('preserves regional half-hour timezone estimates', () => {
    assert.equal(getExpectedTimezoneOffsetFromCoords(10.07, 76.36), 5.5);
    assert.equal(getExpectedTimezoneOffsetFromCoords(32, 53), 3.5);
    assert.equal(getExpectedTimezoneOffsetFromCoords(21, 96), 6.5);
    assert.equal(getExpectedTimezoneOffsetFromCoords(-25, 135), 9.5);
    assert.equal(getExpectedTimezoneOffsetFromCoords(49, -55), -3.5);
  });

  it('clamps longitude-based timezone estimates to the supported range', () => {
    assert.equal(getExpectedTimezoneOffsetFromCoords(0, 180), 12);
    assert.equal(getExpectedTimezoneOffsetFromCoords(0, -180), -12);
  });

  it('formats whole-hour and fractional UTC offsets', () => {
    assert.equal(formatUTCOffset(0), 'UTC+0');
    assert.equal(formatUTCOffset(5.5), 'UTC+5:30');
    assert.equal(formatUTCOffset(-3.75), 'UTC-3:45');
    assert.equal(formatUTCOffset(14), 'UTC+14');
    assert.equal(formatUTCOffset(-14), 'UTC-14');
  });

  it('rejects non-finite and out-of-range UTC offsets', () => {
    for (const offset of [Number.NaN, Number.POSITIVE_INFINITY, 14.01, -14.01]) {
      assert.throws(() => formatUTCOffset(offset), RangeError);
    }
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { formatObserverTimeLabel, getAltitudeStatus } from '../src/utils/observerDisplay';

test('formats observer local time with whole-hour and fractional UTC offsets', () => {
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 5.5), '2026-12-14 @ 01:23:00 LT (UTC+05:30)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', -3.5), '2026-12-14 @ 01:23:00 LT (UTC-03:30)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 0), '2026-12-14 @ 01:23:00 LT (UTC+00:00)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 5.75), '2026-12-14 @ 01:23:00 LT (UTC+05:45)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', -3.75), '2026-12-14 @ 01:23:00 LT (UTC-03:45)');
});

test('does not display invalid UTC offsets as plausible local offsets', () => {
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', Number.NaN), '2026-12-14 @ 01:23:00 LT (UTC offset unavailable)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 14.5), '2026-12-14 @ 01:23:00 LT (UTC offset unavailable)');
});

test('distinguishes above, below, at-horizon and unavailable altitude values', () => {
  assert.equal(getAltitudeStatus(12.4), '12.4°');
  assert.equal(getAltitudeStatus(0), 'At horizon');
  assert.equal(getAltitudeStatus(-4.2), 'Below horizon');
  assert.equal(getAltitudeStatus(null), 'Unavailable');
  assert.equal(getAltitudeStatus(Number.NaN), 'Unavailable');
  assert.equal(getAltitudeStatus(Number.POSITIVE_INFINITY), 'Unavailable');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { formatObserverTimeLabel, getAltitudeStatus } from '../src/utils/observerDisplay';

test('formats observer time as local time with its explicit UTC offset', () => {
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 5.5), '2026-12-14 @ 01:23:00 LT (UTC+05:30)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', -3.5), '2026-12-14 @ 01:23:00 LT (UTC-03:30)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 0), '2026-12-14 @ 01:23:00 LT (UTC+00:00)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', 5.75), '2026-12-14 @ 01:23:00 LT (UTC+05:45)');
  assert.equal(formatObserverTimeLabel('2026-12-14', '01:23:00', -3.75), '2026-12-14 @ 01:23:00 LT (UTC-03:45)');
});

test('distinguishes below-horizon bodies from unavailable altitude data', () => {
  assert.equal(getAltitudeStatus(12.4), '12.4°');
  assert.equal(getAltitudeStatus(0), 'Below horizon');
  assert.equal(getAltitudeStatus(-4.2), 'Below horizon');
  assert.equal(getAltitudeStatus(null), 'Unavailable');
});

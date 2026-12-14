import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { restoreObserverFromCalculation } from '../src/utils/calculationRestoration';
import { ObserverPosition, SavedCalculation } from '../src/types';

const current: ObserverPosition = {
  lat: 10.07, lon: 76.36, date: '2026-12-14', time: '12:00:00', timezone: 5.5,
};

function calculation(inputParameters: Record<string, unknown>, observerPosition = { lat: 1, lon: 2, timezone: 3 }): Pick<SavedCalculation, 'inputParameters' | 'observerPosition'> {
  return { inputParameters, observerPosition };
}

describe('saved calculation observer restoration', () => {
  it('restores a valid complete observer snapshot', () => {
    assert.deepEqual(restoreObserverFromCalculation(calculation({
      lat: -34.5, lon: 151.2, timezone: -3, date: '2026-01-02', time: '23:59:59',
    }), current), {
      lat: -34.5, lon: 151.2, timezone: -3, date: '2026-01-02', time: '23:59:59',
    });
  });

  it('falls back to the saved observer position when input coordinates are incomplete', () => {
    assert.deepEqual(restoreObserverFromCalculation(calculation({ lat: 91, date: '', time: '25:00' }, {
      lat: 12, lon: 45, timezone: 4,
    }), current), {
      lat: 12, lon: 45, timezone: 4, date: current.date, time: current.time,
    });
  });

  it('falls back to a valid saved timezone when the input timezone is invalid', () => {
    assert.equal(restoreObserverFromCalculation(calculation({ timezone: 15 }, {
      lat: 12, lon: 45, timezone: 4,
    }), current).timezone, 4);
  });

  it('does not apply out-of-range or malformed coordinates and timezone', () => {
    assert.deepEqual(restoreObserverFromCalculation(calculation({
      lat: 999, lon: -181, timezone: 15, date: '2026-02-30', time: 'not-a-time',
    }, { lat: -91, lon: 181, timezone: -15 }), current), current);
  });

  it('supports legacy snapshots with no optional input fields', () => {
    assert.deepEqual(restoreObserverFromCalculation(calculation({}, {
      lat: 0, lon: 0, timezone: 0,
    }), current), {
      lat: 0, lon: 0, timezone: 0, date: current.date, time: current.time,
    });
  });
});

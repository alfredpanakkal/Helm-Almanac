import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isValidObserverCoordinates, isValidUtcOffset, isValidDateString, isValidTimeString, parseBoundedNumber } from '../src/utils/inputValidation';
import { validateLocalBackup, restoreLocalBackup, LOCAL_BACKUP_VERSION } from '../src/utils/backup';
import { loadSavedPositions, savePosition } from '../src/utils/localStore';

describe('local-first input validation', () => {
  it('accepts valid coordinate and UTC offset boundaries', () => {
    assert.equal(isValidObserverCoordinates(-90, 180), true);
    assert.equal(isValidObserverCoordinates(90.01, 0), false);
    assert.equal(isValidObserverCoordinates(0, Number.NaN), false);
    assert.equal(isValidUtcOffset(-14), true);
    assert.equal(isValidUtcOffset(14.1), false);
    assert.equal(isValidDateString('2024-02-29'), true);
    assert.equal(isValidDateString('2025-02-29'), false);
    assert.equal(isValidTimeString('23:59:59'), true);
    assert.equal(isValidTimeString('24:00:00'), false);
  });
  it('rejects empty, malformed and out-of-range numeric input', () => {
    assert.equal(parseBoundedNumber('', 0, 360), null);
    assert.equal(parseBoundedNumber('abc', 0, 360), null);
    assert.equal(parseBoundedNumber('NaN', 0, 360), null);
    assert.equal(parseBoundedNumber('361', 0, 360), null);
    assert.equal(parseBoundedNumber('12.5', 0, 360), 12.5);
  });
});
describe('local backup validation', () => {
  it('accepts a versioned backup with validated observer coordinates', () => {
    assert.equal(validateLocalBackup({ version: LOCAL_BACKUP_VERSION, exportedAt: '2026-12-09T00:00:00.000Z', data: { helm_observer_cache: { lat: 10, lon: 76, timezone: 5.5, date: '2026-12-09', time: '12:00:00' } } }), true);
  });
  it('rejects unsupported versions and invalid saved positions containers', () => {
    assert.equal(validateLocalBackup({ version: 99, exportedAt: 'now', data: {} }), false);
    assert.equal(validateLocalBackup({ version: 1, exportedAt: 'now', data: { helm_positions_cache: {} } }), false);
    assert.equal(validateLocalBackup({ version: 1, exportedAt: 'now', data: { helm_preferences_cache: { theme: 'remote-admin' } } }), false);
    assert.equal(validateLocalBackup({ version: 1, exportedAt: 'now', data: { helm_observer_cache: { lat: 10, lon: 76, timezone: 5.5, date: '2025-02-29', time: '12:00:00' } } }), false);
  });
});

function withMemoryStorage<T>(run: (values: Map<string, string>) => T): T {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, String(value)); },
    removeItem: (key: string) => { values.delete(key); }
  } as unknown as Storage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try { return run(values); }
  finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
}

describe('local backup restore', () => {
  it('restores a valid snapshot and removes data absent from that snapshot', () => {
    withMemoryStorage(values => {
      values.set('helm_calculations_cache', '[{"id":"old"}]');
      const backup = JSON.stringify({
        version: LOCAL_BACKUP_VERSION,
        exportedAt: '2026-12-09T00:00:00.000Z',
        data: {
          helm_positions_cache: [{ id: 'p1', name: 'Cochin', latitude: 10, longitude: 76, timezone: 5.5 }],
          helm_preferences_cache: { theme: 'system' }
        }
      });
      restoreLocalBackup(backup);
      assert.equal(values.has('helm_calculations_cache'), false);
      assert.deepEqual(JSON.parse(values.get('helm_positions_cache') || '[]'), [
        { id: 'p1', name: 'Cochin', latitude: 10, longitude: 76, timezone: 5.5 }
      ]);
    });
  });

  it('does not modify local data when the backup is invalid', () => {
    withMemoryStorage(values => {
      values.set('helm_positions_cache', '[{"id":"existing"}]');
      assert.throws(() => restoreLocalBackup(JSON.stringify({ version: 99, exportedAt: 'now', data: {} })));
      assert.equal(values.get('helm_positions_cache'), '[{"id":"existing"}]');
    });
  });
});

describe('local position storage', () => {
  it('migrates legacy waypoints without deleting the original key', () => {
    withMemoryStorage(values => {
      values.set('helm_saved_waypoints_cache', JSON.stringify([
        { id: 'legacy-1', name: 'Old Anchorage', lat: 10, lon: 76, timezone: 5.5, savedAt: '2026-01-01T00:00:00.000Z' },
        { id: 'invalid-1', name: 'Invalid', lat: 95, lon: 190, timezone: 5.5 }
      ]));
      const positions = loadSavedPositions();
      assert.equal(positions.length, 1);
      assert.equal(positions[0].id, 'legacy-1');
      assert.equal(positions[0].latitude, 10);
      assert.equal(values.has('helm_saved_waypoints_cache'), true);
      assert.equal(JSON.parse(values.get('helm_positions_cache') || '[]').length, 1);
    });
  });

  it('rejects coordinates outside navigational bounds when saving', () => {
    withMemoryStorage(() => {
      assert.throws(() => savePosition('Invalid', 91, 0, 0), RangeError);
      assert.throws(() => savePosition('Invalid', 0, 181, 0), RangeError);
      assert.throws(() => savePosition('Invalid', 0, 0, 15), RangeError);
    });
  });
});

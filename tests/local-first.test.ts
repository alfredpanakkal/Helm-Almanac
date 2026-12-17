import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidObserverCoordinates,
  isValidUtcOffset,
  isValidDateString,
  isValidTimeString,
  parseBoundedNumber
} from '../src/utils/inputValidation';
import {
  validateLocalBackup,
  restoreLocalBackup,
  LOCAL_BACKUP_VERSION
} from '../src/utils/backup';
import { loadSavedPositions, savePosition, loadActiveDeviationCardId, saveActiveDeviationCardId } from '../src/utils/localStore';

function createMemoryStorage() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, String(value)); },
    removeItem: (key: string) => { values.delete(key); }
  } as unknown as Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  return { values, storage };
}

describe('local-first input validation', () => {
  it('accepts valid coordinate, UTC offset, date and time boundaries', () => {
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
    assert.equal(validateLocalBackup({
      version: LOCAL_BACKUP_VERSION,
      exportedAt: '2026-12-09T00:00:00.000Z',
      data: {
        helm_observer_cache: {
          lat: 10, lon: 76, timezone: 5.5, date: '2026-12-09', time: '12:00:00'
        }
      }
    }), true);
  });

  it('rejects unsupported versions, invalid records and invalid preferences', () => {
    assert.equal(validateLocalBackup({ version: 99, exportedAt: 'now', data: {} }), false);
    assert.equal(validateLocalBackup({ version: 1, exportedAt: 'now', data: { helm_positions_cache: {} } }), false);
    assert.equal(validateLocalBackup({ version: 1, exportedAt: 'now', data: { helm_preferences_cache: { theme: 'remote-admin' } } }), false);
    assert.equal(validateLocalBackup({
      version: 1,
      exportedAt: 'now',
      data: { helm_observer_cache: { lat: 10, lon: 76, timezone: 5.5, date: '2025-02-29', time: '12:00:00' } }
    }), false);
  });
});

describe('local backup restore', () => {
  it('restores a valid snapshot and removes data absent from that snapshot', () => {
    const { values, storage } = createMemoryStorage();
    values.set('helm_calculations_cache', '[{"id":"old"}]');
    const backup = JSON.stringify({
      version: LOCAL_BACKUP_VERSION,
      exportedAt: '2026-12-09T00:00:00.000Z',
      data: {
        helm_positions_cache: [{ id: 'p1', name: 'Cochin', latitude: 10, longitude: 76, timezone: 5.5 }],
        helm_preferences_cache: { theme: 'system' }
      }
    });

    restoreLocalBackup(backup, storage);

    assert.equal(values.has('helm_calculations_cache'), false);
    assert.deepEqual(JSON.parse(values.get('helm_positions_cache') || '[]'), [
      { id: 'p1', name: 'Cochin', latitude: 10, longitude: 76, timezone: 5.5 }
    ]);
  });

  it('validates version 2 deviation cards and requires the active card to exist', () => {
    const card = { id: 'ship-1', name: 'MV Test', points: [{ heading: 0, deviation: 1 }, { heading: 180, deviation: -1 }] };
    const backup = { version: 2, exportedAt: '2026-12-14T00:00:00.000Z', data: {
      helm_deviation_cards: [card],
      helm_active_deviation_card: 'ship-1'
    } };
    assert.equal(validateLocalBackup(backup), true);
    assert.equal(validateLocalBackup({ ...backup, data: { ...backup.data, helm_active_deviation_card: 'missing' } }), false);
    assert.equal(validateLocalBackup({ ...backup, data: { helm_active_deviation_card: 'ship-1' } }), false);
    assert.equal(validateLocalBackup({ ...backup, data: { ...backup.data, helm_deviation_cards: [{ ...card, points: [{ heading: 0, deviation: 1 }, { heading: 0, deviation: 2 }] }] } }), false);
  });

  it('keeps device deviation cards when importing a version 1 backup', () => {
    const { values, storage } = createMemoryStorage();
    values.set('helm_deviation_cards', JSON.stringify([{ id: 'ship-1', name: 'MV Test', points: [{ heading: 0, deviation: 1 }, { heading: 180, deviation: -1 }] }]));
    values.set('helm_active_deviation_card', 'ship-1');
    const backup = JSON.stringify({ version: 1, exportedAt: '2026-12-09T00:00:00.000Z', data: { helm_positions_cache: [] } });

    restoreLocalBackup(backup, storage);

    assert.equal(values.get('helm_active_deviation_card'), 'ship-1');
    assert.equal(JSON.parse(values.get('helm_deviation_cards') || '[]')[0].id, 'ship-1');
  });

  it('rolls back earlier writes if a restore fails part-way through', () => {
    const { values, storage } = createMemoryStorage();
    values.set('helm_positions_cache', '[{"id":"keep"}]');
    let shouldFail = true;
    const failingStorage = {
      getItem: storage.getItem,
      removeItem: storage.removeItem,
      setItem: (key: string, value: string) => {
        if (key === 'helm_positions_cache' && shouldFail) {
          shouldFail = false;
          throw new Error('simulated storage quota error');
        }
        storage.setItem(key, value);
      }
    } as unknown as Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
    const backup = JSON.stringify({
      version: LOCAL_BACKUP_VERSION,
      exportedAt: '2026-12-09T00:00:00.000Z',
      data: { helm_positions_cache: [{ id: 'replacement', name: 'New', latitude: 10, longitude: 76, timezone: 5.5 }] }
    });

    assert.throws(() => restoreLocalBackup(backup, failingStorage));
    assert.equal(values.get('helm_positions_cache'), '[{"id":"keep"}]');
  });

  it('does not modify local data when the backup is invalid', () => {
    const { values, storage } = createMemoryStorage();
    values.set('helm_positions_cache', '[{"id":"existing"}]');

    assert.throws(() => restoreLocalBackup(JSON.stringify({ version: 99, exportedAt: 'now', data: {} }), storage));
    assert.equal(values.get('helm_positions_cache'), '[{"id":"existing"}]');
  });
});

describe('active deviation card selection', () => {
  it('persists and clears the selected card ID in local storage', () => {
    const { values, storage } = createMemoryStorage();
    values.set('helm_deviation_cards', JSON.stringify([{ id: 'ship-1', name: 'MV Test', points: [{ heading: 0, deviation: 1 }, { heading: 180, deviation: -1 }], createdAt: '2026-01-01', updatedAt: '2026-01-01' }]));
    saveActiveDeviationCardId('ship-1', storage as Pick<Storage, 'setItem'>);
    assert.equal(loadActiveDeviationCardId(storage), 'ship-1');
    saveActiveDeviationCardId('', storage as Pick<Storage, 'setItem'>);
    assert.equal(loadActiveDeviationCardId(storage), '');
  });
});

describe('local position storage', () => {
  it('migrates legacy waypoints without deleting the original key', () => {
    const { values, storage } = createMemoryStorage();
    values.set('helm_saved_waypoints_cache', JSON.stringify([
      { id: 'legacy-1', name: 'Old Anchorage', lat: 10, lon: 76, timezone: 5.5, savedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'invalid-1', name: 'Invalid', lat: 95, lon: 190, timezone: 5.5 }
    ]));

    const positions = loadSavedPositions(storage);

    assert.equal(positions.length, 1);
    assert.equal(positions[0].id, 'legacy-1');
    assert.equal(positions[0].latitude, 10);
    assert.equal(values.has('helm_saved_waypoints_cache'), true);
    assert.equal(JSON.parse(values.get('helm_positions_cache') || '[]').length, 1);
  });

  it('rejects coordinates outside navigational bounds when saving', () => {
    assert.throws(() => savePosition('Invalid', 91, 0, 0), RangeError);
    assert.throws(() => savePosition('Invalid', 0, 181, 0), RangeError);
    assert.throws(() => savePosition('Invalid', 0, 0, 15), RangeError);
  });
});

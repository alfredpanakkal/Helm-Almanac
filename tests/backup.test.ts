import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createLocalBackup,
  restoreLocalBackup,
  validateLocalBackup,
} from '../src/utils/backup';
import {
  loadSightCalculationDefaults,
  saveSightCalculationDefaults,
  STORAGE_KEYS,
} from '../src/utils/localStore';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
  clear() { this.values.clear(); }
}

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const storage = new MemoryStorage();

afterEach(() => {
  storage.clear();
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete (globalThis as { localStorage?: Storage }).localStorage;
});

describe('portable backup of sight calculation defaults', () => {
  it('exports and restores height-of-eye and index-correction defaults', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    const defaults = { heightOfEyeMeters: 24.5, indexCorrectionMinutes: -1.2 };
    saveSightCalculationDefaults(defaults, storage as unknown as Storage);

    const backup = createLocalBackup();
    const parsed = JSON.parse(backup);
    assert.equal(parsed.version, 3);
    assert.deepEqual(parsed.data[STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS], defaults);
    assert.equal(validateLocalBackup(parsed), true);

    saveSightCalculationDefaults({ heightOfEyeMeters: 5, indexCorrectionMinutes: 0 }, storage as unknown as Storage);
    restoreLocalBackup(backup, storage as unknown as Storage);
    assert.deepEqual(loadSightCalculationDefaults(storage as unknown as Storage), defaults);
  });

  it('preserves current sight defaults when restoring a version 2 backup', () => {
    const defaults = { heightOfEyeMeters: 18, indexCorrectionMinutes: 0.4 };
    saveSightCalculationDefaults(defaults, storage as unknown as Storage);
    const version2 = {
      version: 2,
      exportedAt: '2026-12-17T00:00:00.000Z',
      data: {
        helm_positions_cache: [],
        helm_calculations_cache: [],
        helm_history_cache: [],
        helm_vessels_cache: [],
        helm_preferences_cache: {},
        helm_deviation_cards: [],
        helm_active_deviation_card: '',
      },
    };

    assert.equal(validateLocalBackup(version2), true);
    restoreLocalBackup(JSON.stringify(version2), storage as unknown as Storage);
    assert.deepEqual(loadSightCalculationDefaults(storage as unknown as Storage), defaults);
  });

  it('rejects out-of-range sight defaults in a version 3 backup', () => {
    const invalid = {
      version: 3,
      exportedAt: '2026-12-17T00:00:00.000Z',
      data: {
        [STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS]: {
          heightOfEyeMeters: 250,
          indexCorrectionMinutes: 0,
        },
      },
    };
    assert.equal(validateLocalBackup(invalid), false);
  });
});

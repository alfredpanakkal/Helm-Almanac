import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadSightCalculationDefaults, saveSightCalculationDefaults, STORAGE_KEYS } from '../src/utils/localStore';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

describe('local sight-calculation defaults', () => {
  it('returns safe defaults when nothing has been saved', () => {
    const storage = new MemoryStorage();
    assert.deepEqual(loadSightCalculationDefaults(storage as unknown as Storage), {
      heightOfEyeMeters: 15,
      indexCorrectionMinutes: 0,
    });
  });

  it('saves and reloads valid instrument defaults locally', () => {
    const storage = new MemoryStorage();
    saveSightCalculationDefaults({ heightOfEyeMeters: 8.5, indexCorrectionMinutes: -1.2 }, storage as unknown as Storage);
    assert.deepEqual(loadSightCalculationDefaults(storage as unknown as Storage), {
      heightOfEyeMeters: 8.5,
      indexCorrectionMinutes: -1.2,
    });
    assert.notEqual(STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS, STORAGE_KEYS.PREFERENCES);
  });

  it('rejects invalid values and safely falls back from corrupt stored data', () => {
    const storage = new MemoryStorage();
    assert.throws(() => saveSightCalculationDefaults({ heightOfEyeMeters: 201, indexCorrectionMinutes: 0 }, storage as unknown as Storage), RangeError);
    storage.setItem(STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS, '{bad json');
    assert.deepEqual(loadSightCalculationDefaults(storage as unknown as Storage), {
      heightOfEyeMeters: 15,
      indexCorrectionMinutes: 0,
    });
  });
});

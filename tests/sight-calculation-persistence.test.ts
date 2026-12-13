import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteCalculation,
  loadRecentHistory,
  loadSavedCalculations,
  saveCalculation,
  STORAGE_KEYS,
} from '../src/utils/localStore';

class MemoryStorage {
  private values = new Map<string, string>();
  failKey: string | null = null;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (key === this.failKey) throw new Error('Storage quota exceeded');
    this.values.set(key, value);
  }
  removeItem(key: string) { this.values.delete(key); }
  clear() { this.values.clear(); this.failKey = null; }
}

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const storage = new MemoryStorage();

function installStorage(): void {
  storage.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage as unknown as Storage,
  });
}

afterEach(() => {
  storage.clear();
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete (globalThis as { localStorage?: Storage }).localStorage;
});

describe('sight calculation persistence lifecycle', () => {
  it('round-trips the complete input and result snapshot without normalising overrides', () => {
    installStorage();
    const inputParameters = {
      mode: 'reduction',
      body: 'moon',
      correctionConvention: 'uk',
      hsDegrees: '35',
      indexCorrectionMinutes: '1.2',
      heightOfEyeMeters: '9',
      pressureHpa: '1010',
      temperatureCelsius: '10',
      limb: 'lower',
      horizontalParallaxMinutes: '57.5',
      horizontalParallaxSource: 'manual',
      semidiameterMinutes: '',
      semidiameterSource: 'manual',
      refractionMinutes: '-1.42',
      refractionSource: 'nautical-almanac',
    };
    const resultSummary = {
      correctionConvention: 'uk',
      rows: [{ label: 'Observed altitude (Ho)', value: '35.9550°' }],
      correction: {
        hsDegrees: 35,
        haDegrees: 34.932,
        hoDegrees: 35.9550119471,
        totalCorrectionMinutes: 57.3007168251,
        mainCorrectionMinutes: 61.3807168251,
        corrections: [
          { kind: 'index', label: 'Index correction', valueMinutes: 1.2, source: 'manual' },
          { kind: 'parallax', label: 'Parallax in altitude', valueMinutes: 47.1396308592, source: 'computed' },
        ],
      },
    };

    const saved = saveCalculation(
      'Sight · Moon',
      'sight',
      '2026-07-19T00:00:00.000Z',
      { lat: 10.07, lon: 76.36, timezone: 5.5 },
      inputParameters,
      resultSummary,
      'Local calculation snapshot',
    );

    const loaded = loadSavedCalculations();
    assert.equal(loaded.length, 1);
    assert.deepEqual(loaded[0], saved);
    assert.deepEqual(loaded[0].inputParameters, inputParameters);
    assert.deepEqual(loaded[0].resultSummary, resultSummary);
    assert.equal(loaded[0].inputParameters.correctionConvention, 'uk');
    assert.equal(loaded[0].inputParameters.horizontalParallaxMinutes, '57.5');
    assert.equal(loaded[0].inputParameters.refractionSource, 'nautical-almanac');
    assert.equal(storage.getItem(STORAGE_KEYS.CALCULATIONS) !== null, true);
    assert.equal(storage.getItem(STORAGE_KEYS.HISTORY) !== null, true);
  });

  it('deletes only the selected saved calculation', () => {
    installStorage();
    const first = saveCalculation('Sight A', 'sight', '2026-01-01T00:00:00.000Z',
      { lat: 0, lon: 0 }, { correctionConvention: 'us' }, { ho: 20 });
    const second = saveCalculation('Sight B', 'sight', '2026-01-02T00:00:00.000Z',
      { lat: 1, lon: 1 }, { correctionConvention: 'uk' }, { ho: 30 });

    deleteCalculation(first.id);
    const remaining = loadSavedCalculations();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].id, second.id);
    assert.equal(loadRecentHistory().length, 2);
  });

  it('does not create a cloud or authentication dependency for saved calculations', () => {
    installStorage();
    saveCalculation('Local sight', 'sight', '2026-01-01T00:00:00.000Z',
      { lat: 0, lon: 0 }, { correctionConvention: 'us' }, { ho: 20 });
    assert.equal(storage.getItem(STORAGE_KEYS.CALCULATIONS) !== null, true);
    assert.equal(storage.getItem(STORAGE_KEYS.PREFERENCES), null);
    assert.equal(storage.getItem('firebase'), null);
  });

  it('does not report a calculation as saved when browser storage rejects the write', () => {
    installStorage();
    storage.failKey = STORAGE_KEYS.CALCULATIONS;
    assert.throws(() => saveCalculation(
      'Unsaved sight',
      'sight',
      '2026-01-03T00:00:00.000Z',
      { lat: 0, lon: 0 },
      { correctionConvention: 'us' },
      { ho: 25 },
    ), /Could not save the calculation to browser storage/);
    assert.equal(loadSavedCalculations().length, 0);
    assert.equal(loadRecentHistory().length, 0);
  });
});

import assert from 'node:assert/strict';
import testCase from 'node:test';
import { createRestoreRequest, shouldApplyCompassRestore } from '../src/utils/restoreRequest';

const savedCalculation = {
  id: 'saved-calculation-1',
  title: 'Quick Compass Error',
  type: 'compass' as const,
  dateTime: '2026-12-14 12:00:00',
  observerPosition: { lat: 10.07, lon: 76.36, timezone: 5.5 },
  inputParameters: { quickTrueBearing: '120', quickGyroBearing: '118' },
  resultSummary: { deviation: '2.0E' },
  createdAt: '2026-12-14T12:00:00.000Z',
  updatedAt: '2026-12-14T12:00:00.000Z',
};

testCase('each restore of the same saved calculation gets a distinct request id', () => {
  const firstRestore = createRestoreRequest(savedCalculation, 1);
  const secondRestore = createRestoreRequest(savedCalculation, 2);

  assert.notEqual(firstRestore.id, secondRestore.id);
  assert.equal(firstRestore.id, 'saved-calculation-1:1');
  assert.equal(secondRestore.id, 'saved-calculation-1:2');
});

testCase('restore request preserves all saved values without mutating the stored calculation', () => {
  const original = structuredClone(savedCalculation);
  const restored = createRestoreRequest(savedCalculation, 1);

  assert.deepEqual(savedCalculation, original);
  assert.deepEqual(restored.inputParameters, savedCalculation.inputParameters);
  assert.deepEqual(restored.resultSummary, savedCalculation.resultSummary);
  assert.deepEqual(restored.observerPosition, savedCalculation.observerPosition);
  assert.notEqual(restored, savedCalculation);
});


testCase('restoring a different saved calculation keeps its own record identity and values', () => {
  const otherCalculation = {
    ...savedCalculation,
    id: 'saved-calculation-2',
    title: 'Amplitude Compass Error',
    inputParameters: { method: 'amplitude', ampBody: 'sun', ampObsBearing: '070' },
  };
  const restored = createRestoreRequest(otherCalculation, 3);

  assert.equal(restored.id, 'saved-calculation-2:3');
  assert.equal(restored.title, 'Amplitude Compass Error');
  assert.deepEqual(restored.inputParameters, otherCalculation.inputParameters);
  assert.equal(otherCalculation.id, 'saved-calculation-2');
});

testCase('fresh Almanac azimuth prevents a stale Compass restore from being applied', () => {
  const staleRestore = createRestoreRequest(savedCalculation, 4);

  assert.equal(shouldApplyCompassRestore(staleRestore, true), false);
  assert.equal(shouldApplyCompassRestore(staleRestore, false), true);
  assert.equal(shouldApplyCompassRestore(null, false), false);
});

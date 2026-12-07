import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBoundedNumber } from '../src/utils/inputValidation';
import { removeProcessedQueueItems } from '../src/utils/syncQueue';
import type { SyncQueueItem } from '../src/types';

test('bounded number parser rejects empty, invalid and out-of-range input', () => {
  assert.equal(parseBoundedNumber('', 0, 360), null);
  assert.equal(parseBoundedNumber('abc', 0, 360), null);
  assert.equal(parseBoundedNumber('NaN', 0, 360), null);
  assert.equal(parseBoundedNumber('361', 0, 360), null);
});

test('bounded number parser accepts valid boundary and decimal input', () => {
  assert.equal(parseBoundedNumber('0', 0, 360), 0);
  assert.equal(parseBoundedNumber('360', 0, 360), 360);
  assert.equal(parseBoundedNumber('12.5', 0, 360), 12.5);
});

test('sync queue reconciliation preserves newer edits to the same record', () => {
  const original: SyncQueueItem = { id: 'p1', collection: 'positions', action: 'upsert', data: {}, timestamp: 't1' };
  const newer: SyncQueueItem = { ...original, data: { name: 'new' }, timestamp: 't2' };
  const unrelated: SyncQueueItem = { id: 'p2', collection: 'positions', action: 'delete', data: null, timestamp: 't3' };
  assert.deepEqual(removeProcessedQueueItems([newer, unrelated], [original]), [newer, unrelated]);
  assert.deepEqual(removeProcessedQueueItems([original, unrelated], [original]), [unrelated]);
});

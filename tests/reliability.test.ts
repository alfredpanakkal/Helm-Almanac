import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBoundedNumber } from '../src/utils/inputValidation';
import { removeProcessedQueueItems, mergeLatestLocalRecords } from '../src/utils/syncQueue';
import type { SyncQueueItem } from '../src/types';
import { migrateStorageScope, scopedStorageKey, fingerprintStorageValues, mergeLegacyWaypoints, LEGACY_WAYPOINTS_MIGRATION_KEY } from '../src/utils/storageScope';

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
  const newer: SyncQueueItem = { ...original, data: { name: 'new' }, timestamp: 't1' };
  const unrelated: SyncQueueItem = { id: 'p2', collection: 'positions', action: 'delete', data: null, timestamp: 't3' };
  assert.deepEqual(removeProcessedQueueItems([newer, unrelated], [original]), [newer, unrelated]);
  assert.deepEqual(removeProcessedQueueItems([original, unrelated], [original]), [unrelated]);
});

test('storage migration imports guest data only after explicit consent', () => {
  const legacyKey = 'helm_positions_cache';
  const values = new Map<string, string>([
    [legacyKey, JSON.stringify([{ id: 'guest-1', updatedAt: '2026-01-01T00:00:00.000Z' }])]
  ]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); }
  };

  migrateStorageScope(storage, [legacyKey], 'user-a', false);
  assert.equal(values.has(scopedStorageKey(legacyKey, 'user:user-a')), false);
  assert.ok(values.has(legacyKey), 'guest source remains untouched');

  migrateStorageScope(storage, [legacyKey], 'user-a', true);
  assert.deepEqual(
    JSON.parse(values.get(scopedStorageKey(legacyKey, 'user:user-a')) || '[]'),
    [{ id: 'guest-1', updatedAt: '2026-01-01T00:00:00.000Z' }]
  );
  assert.ok(values.has(legacyKey), 'guest source remains available after import');
});

test('storage migration merges records by ID and keeps the newer version', () => {
  const key = 'helm_positions_cache';
  const values = new Map<string, string>([
    [key, JSON.stringify([
      { id: 'same', name: 'Guest old', updatedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'guest-only', name: 'Guest only', updatedAt: '2026-01-02T00:00:00.000Z' }
    ])],
    [scopedStorageKey(key, 'user:user-a'), JSON.stringify([
      { id: 'same', name: 'Account newer', updatedAt: '2026-02-01T00:00:00.000Z' },
      { id: 'account-only', name: 'Account only', updatedAt: '2026-01-03T00:00:00.000Z' }
    ])],
  ]);
  const storage = {
    getItem: (storageKey: string) => values.get(storageKey) ?? null,
    setItem: (storageKey: string, value: string) => { values.set(storageKey, value); }
  };

  migrateStorageScope(storage, [key], 'user-a', true);
  const merged = JSON.parse(values.get(scopedStorageKey(key, 'user:user-a')) || '[]');
  assert.equal(merged.length, 3);
  assert.equal(merged.find((item: { id: string }) => item.id === 'same').name, 'Account newer');
  assert.ok(merged.some((item: { id: string }) => item.id === 'guest-only'));
  assert.ok(merged.some((item: { id: string }) => item.id === 'account-only'));
});

test('cloud reconciliation preserves edits made after the remote pull began', () => {
  const remote = [
    { id: 'same', name: 'Remote old', updatedAt: '2026-01-01T00:00:00.000Z', syncStatus: 'synced' },
    { id: 'remote-only', name: 'Remote only', updatedAt: '2026-01-01T00:00:00.000Z', syncStatus: 'synced' }
  ];
  const latestLocal = [
    { id: 'same', name: 'Local pending edit', updatedAt: '2026-01-02T00:00:00.000Z', syncStatus: 'pending' },
    { id: 'local-only', name: 'Local only', updatedAt: '2026-01-02T00:00:00.000Z', syncStatus: 'pending' }
  ];
  const merged = mergeLatestLocalRecords(remote, latestLocal, new Set());
  assert.equal(merged.find(item => item.id === 'same')?.name, 'Local pending edit');
  assert.ok(merged.some(item => item.id === 'remote-only'));
  assert.ok(merged.some(item => item.id === 'local-only'));
});

test('cloud reconciliation applies pending delete tombstones and prevents resurrection', () => {
  const remote = [{ id: 'deleted', name: 'Stale remote copy', updatedAt: '2026-01-01T00:00:00.000Z', syncStatus: 'synced' }];
  const latestLocal = [{ id: 'deleted', name: 'Deleted locally', updatedAt: '2026-01-02T00:00:00.000Z', syncStatus: 'pending' }];
  const merged = mergeLatestLocalRecords(remote, latestLocal, new Set(['deleted']));
  assert.deepEqual(merged, []);
});

test('guest data fingerprint is order-independent and changes when saved data changes', () => {
  const first = fingerprintStorageValues([
    ['helm_positions_cache', '[{"id":"p1"}]'],
    ['helm_calculations_cache', '[]']
  ]);
  const sameValuesDifferentOrder = fingerprintStorageValues([
    ['helm_calculations_cache', '[]'],
    ['helm_positions_cache', '[{"id":"p1"}]']
  ]);
  const changed = fingerprintStorageValues([
    ['helm_positions_cache', '[{"id":"p2"}]'],
    ['helm_calculations_cache', '[]']
  ]);
  assert.equal(first, sameValuesDifferentOrder);
  assert.notEqual(first, changed);
});

test('legacy waypoint migration merges into existing positions and ignores invalid coordinates', () => {
  const current: Array<{ id: string; name: string; updatedAt?: string; latitude?: number }> = [{ id: 'same', name: 'Account position', updatedAt: '2026-02-01T00:00:00.000Z' }];
  const legacy = [
    { id: 'same', name: 'Older guest copy', lat: 10, lon: 20, savedAt: '2026-01-01T00:00:00.000Z' },
    { id: 'guest-waypoint', name: 'Guest waypoint', lat: 11, lon: 21, savedAt: '2026-01-02T00:00:00.000Z' },
    { id: 'invalid-waypoint', name: 'Invalid', lat: 95, lon: 21, savedAt: '2026-01-03T00:00:00.000Z' }
  ];
  const merged = mergeLegacyWaypoints(current, legacy);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(item => item.id === 'same')?.name, 'Account position');
  assert.equal(merged.find(item => item.id === 'guest-waypoint')?.latitude, 11);
});

test('account import merges legacy waypoints directly into saved positions', () => {
  const legacyKey = 'helm_saved_waypoints_cache';
  const positionsKey = scopedStorageKey('helm_positions_cache', 'user:user-a');
  const values = new Map<string, string>([
    [legacyKey, JSON.stringify([{ id: 'wp1', name: 'Guest waypoint', lat: 10, lon: 20 }])],
    [positionsKey, JSON.stringify([{ id: 'account-position', name: 'Account position', latitude: 1, longitude: 2 }])]
  ]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); }
  };
  migrateStorageScope(storage, [legacyKey], 'user-a', true);
  const positions = JSON.parse(values.get(positionsKey) || '[]');
  assert.equal(positions.length, 2);
  assert.ok(positions.some((item: { id: string }) => item.id === 'wp1'));
  assert.ok(positions.some((item: { id: string }) => item.id === 'account-position'));
  assert.ok(values.has(legacyKey), 'guest legacy source remains untouched');
});

test('account import preserves legacy waypoints without IDs', () => {
  const key = 'helm_saved_waypoints_cache';
  const positionsKey = scopedStorageKey('helm_positions_cache', 'user:user-a');
  const values = new Map<string, string>([
    [key, JSON.stringify([{ name: 'Guest legacy', lat: 10, lon: 20, savedAt: '2026-01-01T00:00:00.000Z' }])],
    [positionsKey, JSON.stringify([{ id: 'account-waypoint', name: 'Account waypoint', latitude: 1, longitude: 2 }])]
  ]);
  const storage = {
    getItem: (storageKey: string) => values.get(storageKey) ?? null,
    setItem: (storageKey: string, value: string) => { values.set(storageKey, value); }
  };
  migrateStorageScope(storage, [key], 'user-a', true);
  const imported = JSON.parse(values.get(positionsKey) || '[]');
  assert.equal(imported.length, 2);
  assert.ok(imported.some((item: { name: string }) => item.name === 'Guest legacy'));
});

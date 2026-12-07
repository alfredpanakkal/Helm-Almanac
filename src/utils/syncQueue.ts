import type { SyncQueueItem } from '../types';

export function removeProcessedQueueItems(currentQueue: SyncQueueItem[], processedItems: SyncQueueItem[]): SyncQueueItem[] {
  const processedKeys = new Set(processedItems.map(item => item.collection + ':' + item.id + ':' + item.timestamp));
  return currentQueue.filter(item => !processedKeys.has(item.collection + ':' + item.id + ':' + item.timestamp));
}

/**
 * Reconcile a remote snapshot with the latest local cache after an async fetch.
 * Local pending edits win, and pending delete tombstones prevent resurrection.
 */
export function mergeLatestLocalRecords<T extends { id: string; updatedAt?: string; syncStatus?: string }>(
  mergedRecords: T[],
  latestLocalRecords: T[],
  pendingDeleteIds: Set<string>
): T[] {
  const records = new Map(mergedRecords.map(record => [record.id, record]));

  for (const id of pendingDeleteIds) records.delete(id);

  for (const local of latestLocalRecords) {
    if (pendingDeleteIds.has(local.id)) continue;
    const current = records.get(local.id);
    const localTime = Date.parse(local.updatedAt || '') || 0;
    const currentTime = Date.parse(current?.updatedAt || '') || 0;
    if (!current || local.syncStatus !== 'synced' || localTime >= currentTime) {
      records.set(local.id, local);
    }
  }

  return Array.from(records.values());
}

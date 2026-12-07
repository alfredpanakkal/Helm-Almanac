import type { SyncQueueItem } from '../types';

export function removeProcessedQueueItems(currentQueue: SyncQueueItem[], processedItems: SyncQueueItem[]): SyncQueueItem[] {
  const processedKeys = new Set(processedItems.map(item => item.collection + ':' + item.id + ':' + item.timestamp));
  return currentQueue.filter(item => !processedKeys.has(item.collection + ':' + item.id + ':' + item.timestamp));
}

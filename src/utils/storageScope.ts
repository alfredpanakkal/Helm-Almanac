export type StorageAdapter = Pick<Storage, 'getItem' | 'setItem'>;

export function scopedStorageKey(key: string, scope: string): string {
  return key + '::' + scope;
}

function mergeStoredValue(key: string, existingRaw: string | null, incomingRaw: string): string {
  if (existingRaw === null) return incomingRaw;

  try {
    const existing = JSON.parse(existingRaw);
    const incoming = JSON.parse(incomingRaw);
    if (Array.isArray(existing) && Array.isArray(incoming)) {
      const merged = new Map<string, Record<string, unknown>>();
      for (const item of existing) {
        if (item && typeof item.id === 'string') {
          const itemKey = key === 'helm_sync_queue' ? String(item.collection) + ':' + item.id : item.id;
          merged.set(itemKey, item);
        }
      }
      for (const item of incoming) {
        if (!item || typeof item.id !== 'string') continue;
        const itemKey = key === 'helm_sync_queue' ? String(item.collection) + ':' + item.id : item.id;
        const current = merged.get(itemKey);
        const currentTime = Date.parse(String(current?.updatedAt || current?.timestamp || '')) || 0;
        const incomingTime = Date.parse(String(item.updatedAt || item.timestamp || '')) || 0;
        if (!current || incomingTime > currentTime) merged.set(itemKey, item);
      }
      return JSON.stringify(Array.from(merged.values()));
    }

    if (existing && incoming && typeof existing === 'object' && typeof incoming === 'object') {
      const existingTime = Date.parse(String(existing.updatedAt || '')) || 0;
      const incomingTime = Date.parse(String(incoming.updatedAt || '')) || 0;
      return incomingTime > existingTime ? incomingRaw : existingRaw;
    }
  } catch {
    // Keep the existing account value if either payload is malformed.
  }
  return existingRaw;
}

/**
 * Import legacy guest records into a user namespace only after explicit consent.
 * The original keys remain untouched as the guest workspace and recovery copy.
 */
export function migrateStorageScope(
  storage: StorageAdapter,
  keys: string[],
  userId: string | null,
  importGuestData: boolean
): void {
  if (!userId || !importGuestData) return;

  const userScope = 'user:' + userId;
  for (const key of keys) {
    const guestValue = storage.getItem(key);
    if (guestValue === null) continue;
    const userKey = scopedStorageKey(key, userScope);
    storage.setItem(userKey, mergeStoredValue(key, storage.getItem(userKey), guestValue));
  }
}

export function fingerprintStorageValues(values: Array<[string, string | null]>): string {
  const source = values.slice().sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + ':' + (value ?? '')).join('|');
  let hash = 2166136261;
  for (let index = 0; index < source.length; index++) {
    hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(36);
}

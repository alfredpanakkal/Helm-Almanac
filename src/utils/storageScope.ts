export const LEGACY_STORAGE_MIGRATION_KEY = 'helm_storage_scope_migrated_v1';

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
    // Keep the existing value when either payload is malformed.
  }
  return existingRaw;
}

/**
 * Copies legacy guest data into an isolated guest namespace, then optionally
 * imports that guest snapshot into a signed-in user's namespace.
 *
 * Existing target records are merged by ID and newest timestamp; no source
 * key is deleted and no existing target record is silently overwritten.
 */
export function migrateStorageScope(
  storage: StorageAdapter,
  keys: string[],
  userId: string | null,
  importGuestData: boolean
): void {
  const guestScope = 'guest';
  const migrated = storage.getItem(LEGACY_STORAGE_MIGRATION_KEY) === 'true';

  if (!migrated) {
    for (const key of keys) {
      const guestKey = scopedStorageKey(key, guestScope);
      const legacyValue = storage.getItem(key);
      if (legacyValue !== null) {
        storage.setItem(guestKey, mergeStoredValue(key, storage.getItem(guestKey), legacyValue));
      }
    }
    storage.setItem(LEGACY_STORAGE_MIGRATION_KEY, 'true');
  }

  if (userId && importGuestData) {
    const userScope = 'user:' + userId;
    for (const key of keys) {
      const guestValue = storage.getItem(scopedStorageKey(key, guestScope));
      if (guestValue === null) continue;
      const userKey = scopedStorageKey(key, userScope);
      storage.setItem(userKey, mergeStoredValue(key, storage.getItem(userKey), guestValue));
    }
  }
}

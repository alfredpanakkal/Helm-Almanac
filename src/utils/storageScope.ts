export const LEGACY_STORAGE_MIGRATION_KEY = 'helm_storage_scope_migrated_v1';

export type StorageAdapter = Pick<Storage, 'getItem' | 'setItem'>;

export function scopedStorageKey(key: string, scope: string): string {
  return key + '::' + scope;
}

/**
 * Copies legacy guest data into an isolated guest namespace, then optionally
 * imports that guest snapshot into a signed-in user's namespace.
 *
 * Existing target values are never overwritten. Legacy keys are retained as
 * a recovery copy; the migration marker only changes which namespace is active.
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
      if (storage.getItem(guestKey) !== null) continue;
      const legacyValue = storage.getItem(key);
      if (legacyValue !== null) storage.setItem(guestKey, legacyValue);
    }
    storage.setItem(LEGACY_STORAGE_MIGRATION_KEY, 'true');
  }

  if (userId && importGuestData) {
    const userScope = 'user:' + userId;
    for (const key of keys) {
      const userKey = scopedStorageKey(key, userScope);
      if (storage.getItem(userKey) !== null) continue;
      const guestValue = storage.getItem(scopedStorageKey(key, guestScope));
      if (guestValue !== null) storage.setItem(userKey, guestValue);
    }
  }
}

export type StorageAdapter = Pick<Storage, 'getItem' | 'setItem'>;
export const LEGACY_WAYPOINTS_MIGRATION_KEY = 'helm_waypoints_migrated_v1';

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
      const itemKey = (item: any, index: number) => {
        if (key === 'helm_sync_queue') return String(item.collection) + ':' + String(item.id);
        if (typeof item.id === 'string') return item.id;
        if (key === 'helm_saved_waypoints_cache') {
          return ['legacy', item.name || '', item.lat ?? item.latitude ?? '', item.lon ?? item.longitude ?? '', item.savedAt || item.updatedAt || index].join(':');
        }
        return null;
      };
      existing.forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        const id = itemKey(item, index);
        if (id) merged.set(id, item);
      });
      incoming.forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        const id = itemKey(item, index);
        if (!id) return;
        const current = merged.get(id);
        const currentTime = Date.parse(String(current?.updatedAt || current?.timestamp || '')) || 0;
        const incomingTime = Date.parse(String(item.updatedAt || item.timestamp || '')) || 0;
        if (!current || incomingTime > currentTime) merged.set(id, item);
      });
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
    if (key === 'helm_saved_waypoints_cache') {
      const legacyWaypoints = JSON.parse(guestValue);
      if (!Array.isArray(legacyWaypoints)) continue;
      const positionsKey = scopedStorageKey('helm_positions_cache', userScope);
      const positionsRaw = storage.getItem(positionsKey);
      const positions = positionsRaw ? JSON.parse(positionsRaw) : [];
      storage.setItem(positionsKey, JSON.stringify(mergeLegacyWaypoints(positions, legacyWaypoints)));
      continue;
    }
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

export interface LegacyWaypointRecord {
  id?: string;
  name?: string;
  lat: number;
  lon: number;
  timezone?: number;
  savedAt?: string;
  updatedAt?: string;
  notes?: string;
}

export function mergeLegacyWaypoints<T extends { id: string; updatedAt?: string }>(
  positions: T[],
  legacyWaypoints: LegacyWaypointRecord[]
): T[] {
  const records = new Map(positions.map(position => [position.id, position]));

  legacyWaypoints.forEach((waypoint, index) => {
    if (!Number.isFinite(waypoint.lat) || waypoint.lat < -90 || waypoint.lat > 90 ||
        !Number.isFinite(waypoint.lon) || waypoint.lon < -180 || waypoint.lon > 180) return;

    const timestamp = waypoint.updatedAt || waypoint.savedAt || new Date(0).toISOString();
    const id = typeof waypoint.id === 'string' && waypoint.id.trim()
      ? waypoint.id
      : 'migrated_' + index + '_' + timestamp.replace(/[^0-9]/g, '');
    const migrated = {
      id,
      name: waypoint.name?.trim() || 'Waypoint',
      latitude: waypoint.lat,
      longitude: waypoint.lon,
      timezone: waypoint.timezone ?? 0,
      source: 'MANUAL',
      notes: waypoint.notes,
      createdAt: waypoint.savedAt || timestamp,
      updatedAt: timestamp,
      syncStatus: 'pending'
    } as unknown as T;

    const current = records.get(id);
    const currentTime = Date.parse(current?.updatedAt || '') || 0;
    const incomingTime = Date.parse(timestamp) || 0;
    if (!current || incomingTime > currentTime) records.set(id, migrated);
  });

  return Array.from(records.values());
}

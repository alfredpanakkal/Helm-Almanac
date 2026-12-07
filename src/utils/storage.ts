import { ObserverPosition, SavedPosition, PositionSource } from '../types';
import { 
  loadSavedPositions, 
  savePosition, 
  deletePosition,
  getScopedStorageKey
} from './syncEngine';

export interface SavedWaypoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  timezone: number;
  savedAt: string;
  source?: PositionSource;
  notes?: string;
  syncStatus?: 'synced' | 'pending' | 'failed';
}

const STORAGE_KEYS = {
  OBSERVER: 'helm_observer_cache',
  WAYPOINTS: 'helm_saved_waypoints_cache',
  ACTIVE_TAB: 'helm_active_tab_cache'
};

export const loadCachedObserver = (): ObserverPosition | null => {
  try {
    const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.OBSERVER));
    if (!data) return null;
    const parsed = JSON.parse(data);
    if (
      Number.isFinite(parsed.lat) && parsed.lat >= -90 && parsed.lat <= 90 &&
      Number.isFinite(parsed.lon) && parsed.lon >= -180 && parsed.lon <= 180 &&
      typeof parsed.date === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(parsed.date) &&
      typeof parsed.time === 'string' && /^\\d{2}:\\d{2}(:\\d{2})?$/.test(parsed.time) &&
      Number.isFinite(parsed.timezone) && parsed.timezone >= -14 && parsed.timezone <= 14
    ) {
      return parsed as ObserverPosition;
    }
  } catch (e) {
    console.warn('Failed to load observer position from localStorage:', e);
  }
  return null;
};

export const saveCachedObserver = (observer: ObserverPosition): void => {
  try {
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.OBSERVER), JSON.stringify(observer));
  } catch (e) {
    console.warn('Failed to save observer position to localStorage:', e);
  }
};

export const loadCachedWaypoints = (): SavedWaypoint[] => {
  try {
    const positions = loadSavedPositions();
    if (positions.length > 0) {
      return positions.map(p => ({
        id: p.id,
        name: p.name,
        lat: p.latitude,
        lon: p.longitude,
        timezone: p.timezone,
        savedAt: p.createdAt,
        source: p.source,
        notes: p.notes,
        syncStatus: p.syncStatus
      }));
    }

    const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.WAYPOINTS));
    if (!data) return [];
    const waypoints = JSON.parse(data) as SavedWaypoint[];
    return Array.isArray(waypoints) ? waypoints.filter(wp =>
      Number.isFinite(wp.lat) && wp.lat >= -90 && wp.lat <= 90 &&
      Number.isFinite(wp.lon) && wp.lon >= -180 && wp.lon <= 180
    ) : [];
  } catch (e) {
    console.warn('Failed to load waypoints from localStorage:', e);
    return [];
  }
};

export const saveWaypointToCache = (
  name: string, 
  lat: number, 
  lon: number, 
  timezone: number, 
  source: PositionSource = 'MANUAL',
  notes?: string
): SavedWaypoint[] => {
  try {
    // Save through syncEngine for local-first persistence & cloud sync
    savePosition(name, lat, lon, timezone, source, notes);
    return loadCachedWaypoints();
  } catch (e) {
    console.warn('Failed to save waypoint to localStorage:', e);
    return loadCachedWaypoints();
  }
};

export const deleteWaypointFromCache = (id: string): SavedWaypoint[] => {
  try {
    deletePosition(id);
    return loadCachedWaypoints();
  } catch (e) {
    console.warn('Failed to delete waypoint from localStorage:', e);
    return loadCachedWaypoints();
  }
};

export const loadCachedTab = (): string | null => {
  try {
    return localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.ACTIVE_TAB));
  } catch (e) {
    return null;
  }
};

export const saveCachedTab = (tab: string): void => {
  try {
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.ACTIVE_TAB), tab);
  } catch (e) {
    // Ignore
  }
};

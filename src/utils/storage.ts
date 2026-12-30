import { ObserverPosition, PositionSource } from '../types';
import { isValidObserverCoordinates, isValidUtcOffset, isValidDateString, isValidTimeString } from './inputValidation';
import { getPlatformServices } from '../platform';
import { loadSavedPositions, savePosition, deletePosition } from './localStore';

export interface SavedWaypoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  timezone: number;
  savedAt: string;
  source?: PositionSource;
  notes?: string;
}

const STORAGE_KEYS = {
  OBSERVER: 'helm_observer_cache',
  WAYPOINTS: 'helm_saved_waypoints_cache',
  ACTIVE_TAB: 'helm_active_tab_cache'
};

export const loadCachedObserver = (): ObserverPosition | null => {
  try {
    const data = getPlatformServices().storage.getItem(STORAGE_KEYS.OBSERVER);
    if (!data) return null;
    const parsed = JSON.parse(data);
    if (isValidObserverCoordinates(parsed.lat, parsed.lon) && isValidUtcOffset(parsed.timezone) &&
      isValidDateString(parsed.date) && isValidTimeString(parsed.time)) {
      return parsed as ObserverPosition;
    }
  } catch (e) {
    console.warn('Failed to load observer position from localStorage:', e);
  }
  return null;
};

export const saveCachedObserver = (observer: ObserverPosition): void => {
  try {
    getPlatformServices().storage.setItem(STORAGE_KEYS.OBSERVER, JSON.stringify(observer));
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
      }));
    }

    const data = getPlatformServices().storage.getItem(STORAGE_KEYS.WAYPOINTS);
    if (!data) return [];
    const waypoints = JSON.parse(data) as SavedWaypoint[];
    return Array.isArray(waypoints) ? waypoints.filter(wp =>
      wp && typeof wp.id === 'string' && typeof wp.name === 'string' &&
      isValidObserverCoordinates(wp.lat, wp.lon) && isValidUtcOffset(wp.timezone)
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
    // Save in browser storage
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
    return getPlatformServices().storage.getItem(STORAGE_KEYS.ACTIVE_TAB);
  } catch (e) {
    return null;
  }
};

export const saveCachedTab = (tab: string): void => {
  try {
    getPlatformServices().storage.setItem(STORAGE_KEYS.ACTIVE_TAB, tab);
  } catch (e) {
    // Ignore
  }
};

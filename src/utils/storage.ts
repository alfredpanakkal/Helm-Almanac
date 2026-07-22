import { ObserverPosition } from '../types';

export interface SavedWaypoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  timezone: number;
  savedAt: string;
}

const STORAGE_KEYS = {
  OBSERVER: 'helm_observer_cache',
  THEME: 'helm_theme_cache',
  WAYPOINTS: 'helm_saved_waypoints_cache',
  ACTIVE_TAB: 'helm_active_tab_cache'
};

export const loadCachedObserver = (): ObserverPosition | null => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.OBSERVER);
    if (!data) return null;
    const parsed = JSON.parse(data);
    if (typeof parsed.lat === 'number' && typeof parsed.lon === 'number') {
      return parsed as ObserverPosition;
    }
  } catch (e) {
    console.warn('Failed to load observer position from localStorage:', e);
  }
  return null;
};

export const saveCachedObserver = (observer: ObserverPosition): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.OBSERVER, JSON.stringify(observer));
  } catch (e) {
    console.warn('Failed to save observer position to localStorage:', e);
  }
};

export const loadCachedTheme = (): 'day' | 'night' | null => {
  try {
    const theme = localStorage.getItem(STORAGE_KEYS.THEME);
    if (theme === 'day' || theme === 'night') return theme;
  } catch (e) {
    console.warn('Failed to load theme from localStorage:', e);
  }
  return null;
};

export const saveCachedTheme = (theme: 'day' | 'night'): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch (e) {
    console.warn('Failed to save theme to localStorage:', e);
  }
};

export const loadCachedWaypoints = (): SavedWaypoint[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.WAYPOINTS);
    if (!data) return [];
    return JSON.parse(data) as SavedWaypoint[];
  } catch (e) {
    console.warn('Failed to load waypoints from localStorage:', e);
    return [];
  }
};

export const saveWaypointToCache = (name: string, lat: number, lon: number, timezone: number): SavedWaypoint[] => {
  try {
    const current = loadCachedWaypoints();
    const newWaypoint: SavedWaypoint = {
      id: Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      name: name.trim() || `Waypoint (${lat.toFixed(1)}°, ${lon.toFixed(1)}°)`,
      lat,
      lon,
      timezone,
      savedAt: new Date().toISOString()
    };
    // Deduplicate by name or close coordinate proximity (within 0.001 deg)
    const updated = [
      newWaypoint, 
      ...current.filter(w => 
        w.name !== newWaypoint.name && 
        !(Math.abs(w.lat - newWaypoint.lat) < 0.001 && Math.abs(w.lon - newWaypoint.lon) < 0.001)
      )
    ].slice(0, 15);
    localStorage.setItem(STORAGE_KEYS.WAYPOINTS, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('Failed to save waypoint to localStorage:', e);
    return [];
  }
};

export const deleteWaypointFromCache = (id: string): SavedWaypoint[] => {
  try {
    const current = loadCachedWaypoints();
    const updated = current.filter(w => w.id !== id);
    localStorage.setItem(STORAGE_KEYS.WAYPOINTS, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('Failed to delete waypoint from localStorage:', e);
    return [];
  }
};

export const loadCachedTab = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_TAB);
  } catch (e) {
    return null;
  }
};

export const saveCachedTab = (tab: string): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TAB, tab);
  } catch (e) {
    // Ignore
  }
};

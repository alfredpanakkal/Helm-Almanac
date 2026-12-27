import { STORAGE_KEYS, notifyLocalDataChange, loadSavedPositions, loadSavedCalculations, loadRecentHistory, loadVessels, loadUserPreferences, loadDeviationCards, loadActiveDeviationCardId, loadSightCalculationDefaults } from './localStore';
import { loadCachedObserver } from './storage';
import { isValidObserverCoordinates, isValidUtcOffset, isValidDateString, isValidTimeString } from './inputValidation';
import { getPlatformServices } from '../platform';

export const LOCAL_BACKUP_VERSION = 3;
const LEGACY_BACKUP_KEYS = [STORAGE_KEYS.OBSERVER, STORAGE_KEYS.LEGACY_WAYPOINTS, STORAGE_KEYS.POSITIONS, STORAGE_KEYS.CALCULATIONS, STORAGE_KEYS.HISTORY, STORAGE_KEYS.VESSELS, STORAGE_KEYS.PREFERENCES] as const;
const VERSION_2_BACKUP_KEYS = [...LEGACY_BACKUP_KEYS, STORAGE_KEYS.DEVIATION_CARDS, STORAGE_KEYS.ACTIVE_DEVIATION_CARD] as const;
const BACKUP_KEYS = [...VERSION_2_BACKUP_KEYS, STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS] as const;
type BackupData = Partial<Record<(typeof BACKUP_KEYS)[number], unknown>>;
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }

export function validateLocalBackup(value: unknown): value is { version: number; exportedAt: string; data: BackupData } {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2 && value.version !== LOCAL_BACKUP_VERSION) || typeof value.exportedAt !== 'string' || !isRecord(value.data)) return false;
  const data = value.data as BackupData;
  const allowedKeys: readonly string[] = value.version === 1 ? LEGACY_BACKUP_KEYS : value.version === 2 ? VERSION_2_BACKUP_KEYS : BACKUP_KEYS;
  if (Object.keys(data).some(key => !allowedKeys.includes(key))) return false;
  const validType = (item: Record<string, unknown>) => ['almanac', 'compass', 'sight', 'star'].includes(String(item.type));
  const validPositions = (items: unknown[]) => items.every(item => isRecord(item) &&
    typeof item.id === 'string' && typeof item.name === 'string' &&
    isValidObserverCoordinates(item.latitude, item.longitude) && isValidUtcOffset(item.timezone));
  const validCalculations = (items: unknown[]) => items.every(item => isRecord(item) &&
    typeof item.id === 'string' && typeof item.title === 'string' && validType(item) &&
    isRecord(item.observerPosition) &&
    isValidObserverCoordinates(item.observerPosition.lat, item.observerPosition.lon));
  const validHistory = (items: unknown[]) => items.every(item => isRecord(item) &&
    typeof item.id === 'string' && typeof item.title === 'string' && validType(item) &&
    typeof item.summary === 'string' && typeof item.timestamp === 'string');
  const validVessels = (items: unknown[]) => items.every(item => isRecord(item) &&
    typeof item.id === 'string' && typeof item.name === 'string');
  const validLegacyWaypoints = (items: unknown[]) => items.every(item => isRecord(item));
  const validPreferences = (item: Record<string, unknown>) =>
    (item.theme === undefined || ['system', 'light', 'dark'].includes(String(item.theme))) &&
    (item.units === undefined || ['nautical', 'metric', 'imperial'].includes(String(item.units))) &&
    (item.timeFormat === undefined || ['24h', '12h'].includes(String(item.timeFormat))) &&
    (item.coordinateFormat === undefined || ['dms', 'ddm', 'decimal'].includes(String(item.coordinateFormat))) &&
    (item.coordinateFormatVersion === undefined || item.coordinateFormatVersion === 2) &&
    (item.defaultTab === undefined || ['almanac', 'stars', 'compass', 'myhelm', 'accuracy', 'about'].includes(String(item.defaultTab))) &&
    (item.defaultPosition === undefined || (isRecord(item.defaultPosition) &&
      isValidObserverCoordinates(item.defaultPosition.lat, item.defaultPosition.lon) && isValidUtcOffset(item.defaultPosition.timezone)));
  if (data[STORAGE_KEYS.POSITIONS] !== undefined && (!Array.isArray(data[STORAGE_KEYS.POSITIONS]) || !validPositions(data[STORAGE_KEYS.POSITIONS] as unknown[]))) return false;
  if (data[STORAGE_KEYS.CALCULATIONS] !== undefined && (!Array.isArray(data[STORAGE_KEYS.CALCULATIONS]) || !validCalculations(data[STORAGE_KEYS.CALCULATIONS] as unknown[]))) return false;
  if (data[STORAGE_KEYS.HISTORY] !== undefined && (!Array.isArray(data[STORAGE_KEYS.HISTORY]) || !validHistory(data[STORAGE_KEYS.HISTORY] as unknown[]))) return false;
  if (data[STORAGE_KEYS.VESSELS] !== undefined && (!Array.isArray(data[STORAGE_KEYS.VESSELS]) || !validVessels(data[STORAGE_KEYS.VESSELS] as unknown[]))) return false;
  if (data[STORAGE_KEYS.LEGACY_WAYPOINTS] !== undefined && (!Array.isArray(data[STORAGE_KEYS.LEGACY_WAYPOINTS]) || !validLegacyWaypoints(data[STORAGE_KEYS.LEGACY_WAYPOINTS] as unknown[]))) return false;
  const validDeviationCards = (items: unknown[]) => items.every(item => isRecord(item) &&
    typeof item.id === 'string' && typeof item.name === 'string' &&
    Array.isArray(item.points) && item.points.length >= 2 &&
    item.points.every(point => isRecord(point) && Number.isFinite(point.heading) &&
      Number(point.heading) >= 0 && Number(point.heading) < 360 &&
      Number.isFinite(point.deviation) && Math.abs(Number(point.deviation)) <= 180) &&
    new Set(item.points.map(point => Number((point as Record<string, unknown>).heading).toFixed(4))).size === item.points.length);
  if (data[STORAGE_KEYS.DEVIATION_CARDS] !== undefined &&
      (!Array.isArray(data[STORAGE_KEYS.DEVIATION_CARDS]) || !validDeviationCards(data[STORAGE_KEYS.DEVIATION_CARDS] as unknown[]))) return false;
  if (data[STORAGE_KEYS.ACTIVE_DEVIATION_CARD] !== undefined && typeof data[STORAGE_KEYS.ACTIVE_DEVIATION_CARD] !== 'string') return false;
  if (data[STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS] !== undefined) {
    const defaults = data[STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS];
    if (!isRecord(defaults) ||
        !Number.isFinite(defaults.heightOfEyeMeters) || Number(defaults.heightOfEyeMeters) < 0 || Number(defaults.heightOfEyeMeters) > 200 ||
        !Number.isFinite(defaults.indexCorrectionMinutes) || Number(defaults.indexCorrectionMinutes) < -120 || Number(defaults.indexCorrectionMinutes) > 120) return false;
  }

  if (typeof data[STORAGE_KEYS.ACTIVE_DEVIATION_CARD] === 'string' && data[STORAGE_KEYS.ACTIVE_DEVIATION_CARD] &&
      (!Array.isArray(data[STORAGE_KEYS.DEVIATION_CARDS]) ||
      !(data[STORAGE_KEYS.DEVIATION_CARDS] as Array<{ id: string }>).some(card => card.id === data[STORAGE_KEYS.ACTIVE_DEVIATION_CARD]))) return false;
  const preferences = data[STORAGE_KEYS.PREFERENCES];
  if (preferences !== undefined && (!isRecord(preferences) || !validPreferences(preferences))) return false;
  if (data[STORAGE_KEYS.OBSERVER] !== undefined) {
    const observer = data[STORAGE_KEYS.OBSERVER];
    if (!isRecord(observer) || !isValidObserverCoordinates(observer.lat, observer.lon) || !isValidUtcOffset(observer.timezone) ||
      !isValidDateString(observer.date) || !isValidTimeString(observer.time)) return false;
  }
  return true;
}

export function createLocalBackup(): string {
  const data: BackupData = {
    [STORAGE_KEYS.POSITIONS]: loadSavedPositions(),
    [STORAGE_KEYS.CALCULATIONS]: loadSavedCalculations(),
    [STORAGE_KEYS.HISTORY]: loadRecentHistory(),
    [STORAGE_KEYS.VESSELS]: loadVessels(),
    [STORAGE_KEYS.PREFERENCES]: loadUserPreferences(),
    [STORAGE_KEYS.DEVIATION_CARDS]: loadDeviationCards(),
    [STORAGE_KEYS.ACTIVE_DEVIATION_CARD]: loadActiveDeviationCardId(),
    [STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS]: loadSightCalculationDefaults()
  };
  const observer = loadCachedObserver();
  if (observer) data[STORAGE_KEYS.OBSERVER] = observer;
  try {
    const legacyRaw = getPlatformServices().storage.getItem(STORAGE_KEYS.LEGACY_WAYPOINTS);
    if (legacyRaw) {
      const legacy: unknown = JSON.parse(legacyRaw);
      if (Array.isArray(legacy)) data[STORAGE_KEYS.LEGACY_WAYPOINTS] = legacy.filter(isRecord);
    }
  } catch {
    // Invalid legacy data is excluded from the portable backup; the original key remains untouched.
  }
  return JSON.stringify({ version: LOCAL_BACKUP_VERSION, exportedAt: new Date().toISOString(), data }, null, 2);
}
export function restoreLocalBackup(serialized: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = getPlatformServices().storage): number {
  let parsed: unknown;
  try { parsed = JSON.parse(serialized); } catch { throw new Error('The selected file is not valid JSON.'); }
  if (!validateLocalBackup(parsed)) throw new Error('This backup is invalid or uses an unsupported version.');
  const previous = new Map<string, string | null>();
  // Version 1 backups predate deviation cards. Do not erase cards already on this device when restoring one.
  const restoreKeys = parsed.version === 1 ? LEGACY_BACKUP_KEYS : parsed.version === 2 ? VERSION_2_BACKUP_KEYS : BACKUP_KEYS;
  const updates = restoreKeys.map(key => [key, parsed.data[key]] as const);
  try {
    for (const [key, value] of updates) {
      previous.set(key, storage.getItem(key));
      if (value === undefined) storage.removeItem(key);
      else {
        const serialized = JSON.stringify(value);
        if (serialized === undefined) throw new Error('Unsupported backup value.');
        storage.setItem(key, serialized);
      }
    }
  } catch {
    for (const [key, value] of previous) {
      try { if (value === null) storage.removeItem(key); else storage.setItem(key, value); } catch { /* Preserve original storage error. */ }
    }
    throw new Error('The backup could not be restored. Existing local data was left unchanged where possible.');
  }
  notifyLocalDataChange('all');
  return updates.length;
}

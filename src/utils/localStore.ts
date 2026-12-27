import {
  SavedPosition, SavedCalculation, RecentHistoryItem, VesselProfile, UserPreferences, PositionSource
} from '../types';
import { isValidObserverCoordinates, isValidUtcOffset } from './inputValidation';
import { getPlatformServices } from '../platform';

export const STORAGE_KEYS = {
  OBSERVER: 'helm_observer_cache',
  ACTIVE_TAB: 'helm_active_tab_cache',
  LEGACY_WAYPOINTS: 'helm_saved_waypoints_cache',
  POSITIONS: 'helm_positions_cache',
  CALCULATIONS: 'helm_calculations_cache',
  HISTORY: 'helm_history_cache',
  VESSELS: 'helm_vessels_cache',
  PREFERENCES: 'helm_preferences_cache',
  SIGHT_CALCULATION_DEFAULTS: 'helm_sight_calculation_defaults',
  DEVIATION_CARDS: 'helm_deviation_cards',
  ACTIVE_DEVIATION_CARD: 'helm_active_deviation_card'
} as const;

type DataChangeListener = (collectionName: string) => void;
const dataChangeListeners = new Set<DataChangeListener>();

export function notifyLocalDataChange(collectionName: string) {
  dataChangeListeners.forEach(listener => {
    try { listener(collectionName); } catch (error) { console.warn('[LocalStore] Change listener failed:', error); }
  });
}

function readArray<T>(key: string, storage: Pick<Storage, 'getItem'> = getPlatformServices().storage): T[] {
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch { return []; }
}

function writeValue(key: string, value: unknown, collectionName: string, notify = true, storage: Pick<Storage, 'setItem'> = getPlatformServices().storage) {
  try {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new Error('Unsupported local storage value.');
    storage.setItem(key, serialized);
    if (notify) notifyLocalDataChange(collectionName);
  } catch (error) { console.warn(`[LocalStore] Could not save ${key}:`, error); }
}

function createId(prefix: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}


export interface SightCalculationDefaults {
  heightOfEyeMeters: number;
  indexCorrectionMinutes: number;
}

const DEFAULT_SIGHT_CALCULATION_DEFAULTS: SightCalculationDefaults = {
  heightOfEyeMeters: 15,
  indexCorrectionMinutes: 0,
};

export function loadSightCalculationDefaults(
  storage: Pick<Storage, 'getItem'> = getPlatformServices().storage,
): SightCalculationDefaults {
  try {
    const raw = storage.getItem(STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS);
    if (!raw) return { ...DEFAULT_SIGHT_CALCULATION_DEFAULTS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SIGHT_CALCULATION_DEFAULTS };
    const values = parsed as Partial<SightCalculationDefaults>;
    if (!Number.isFinite(values.heightOfEyeMeters) || values.heightOfEyeMeters! < 0 || values.heightOfEyeMeters! > 200 ||
        !Number.isFinite(values.indexCorrectionMinutes) || values.indexCorrectionMinutes! < -120 || values.indexCorrectionMinutes! > 120) {
      return { ...DEFAULT_SIGHT_CALCULATION_DEFAULTS };
    }
    return {
      heightOfEyeMeters: values.heightOfEyeMeters!,
      indexCorrectionMinutes: values.indexCorrectionMinutes!,
    };
  } catch {
    return { ...DEFAULT_SIGHT_CALCULATION_DEFAULTS };
  }
}

export function saveSightCalculationDefaults(
  defaults: SightCalculationDefaults,
  storage: Pick<Storage, 'setItem'> = getPlatformServices().storage,
): void {
  if (!defaults || !Number.isFinite(defaults.heightOfEyeMeters) || defaults.heightOfEyeMeters < 0 || defaults.heightOfEyeMeters > 200) {
    throw new RangeError('Height of eye must be between 0 and 200 metres.');
  }
  if (!Number.isFinite(defaults.indexCorrectionMinutes) || defaults.indexCorrectionMinutes < -120 || defaults.indexCorrectionMinutes > 120) {
    throw new RangeError('Index correction must be between -120 and 120 minutes.');
  }
  storage.setItem(STORAGE_KEYS.SIGHT_CALCULATION_DEFAULTS, JSON.stringify(defaults));
}

export function subscribeToDataChanges(listener: DataChangeListener): () => void {
  dataChangeListeners.add(listener);
  return () => dataChangeListeners.delete(listener);
}

export function loadSavedPositions(storage: Pick<Storage, 'getItem' | 'setItem'> = getPlatformServices().storage): SavedPosition[] {
  let positions = readArray<SavedPosition>(STORAGE_KEYS.POSITIONS, storage).filter(position =>
    position && typeof position.id === 'string' &&
    Number.isFinite(position.latitude) && position.latitude >= -90 && position.latitude <= 90 &&
    Number.isFinite(position.longitude) && position.longitude >= -180 && position.longitude <= 180 &&
    Number.isFinite(position.timezone) && position.timezone >= -14 && position.timezone <= 14
  );
  if (positions.length === 0) {
    const legacy = readArray<{ id?: string; name?: string; lat: number; lon: number; timezone?: number; savedAt?: string; source?: PositionSource; notes?: string }>(STORAGE_KEYS.LEGACY_WAYPOINTS, storage);
    const migrated = legacy.filter(item => Number.isFinite(item?.lat) && item.lat >= -90 && item.lat <= 90 && Number.isFinite(item?.lon) && item.lon >= -180 && item.lon <= 180).map(item => {
      const timestamp = item.savedAt || new Date().toISOString();
      return {
        id: item.id || createId('migrated'), name: item.name?.trim() || 'Waypoint',
        latitude: item.lat, longitude: item.lon,
        timezone: Number.isFinite(item.timezone) && item.timezone! >= -14 && item.timezone! <= 14 ? item.timezone! : 0,
        source: item.source || 'MANUAL', notes: item.notes, createdAt: timestamp, updatedAt: timestamp
      } satisfies SavedPosition;
    });
    if (migrated.length) {
      positions = migrated;
      writeValue(STORAGE_KEYS.POSITIONS, positions, 'positions', false, storage);
    }
  }
  return positions;
}

export function saveSavedPositions(positions: SavedPosition[], notify = true) {
  const valid = positions.filter(position => position && typeof position.id === 'string' &&
    Number.isFinite(position.latitude) && position.latitude >= -90 && position.latitude <= 90 &&
    Number.isFinite(position.longitude) && position.longitude >= -180 && position.longitude <= 180 &&
    Number.isFinite(position.timezone) && position.timezone >= -14 && position.timezone <= 14);
  writeValue(STORAGE_KEYS.POSITIONS, valid, 'positions', notify);
}

export function savePosition(name: string, latitude: number, longitude: number, timezone: number, source: PositionSource = 'MANUAL', notes?: string, existingId?: string): SavedPosition {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new RangeError('Latitude must be between -90° and 90°.');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new RangeError('Longitude must be between -180° and 180°.');
  if (!Number.isFinite(timezone) || timezone < -14 || timezone > 14) throw new RangeError('UTC offset must be between -14 and +14 hours.');
  const positions = loadSavedPositions();
  const now = new Date().toISOString();
  const id = existingId || createId('pos');
  const existing = positions.find(position => position.id === id);
  const position: SavedPosition = {
    id, name: name.trim() || `Position (${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°)`,
    latitude, longitude, timezone, source, notes: notes?.trim() || existing?.notes || undefined,
    createdAt: existing?.createdAt || now, updatedAt: now
  };
  saveSavedPositions([position, ...positions.filter(item => item.id !== id)]);
  return position;
}

export function deletePosition(id: string): void {
  saveSavedPositions(loadSavedPositions().filter(position => position.id !== id));
}

export function loadSavedCalculations(): SavedCalculation[] {
  return readArray<SavedCalculation>(STORAGE_KEYS.CALCULATIONS).filter(item => item && typeof item.id === 'string');
}
export function saveSavedCalculations(calculations: SavedCalculation[], notify = true) {
  writeValue(STORAGE_KEYS.CALCULATIONS, calculations.filter(item => item && typeof item.id === 'string'), 'calculations', notify);
}
export function saveCalculation(title: string, type: 'almanac' | 'compass' | 'sight' | 'star', dateTime: string, observerPosition: { lat: number; lon: number; timezone?: number }, inputParameters: Record<string, any>, resultSummary: Record<string, any> | string, notes?: string): SavedCalculation {
  const now = new Date().toISOString();
  const calculation: SavedCalculation = {
    id: createId('calc'), title: title.trim() || `${type.toUpperCase()} Calculation`, type, dateTime,
    observerPosition, inputParameters, resultSummary, notes: notes?.trim() || undefined, createdAt: now, updatedAt: now
  };
  saveSavedCalculations([calculation, ...loadSavedCalculations()].slice(0, 50));
  if (!loadSavedCalculations().some(item => item.id === calculation.id)) {
    throw new Error('Could not save the calculation to browser storage. Check available storage space and try again.');
  }
  addRecentHistory(title, type, typeof resultSummary === 'string' ? resultSummary : JSON.stringify(resultSummary), observerPosition);
  return calculation;
}
export function deleteCalculation(id: string): void {
  saveSavedCalculations(loadSavedCalculations().filter(calculation => calculation.id !== id));
}

export function loadRecentHistory(): RecentHistoryItem[] {
  return readArray<RecentHistoryItem>(STORAGE_KEYS.HISTORY).filter(item => item && typeof item.id === 'string');
}
export function addRecentHistory(title: string, type: 'almanac' | 'compass' | 'sight' | 'star', summary: string, observerPosition?: { lat: number; lon: number }) {
  const item: RecentHistoryItem = { id: createId('hist'), title, type, summary, timestamp: new Date().toISOString(), observerPosition };
  writeValue(STORAGE_KEYS.HISTORY, [item, ...loadRecentHistory().filter(entry => entry.title !== title || entry.summary !== summary)].slice(0, 15), 'history');
}
export function clearRecentHistory() {
  try { getPlatformServices().storage.removeItem(STORAGE_KEYS.HISTORY); notifyLocalDataChange('history'); }
  catch (error) { console.warn('[LocalStore] Could not clear history:', error); }
}

export function loadVessels(): VesselProfile[] {
  return readArray<VesselProfile>(STORAGE_KEYS.VESSELS).filter(item => item && typeof item.id === 'string' && typeof item.name === 'string');
}
export function saveVessels(vessels: VesselProfile[], notify = true) {
  writeValue(STORAGE_KEYS.VESSELS, vessels.filter(item => item && typeof item.id === 'string'), 'vessels', notify);
}
export function saveVessel(vesselData: Partial<VesselProfile> & { name: string }): VesselProfile {
  const vessels = loadVessels(), now = new Date().toISOString();
  const id = vesselData.id || createId('vessel');
  const existing = vessels.find(vessel => vessel.id === id);
  const vessel: VesselProfile = {
    id, name: vesselData.name.trim(), imo: vesselData.imo?.trim() || undefined,
    mmsi: vesselData.mmsi?.trim() || undefined, callSign: vesselData.callSign?.trim() || undefined,
    length: Number.isFinite(vesselData.length) ? vesselData.length : undefined,
    beam: Number.isFinite(vesselData.beam) ? vesselData.beam : undefined,
    draft: Number.isFinite(vesselData.draft) ? vesselData.draft : undefined,
    notes: vesselData.notes?.trim() || undefined, createdAt: existing?.createdAt || now, updatedAt: now
  };
  saveVessels([vessel, ...vessels.filter(item => item.id !== id)]);
  return vessel;
}
export function deleteVessel(id: string): void { saveVessels(loadVessels().filter(vessel => vessel.id !== id)); }

const DEFAULT_PREFERENCES: UserPreferences = { theme: 'system', units: 'nautical', timeFormat: '24h', coordinateFormat: 'ddm', coordinateFormatVersion: 2, defaultTab: 'almanac', updatedAt: new Date().toISOString() };
export function loadUserPreferences(): UserPreferences {
  try {
    const raw = getPlatformServices().storage.getItem(STORAGE_KEYS.PREFERENCES);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw);
    const theme = ['system', 'light', 'dark'].includes(parsed?.theme) ? parsed.theme : 'system';
    const units = ['nautical', 'metric', 'imperial'].includes(parsed?.units) ? parsed.units : 'nautical';
    const timeFormat = ['24h', '12h'].includes(parsed?.timeFormat) ? parsed.timeFormat : '24h';
    const storedFormat = parsed?.coordinateFormat;
    const coordinateFormat = parsed?.coordinateFormatVersion === 2
      ? (['dms', 'ddm', 'decimal'].includes(storedFormat) ? storedFormat : 'ddm')
      : (storedFormat === 'decimal' ? 'decimal' : 'ddm');
    const defaultTab = ['almanac', 'stars', 'compass', 'myhelm', 'accuracy', 'about'].includes(parsed?.defaultTab) ? parsed.defaultTab : 'almanac';
    const defaultPosition = isValidObserverCoordinates(parsed?.defaultPosition?.lat, parsed?.defaultPosition?.lon) &&
      isValidUtcOffset(parsed?.defaultPosition?.timezone)
      ? parsed.defaultPosition
      : undefined;
    return {
      ...DEFAULT_PREFERENCES, theme, units, timeFormat, coordinateFormat, coordinateFormatVersion: 2, defaultTab,
      defaultPosition, updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : DEFAULT_PREFERENCES.updatedAt
    };
  } catch { return { ...DEFAULT_PREFERENCES }; }
}
export function saveUserPreferences(preferences: Partial<UserPreferences>): UserPreferences {
  const updated = { ...loadUserPreferences(), ...preferences, coordinateFormatVersion: 2 as const, updatedAt: new Date().toISOString() };
  writeValue(STORAGE_KEYS.PREFERENCES, updated, 'preferences');
  return updated;
}


export interface SavedDeviationCard {
  id: string;
  name: string;
  points: Array<{ heading: number; deviation: number }>;
  createdAt: string;
  updatedAt: string;
}

export function loadDeviationCards(storage: Pick<Storage, 'getItem'> = getPlatformServices().storage): SavedDeviationCard[] {
  return readArray<SavedDeviationCard>(STORAGE_KEYS.DEVIATION_CARDS, storage).filter(card =>
    card && typeof card.id === 'string' && typeof card.name === 'string' &&
    Array.isArray(card.points) && card.points.length >= 2 &&
    card.points.every(point => Number.isFinite(point?.heading) && point.heading >= 0 && point.heading < 360 &&
      Number.isFinite(point?.deviation) && Math.abs(point.deviation) <= 180) &&
    new Set(card.points.map(point => Number(point.heading.toFixed(4)))).size === card.points.length
  );
}

export function saveDeviationCard(name: string, points: SavedDeviationCard['points'], existingId?: string): SavedDeviationCard {
  const cleanName = name.trim();
  if (!cleanName) throw new RangeError('Enter a name for this deviation card.');
  if (!Array.isArray(points) || points.length < 2) throw new RangeError('A deviation card needs at least two entries.');
  const headings = new Set<number>();
  points.forEach(point => {
    if (!Number.isFinite(point.heading) || point.heading < 0 || point.heading >= 360 ||
        !Number.isFinite(point.deviation) || Math.abs(point.deviation) > 180) {
      throw new RangeError('Deviation card entries must have headings from 000° to 359.9° and deviation within ±180°.');
    }
    const heading = Number(point.heading.toFixed(4));
    if (headings.has(heading)) throw new RangeError('Deviation card headings must be unique.');
    headings.add(heading);
  });
  const cards = loadDeviationCards();
  const existing = cards.find(card => card.id === existingId);
  if (!existing && cards.length >= 20) throw new RangeError('You can save up to 20 deviation cards. Delete an older card before adding another.');
  const now = new Date().toISOString();
  const card: SavedDeviationCard = {
    id: existing?.id || `devcard_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: cleanName, points: points.map(point => ({ heading: point.heading, deviation: point.deviation })),
    createdAt: existing?.createdAt || now, updatedAt: now
  };
  const next = [card, ...cards.filter(item => item.id !== card.id)].slice(0, 20);
  writeValue(STORAGE_KEYS.DEVIATION_CARDS, next, 'deviation-cards');
  if (!loadDeviationCards().some(item => item.id === card.id)) throw new Error('Could not save the deviation card to browser storage.');
  return card;
}

export function deleteDeviationCard(id: string): void {
  writeValue(STORAGE_KEYS.DEVIATION_CARDS, loadDeviationCards().filter(card => card.id !== id), 'deviation-cards');
}


export function loadActiveDeviationCardId(storage: Pick<Storage, 'getItem'> = getPlatformServices().storage): string {
  try {
    const id = storage.getItem(STORAGE_KEYS.ACTIVE_DEVIATION_CARD) || '';
    return id && loadDeviationCards(storage).some(card => card.id === id) ? id : '';
  } catch { return ''; }
}

export function saveActiveDeviationCardId(id: string, storage: Pick<Storage, 'setItem'> = getPlatformServices().storage): void {
  if (id) storage.setItem(STORAGE_KEYS.ACTIVE_DEVIATION_CARD, id);
  else if ('removeItem' in storage) (storage as Pick<Storage, 'removeItem'>).removeItem(STORAGE_KEYS.ACTIVE_DEVIATION_CARD);
  notifyLocalDataChange('deviation-cards');
}

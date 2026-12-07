import { 
  SavedPosition, 
  SavedCalculation, 
  RecentHistoryItem, 
  VesselProfile, 
  UserPreferences, 
  SyncQueueItem, 
  SyncStatus,
  PositionSource
} from '../types';
import { auth, db } from '../firebase';
import { removeProcessedQueueItems, mergeLatestLocalRecords } from './syncQueue';
import { migrateStorageScope, scopedStorageKey, fingerprintStorageValues, LEGACY_WAYPOINTS_MIGRATION_KEY, mergeLegacyWaypoints } from './storageScope';
import { 
  collection, 
  doc, 
  getDocs, 
  getDoc,
  setDoc, 
  deleteDoc, 
  serverTimestamp 
} from 'firebase/firestore';

export const STORAGE_KEYS = {
  OBSERVER: 'helm_observer_cache',
  ACTIVE_TAB: 'helm_active_tab_cache',
  LEGACY_WAYPOINTS: 'helm_saved_waypoints_cache',
  POSITIONS: 'helm_positions_cache',
  CALCULATIONS: 'helm_calculations_cache',
  HISTORY: 'helm_history_cache',
  VESSELS: 'helm_vessels_cache',
  PREFERENCES: 'helm_preferences_cache',
  SYNC_QUEUE: 'helm_sync_queue',
};

let activeStorageScope = 'guest';

export function getScopedStorageKey(key: string): string {
  return activeStorageScope === 'guest' ? key : scopedStorageKey(key, activeStorageScope);
}

export function activateUserStorage(userId: string | null, importGuestData = false): boolean {
  try {
    if (userId && importGuestData && !canImportGuestData(userId)) return false;
    migrateStorageScope(localStorage, Object.values(STORAGE_KEYS), userId, importGuestData);
    if (userId && importGuestData) {
      localStorage.setItem(STORAGE_IMPORT_OWNER_KEY, userId);
      markStorageImportDecision(userId, 'import');
    }
    activeStorageScope = userId ? 'user:' + userId : 'guest';
    notifySyncState();
    notifyDataChange('all');
    return true;
  } catch (error) {
    // Fail closed: never fall back to showing guest records as account data.
    activeStorageScope = userId ? 'user:' + userId : 'guest';
    console.error('[Storage] Account namespace migration failed:', error);
    notifySyncState();
    notifyDataChange('all');
    return false;
  }
}

const STORAGE_IMPORT_DECISION_PREFIX = 'helm_storage_import_decision:';
const STORAGE_IMPORT_OWNER_KEY = 'helm_storage_import_owner';

function getGuestDataFingerprint(): string {
  const keys = [STORAGE_KEYS.POSITIONS, STORAGE_KEYS.CALCULATIONS, STORAGE_KEYS.VESSELS, STORAGE_KEYS.PREFERENCES, STORAGE_KEYS.HISTORY, STORAGE_KEYS.SYNC_QUEUE, STORAGE_KEYS.LEGACY_WAYPOINTS];
  return fingerprintStorageValues(keys.map(key => [key, localStorage.getItem(key)] as [string, string | null]));
}

export function hasStorageImportDecision(userId: string): boolean {
  try {
    const decision = localStorage.getItem(STORAGE_IMPORT_DECISION_PREFIX + userId);
    return decision?.endsWith(':' + getGuestDataFingerprint()) ?? false;
  } catch {
    return false;
  }
}

export function markStorageImportDecision(userId: string, choice: 'import' | 'cloud'): void {
  try {
    const owner = localStorage.getItem(STORAGE_IMPORT_OWNER_KEY);
    if (owner && owner !== userId) return;
    // Claim this guest snapshot for the account that made the choice, even when
    // they elect to keep it separate from their cloud workspace.
    localStorage.setItem(STORAGE_IMPORT_OWNER_KEY, userId);
    localStorage.setItem(STORAGE_IMPORT_DECISION_PREFIX + userId, choice + ':' + getGuestDataFingerprint());
  } catch (error) {
    console.warn('[Storage] Could not persist guest import choice:', error);
  }
}

export function canImportGuestData(userId: string): boolean {
  try {
    const owner = localStorage.getItem(STORAGE_IMPORT_OWNER_KEY);
    return !owner || owner === userId;
  } catch {
    return false;
  }
}

export function hasLocalGuestData(): boolean {
  const keysToCheck = [STORAGE_KEYS.POSITIONS, STORAGE_KEYS.CALCULATIONS, STORAGE_KEYS.VESSELS, STORAGE_KEYS.PREFERENCES, STORAGE_KEYS.HISTORY, STORAGE_KEYS.SYNC_QUEUE, STORAGE_KEYS.LEGACY_WAYPOINTS];
  try {
    return keysToCheck.some(key => {
      const raw = localStorage.getItem(getScopedStorageKey(key));
      if (!raw) return false;
      try {
        const value = JSON.parse(raw);
        return Array.isArray(value) ? value.length > 0 : Object.keys(value || {}).length > 0;
      } catch {
        return raw.length > 0;
      }
    });
  } catch {
    return false;
  }
}

// Event emitter for UI reactivity across tabs and components
type SyncStateListener = (state: { isSyncing: boolean; pendingCount: number; lastSyncedAt: string | null; error: string | null }) => void;
type DataChangeListener = (collectionName: string) => void;

const syncStateListeners: Set<SyncStateListener> = new Set();
const dataChangeListeners: Set<DataChangeListener> = new Set();

let isSyncing = false;
let isFullSyncing = false;
let pendingFullSyncUid: string | null = null;
let lastSyncedAt: string | null = null;
let lastSyncError: string | null = null;

function notifySyncState() {
  const pendingCount = getSyncQueue().length;
  syncStateListeners.forEach(listener => {
    try {
      listener({ isSyncing, pendingCount, lastSyncedAt, error: lastSyncError });
    } catch (e) {
      console.warn('Sync listener error:', e);
    }
  });
}

function notifyDataChange(coll: string) {
  dataChangeListeners.forEach(listener => {
    try {
      listener(coll);
    } catch (e) {
      console.warn('Data listener error:', e);
    }
  });
}

export function subscribeToSyncState(listener: SyncStateListener): () => void {
  syncStateListeners.add(listener);
  // Initial fire
  listener({ isSyncing, pendingCount: getSyncQueue().length, lastSyncedAt, error: lastSyncError });
  return () => syncStateListeners.delete(listener);
}

export function subscribeToDataChanges(listener: DataChangeListener): () => void {
  dataChangeListeners.add(listener);
  return () => dataChangeListeners.delete(listener);
}

// -------------------------------------------------------------
// Offline Queue Management
// -------------------------------------------------------------
function readSyncQueue(storageKey = getScopedStorageKey(STORAGE_KEYS.SYNC_QUEUE)): SyncQueueItem[] {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function getSyncQueue(): SyncQueueItem[] {
  return readSyncQueue();
}

function saveSyncQueue(queue: SyncQueueItem[], storageKey = getScopedStorageKey(STORAGE_KEYS.SYNC_QUEUE)) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(queue));
    notifySyncState();
  } catch (e) {
    console.warn('Failed to save sync queue:', e);
  }
}

function enqueueSync(coll: 'positions' | 'calculations' | 'vessels' | 'preferences', action: 'upsert' | 'delete', id: string, data: any) {
  const current = getSyncQueue();
  // Filter out any older pending operations for the same entity item
  const filtered = current.filter(item => !(item.collection === coll && item.id === id));
  const queueItem: SyncQueueItem = {
    id,
    collection: coll,
    action,
    data,
    timestamp: new Date().toISOString()
  };
  saveSyncQueue([...filtered, queueItem]);
}

// -------------------------------------------------------------
// Positions (Local-First)
// -------------------------------------------------------------
export function loadSavedPositions(): SavedPosition[] {
  try {
    const positionsKey = getScopedStorageKey(STORAGE_KEYS.POSITIONS);
    const migrationKey = getScopedStorageKey(LEGACY_WAYPOINTS_MIGRATION_KEY);
    const raw = localStorage.getItem(positionsKey);
    let positions: SavedPosition[] = raw ? JSON.parse(raw) : [];

    // Migrate legacy waypoints once per workspace, even when saved positions already exist.
    if (localStorage.getItem(migrationKey) !== 'true') {
      const legacyRaw = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.LEGACY_WAYPOINTS));
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        if (Array.isArray(legacy) && legacy.length > 0) {
          positions = mergeLegacyWaypoints(positions, legacy);
          localStorage.setItem(positionsKey, JSON.stringify(positions));
        }
      }
      localStorage.setItem(migrationKey, 'true');
    }

    return positions;
  } catch (e) {
    console.warn('Failed to load or migrate saved positions:', e);
    return [];
  }
}

export function saveSavedPositions(positions: SavedPosition[], notify = true) {
  try {
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.POSITIONS), JSON.stringify(positions));
    if (notify) notifyDataChange('positions');
  } catch (e) {
    console.warn('Failed to save positions:', e);
  }
}

export function savePosition(
  name: string,
  latitude: number,
  longitude: number,
  timezone: number,
  source: PositionSource = 'MANUAL',
  notes?: string,
  existingId?: string
): SavedPosition {
  const positions = loadSavedPositions();
  const now = new Date().toISOString();
  const id = existingId || `pos_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  
  const existing = positions.find(p => p.id === id);
  const position: SavedPosition = {
    id,
    name: name.trim() || `Position (${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°)`,
    latitude,
    longitude,
    timezone,
    source,
    notes: notes?.trim() || existing?.notes || undefined,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    syncStatus: 'pending'
  };

  const updated = [position, ...positions.filter(p => p.id !== id)];
  saveSavedPositions(updated);

  // Enqueue for cloud sync
  enqueueSync('positions', 'upsert', id, position);

  // Attempt sync immediately if online
  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }

  return position;
}

export function deletePosition(id: string): void {
  const positions = loadSavedPositions();
  const updated = positions.filter(p => p.id !== id);
  saveSavedPositions(updated);

  // Enqueue deletion
  enqueueSync('positions', 'delete', id, null);

  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }
}

// -------------------------------------------------------------
// Calculations (Local-First)
// -------------------------------------------------------------
export function loadSavedCalculations(): SavedCalculation[] {
  try {
    const raw = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.CALCULATIONS));
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveSavedCalculations(calcs: SavedCalculation[], notify = true) {
  try {
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.CALCULATIONS), JSON.stringify(calcs));
    if (notify) notifyDataChange('calculations');
  } catch (e) {
    console.warn('Failed to save calculations:', e);
  }
}

export function saveCalculation(
  title: string,
  type: 'almanac' | 'compass' | 'sight' | 'star',
  dateTime: string,
  observerPosition: { lat: number; lon: number; timezone?: number },
  inputParameters: Record<string, any>,
  resultSummary: Record<string, any> | string,
  notes?: string
): SavedCalculation {
  const calcs = loadSavedCalculations();
  const now = new Date().toISOString();
  const id = `calc_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;

  const calc: SavedCalculation = {
    id,
    title: title.trim() || `${type.toUpperCase()} Calculation`,
    type,
    dateTime,
    observerPosition,
    inputParameters,
    resultSummary,
    notes: notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
    syncStatus: 'pending'
  };

  const updated = [calc, ...calcs.filter(c => c.id !== id)].slice(0, 50);
  saveSavedCalculations(updated);

  // Add to recent history automatically as well
  addRecentHistory(title, type, typeof resultSummary === 'string' ? resultSummary : JSON.stringify(resultSummary), observerPosition);

  // Enqueue for cloud sync
  enqueueSync('calculations', 'upsert', id, calc);

  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }

  return calc;
}

export function deleteCalculation(id: string): void {
  const calcs = loadSavedCalculations();
  const updated = calcs.filter(c => c.id !== id);
  saveSavedCalculations(updated);

  enqueueSync('calculations', 'delete', id, null);

  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }
}

// -------------------------------------------------------------
// Recent History (Local Cache, max 15)
// -------------------------------------------------------------
export function loadRecentHistory(): RecentHistoryItem[] {
  try {
    const raw = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.HISTORY));
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function addRecentHistory(
  title: string,
  type: 'almanac' | 'compass' | 'sight' | 'star',
  summary: string,
  observerPosition?: { lat: number; lon: number }
) {
  try {
    const current = loadRecentHistory();
    const item: RecentHistoryItem = {
      id: `hist_${Date.now()}`,
      title,
      type,
      summary,
      timestamp: new Date().toISOString(),
      observerPosition
    };
    // Keep max 15 recent items
    const updated = [item, ...current.filter(h => h.title !== title || h.summary !== summary)].slice(0, 15);
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.HISTORY), JSON.stringify(updated));
    notifyDataChange('history');
  } catch (e) {}
}

export function clearRecentHistory() {
  try {
    localStorage.removeItem(getScopedStorageKey(STORAGE_KEYS.HISTORY));
    notifyDataChange('history');
  } catch (e) {}
}

// -------------------------------------------------------------
// Vessels (Local-First)
// -------------------------------------------------------------
export function loadVessels(): VesselProfile[] {
  try {
    const raw = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.VESSELS));
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveVessels(vessels: VesselProfile[], notify = true) {
  try {
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.VESSELS), JSON.stringify(vessels));
    if (notify) notifyDataChange('vessels');
  } catch (e) {
    console.warn('Failed to save vessels:', e);
  }
}

export function saveVessel(vesselData: Partial<VesselProfile> & { name: string }): VesselProfile {
  const vessels = loadVessels();
  const now = new Date().toISOString();
  const id = vesselData.id || `vessel_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  const existing = vessels.find(v => v.id === id);

  const vessel: VesselProfile = {
    id,
    name: vesselData.name.trim(),
    imo: vesselData.imo?.trim() || undefined,
    mmsi: vesselData.mmsi?.trim() || undefined,
    callSign: vesselData.callSign?.trim() || undefined,
    length: typeof vesselData.length === 'number' ? vesselData.length : undefined,
    beam: typeof vesselData.beam === 'number' ? vesselData.beam : undefined,
    draft: typeof vesselData.draft === 'number' ? vesselData.draft : undefined,
    notes: vesselData.notes?.trim() || undefined,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    syncStatus: 'pending'
  };

  const updated = [vessel, ...vessels.filter(v => v.id !== id)];
  saveVessels(updated);

  enqueueSync('vessels', 'upsert', id, vessel);

  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }

  return vessel;
}

export function deleteVessel(id: string): void {
  const vessels = loadVessels();
  const updated = vessels.filter(v => v.id !== id);
  saveVessels(updated);

  enqueueSync('vessels', 'delete', id, null);

  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }
}

// -------------------------------------------------------------
// User Preferences (Local-First)
// -------------------------------------------------------------
const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'system',
  units: 'nautical',
  timeFormat: '24h',
  coordinateFormat: 'dms',
  defaultTab: 'almanac',
  updatedAt: new Date().toISOString()
};

export function loadUserPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.PREFERENCES));
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch (e) {
    return DEFAULT_PREFERENCES;
  }
}

export function saveUserPreferences(prefs: Partial<UserPreferences>): UserPreferences {
  const current = loadUserPreferences();
  const updated: UserPreferences = {
    ...current,
    ...prefs,
    updatedAt: new Date().toISOString()
  };

  try {
    localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.PREFERENCES), JSON.stringify(updated));
    notifyDataChange('preferences');
  } catch (e) {}

  enqueueSync('preferences', 'upsert', 'default', updated);

  if (navigator.onLine && auth.currentUser) {
    processSyncQueue();
  }

  return updated;
}

// -------------------------------------------------------------
// Cloud Sync Queue Processor
// -------------------------------------------------------------
export async function processSyncQueue(allowDuringFullSync = false): Promise<{ success: boolean; processed: number }> {
  if (isSyncing || (isFullSyncing && !allowDuringFullSync) || !navigator.onLine) {
    return { success: false, processed: 0 };
  }

  const user = auth.currentUser;
  if (!user || activeStorageScope !== 'user:' + user.uid) {
    return { success: false, processed: 0 };
  }

  const syncScope = activeStorageScope;
  const queueStorageKey = getScopedStorageKey(STORAGE_KEYS.SYNC_QUEUE);
  const isCurrentAccount = () => auth.currentUser?.uid === user.uid && activeStorageScope === syncScope;
  const queue = readSyncQueue(queueStorageKey);
  if (queue.length === 0) {
    return { success: true, processed: 0 };
  }

  isSyncing = true;
  lastSyncError = null;
  notifySyncState();

  const processedItems: SyncQueueItem[] = [];
  let processedCount = 0;

  for (const item of queue) {
    if (!isCurrentAccount()) {
      lastSyncError = 'Account changed during sync';
      break;
    }
    try {
      const itemRef = doc(db, 'users', user.uid, item.collection, item.id);
      if (item.action === 'delete') {
        await deleteDoc(itemRef);
      } else {
        // Strip client-only syncStatus before sending to Firestore
        const { syncStatus, ...dataToUpload } = item.data;
        await setDoc(itemRef, {
          ...dataToUpload,
          userId: user.uid,
          cloudUpdatedAt: serverTimestamp()
        }, { merge: true });
      }

      if (!isCurrentAccount()) {
        lastSyncError = 'Account changed during sync';
        break;
      }

      // Mark locally as synced
      if (item.collection === 'positions') {
        const positions = loadSavedPositions();
        const p = positions.find(x => x.id === item.id);
        if (p && item.action !== 'delete') {
          p.syncStatus = 'synced';
          saveSavedPositions(positions, false);
        }
      } else if (item.collection === 'calculations') {
        const calcs = loadSavedCalculations();
        const c = calcs.find(x => x.id === item.id);
        if (c && item.action !== 'delete') {
          c.syncStatus = 'synced';
          saveSavedCalculations(calcs, false);
        }
      } else if (item.collection === 'vessels') {
        const vessels = loadVessels();
        const v = vessels.find(x => x.id === item.id);
        if (v && item.action !== 'delete') {
          v.syncStatus = 'synced';
          saveVessels(vessels, false);
        }
      }

      processedItems.push(item);
      processedCount++;
    } catch (err: any) {
      console.warn(`[SyncEngine] Failed syncing ${item.collection}/${item.id}:`, err);
      lastSyncError = err?.message || 'Sync failed';
      if (!isCurrentAccount()) break;
    }
  }

  saveSyncQueue(removeProcessedQueueItems(readSyncQueue(queueStorageKey), processedItems), queueStorageKey);
  lastSyncedAt = new Date().toISOString();
  isSyncing = false;
  notifySyncState();
  notifyDataChange('all');

  return { success: isCurrentAccount() && readSyncQueue(queueStorageKey).length === 0, processed: processedCount };
}

// -------------------------------------------------------------
// Full 2-Way Sync / Cloud Pull with Deterministic Conflict Resolution
// -------------------------------------------------------------
export async function syncAllWithCloud(user = auth.currentUser): Promise<{ success: boolean; message: string }> {
  if (!user || !navigator.onLine || activeStorageScope !== 'user:' + user.uid) {
    return { success: false, message: 'Offline, not signed in, or account storage is not active' };
  }

  if (isFullSyncing) {
    if (user) pendingFullSyncUid = user.uid;
    return { success: false, message: 'A full sync is already running; the latest account sync is queued' };
  }
  const syncScope = activeStorageScope;
  const isCurrentAccount = () => auth.currentUser?.uid === user.uid && activeStorageScope === syncScope;
  isFullSyncing = true;

  try {
    // Flush queued writes first; do not pull stale cloud data over pending deletes/updates.
    const outgoing = await processSyncQueue(true);
    if (!isCurrentAccount()) return { success: false, message: 'Account changed during sync' };
    if (!outgoing.success) return { success: false, message: 'Some local changes are still pending. Full sync was paused to protect them.' };
    isSyncing = true;
    notifySyncState();

    // 2. Pull remote positions
    const posSnap = await getDocs(collection(db, 'users', user.uid, 'positions'));
    if (!isCurrentAccount()) return { success: false, message: 'Account changed during sync' };
    const localPositions = loadSavedPositions();
    const posMap = new Map<string, SavedPosition>();
    localPositions.forEach(p => posMap.set(p.id, p));

    posSnap.forEach(docSnap => {
      const remote = docSnap.data() as SavedPosition;
      const local = posMap.get(remote.id);
      if (!local) {
        posMap.set(remote.id, { ...remote, syncStatus: 'synced' });
      } else {
        // Deterministic Conflict Resolution: latest updatedAt wins
        const remoteTime = new Date(remote.updatedAt || 0).getTime();
        const localTime = new Date(local.updatedAt || 0).getTime();
        if (remoteTime > localTime) {
          posMap.set(remote.id, { ...remote, syncStatus: 'synced' });
        }
      }
    });

    // Check if any local positions need to be uploaded to cloud
    const pendingPositionDeletes = new Set(getSyncQueue().filter(item => item.collection === 'positions' && item.action === 'delete').map(item => item.id));
    const mergedPositions = mergeLatestLocalRecords(Array.from(posMap.values()), loadSavedPositions(), pendingPositionDeletes);
    saveSavedPositions(mergedPositions, false);
    mergedPositions.forEach(p => {
      if (p.syncStatus !== 'synced') {
        enqueueSync('positions', 'upsert', p.id, p);
      }
    });

    // 3. Pull remote calculations
    const calcSnap = await getDocs(collection(db, 'users', user.uid, 'calculations'));
    if (!isCurrentAccount()) return { success: false, message: 'Account changed during sync' };
    const localCalcs = loadSavedCalculations();
    const calcMap = new Map<string, SavedCalculation>();
    localCalcs.forEach(c => calcMap.set(c.id, c));

    calcSnap.forEach(docSnap => {
      const remote = docSnap.data() as SavedCalculation;
      const local = calcMap.get(remote.id);
      if (!local) {
        calcMap.set(remote.id, { ...remote, syncStatus: 'synced' });
      } else {
        const remoteTime = new Date(remote.updatedAt || 0).getTime();
        const localTime = new Date(local.updatedAt || 0).getTime();
        if (remoteTime > localTime) {
          calcMap.set(remote.id, { ...remote, syncStatus: 'synced' });
        }
      }
    });

    const pendingCalculationDeletes = new Set(getSyncQueue().filter(item => item.collection === 'calculations' && item.action === 'delete').map(item => item.id));
    const mergedCalcs = mergeLatestLocalRecords(Array.from(calcMap.values()), loadSavedCalculations(), pendingCalculationDeletes).slice(0, 50);
    saveSavedCalculations(mergedCalcs, false);
    mergedCalcs.forEach(c => {
      if (c.syncStatus !== 'synced') {
        enqueueSync('calculations', 'upsert', c.id, c);
      }
    });

    // 4. Pull remote vessels
    const vesselSnap = await getDocs(collection(db, 'users', user.uid, 'vessels'));
    if (!isCurrentAccount()) return { success: false, message: 'Account changed during sync' };
    const localVessels = loadVessels();
    const vesselMap = new Map<string, VesselProfile>();
    localVessels.forEach(v => vesselMap.set(v.id, v));

    vesselSnap.forEach(docSnap => {
      const remote = docSnap.data() as VesselProfile;
      const local = vesselMap.get(remote.id);
      if (!local) {
        vesselMap.set(remote.id, { ...remote, syncStatus: 'synced' });
      } else {
        const remoteTime = new Date(remote.updatedAt || 0).getTime();
        const localTime = new Date(local.updatedAt || 0).getTime();
        if (remoteTime > localTime) {
          vesselMap.set(remote.id, { ...remote, syncStatus: 'synced' });
        }
      }
    });

    const pendingVesselDeletes = new Set(getSyncQueue().filter(item => item.collection === 'vessels' && item.action === 'delete').map(item => item.id));
    const mergedVessels = mergeLatestLocalRecords(Array.from(vesselMap.values()), loadVessels(), pendingVesselDeletes);
    saveVessels(mergedVessels, false);
    mergedVessels.forEach(v => {
      if (v.syncStatus !== 'synced') {
        enqueueSync('vessels', 'upsert', v.id, v);
      }
    });

    // 5. Pull remote preferences
    const prefSnap = await getDoc(doc(db, 'users', user.uid, 'preferences', 'default'));
    if (!isCurrentAccount()) return { success: false, message: 'Account changed during sync' };
    if (prefSnap.exists()) {
      const remotePref = prefSnap.data() as UserPreferences;
      const localPref = loadUserPreferences();
      const remoteTime = new Date(remotePref.updatedAt || 0).getTime();
      const localTime = new Date(localPref.updatedAt || 0).getTime();
      if (remoteTime > localTime) {
        localStorage.setItem(getScopedStorageKey(STORAGE_KEYS.PREFERENCES), JSON.stringify(remotePref));
      }
    }

    // Flush writes created during the pull after releasing the pull lock.
    isSyncing = false;
    const outgoingAfterPull = await processSyncQueue(true);
    if (!isCurrentAccount()) return { success: false, message: 'Account changed during sync' };
    if (!outgoingAfterPull.success) return { success: false, message: 'Cloud data was pulled, but some local changes remain queued.' };

    lastSyncedAt = new Date().toISOString();
    lastSyncError = null;
    isSyncing = false;
    notifySyncState();
    notifyDataChange('all');

    return { success: true, message: 'All personal data synchronized' };
  } catch (err: any) {
    console.warn('[SyncEngine] Cloud sync failed:', err);
    lastSyncError = err?.message || 'Sync error';
    isSyncing = false;
    notifySyncState();
    return { success: false, message: lastSyncError || 'Sync failed' };
  } finally {
    isSyncing = false;
    isFullSyncing = false;
    notifySyncState();

    const pendingUid = pendingFullSyncUid;
    pendingFullSyncUid = null;
    const nextUser = auth.currentUser;
    if (pendingUid && nextUser?.uid === pendingUid && activeStorageScope === 'user:' + pendingUid) {
      void Promise.resolve().then(() => syncAllWithCloud(nextUser));
    }
  }
}

// -------------------------------------------------------------
// Network & Auto-Sync Initializer
// -------------------------------------------------------------
let isInitialized = false;

export function initSyncEngine() {
  if (isInitialized || typeof window === 'undefined') return;
  isInitialized = true;

  // Listen for online events
  window.addEventListener('online', () => {
    notifySyncState();
    if (auth.currentUser) {
      syncAllWithCloud(auth.currentUser);
    }
  });

  window.addEventListener('offline', () => {
    notifySyncState();
  });

  // Check queue every 60 seconds if online and authenticated
  setInterval(() => {
    if (navigator.onLine && auth.currentUser && getSyncQueue().length > 0) {
      processSyncQueue();
    }
  }, 60000);
}

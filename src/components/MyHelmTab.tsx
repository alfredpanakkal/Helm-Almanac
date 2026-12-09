import React, { useState, useEffect } from 'react';
import { 
  ObserverPosition, 
  SavedPosition, 
  SavedCalculation, 
  RecentHistoryItem, 
  VesselProfile, 
  UserPreferences,
  PositionSource
} from '../types';
import { 
  loadSavedPositions, 
  savePosition, 
  deletePosition,
  loadSavedCalculations,
  deleteCalculation,
  loadRecentHistory,
  clearRecentHistory,
  loadVessels,
  saveVessel,
  deleteVessel,
  loadUserPreferences,
  saveUserPreferences,
  syncAllWithCloud,
  subscribeToSyncState,
  subscribeToDataChanges,
  getSyncQueue,
  saveCalculation
} from '../utils/syncEngine';
import { formatNautical, degToDMS, dmsToDeg } from '../utils/astronomy';
import { 
  Anchor, 
  Bookmark, 
  Compass, 
  Ship, 
  Clock, 
  Sliders, 
  RotateCw, 
  Trash2, 
  Edit3, 
  Check, 
  MapPin, 
  Plus, 
  ExternalLink, 
  Calendar,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  AlertCircle,
  Save,
  CheckCircle2,
  X
} from 'lucide-react';
import { User } from 'firebase/auth';

interface MyHelmTabProps {
  observer: ObserverPosition;
  onChangeObserver: (pos: ObserverPosition) => void;
  user: User | null;
  onLogin: () => void;
  onLogout: () => void;
  onNavigateTab: (tab: any) => void;
}

export const MyHelmTab: React.FC<MyHelmTabProps> = ({
  observer,
  onChangeObserver,
  user,
  onLogin,
  onLogout,
  onNavigateTab
}) => {
  const [activeSection, setActiveSection] = useState<'positions' | 'calculations' | 'history' | 'vessels' | 'preferences'>('positions');
  
  // Data state
  const [positions, setPositions] = useState<SavedPosition[]>([]);
  const [calculations, setCalculations] = useState<SavedCalculation[]>([]);
  const [history, setHistory] = useState<RecentHistoryItem[]>([]);
  const [vessels, setVessels] = useState<VesselProfile[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(loadUserPreferences());

  // Sync state
  const [syncState, setSyncState] = useState({ isSyncing: false, pendingCount: 0, lastSyncedAt: null as string | null, error: null as string | null });
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Position Modal/Form state
  const [isEditingPosition, setIsEditingPosition] = useState(false);
  const [positionForm, setPositionForm] = useState<{
    id?: string;
    name: string;
    latDeg: number;
    latMin: number;
    latDir: 'N' | 'S';
    lonDeg: number;
    lonMin: number;
    lonDir: 'E' | 'W';
    timezone: number;
    source: PositionSource;
    notes: string;
  }>({
    name: '',
    latDeg: 0,
    latMin: 0,
    latDir: 'N',
    lonDeg: 0,
    lonMin: 0,
    lonDir: 'E',
    timezone: observer.timezone,
    source: 'MANUAL',
    notes: ''
  });

  // Vessel Form state
  const [isEditingVessel, setIsEditingVessel] = useState(false);
  const [vesselForm, setVesselForm] = useState<{
    id?: string;
    name: string;
    imo?: string;
    mmsi?: string;
    callSign?: string;
    length?: number;
    beam?: number;
    draft?: number;
    notes?: string;
  }>({
    name: '',
    imo: '',
    mmsi: '',
    callSign: '',
    length: undefined,
    beam: undefined,
    draft: undefined,
    notes: ''
  });

  const refreshAllData = () => {
    setPositions(loadSavedPositions());
    setCalculations(loadSavedCalculations());
    setHistory(loadRecentHistory());
    setVessels(loadVessels());
    setPreferences(loadUserPreferences());
  };

  useEffect(() => {
    refreshAllData();

    const unsubSync = subscribeToSyncState(setSyncState);
    const unsubData = subscribeToDataChanges(() => {
      refreshAllData();
    });

    return () => {
      unsubSync();
      unsubData();
    };
  }, []);

  const handleManualSync = async () => {
    if (!user) {
      onLogin();
      return;
    }
    setSyncFeedback('Synchronizing...');
    const result = await syncAllWithCloud(user);
    if (result.success) {
      setSyncFeedback('Synchronized with cloud');
    } else {
      setSyncFeedback(result.message || 'Sync failed');
    }
    setTimeout(() => setSyncFeedback(null), 3000);
  };

  // -------------------------------------------------------------
  // Position Handlers
  // -------------------------------------------------------------
  const handleOpenAddCurrentPosition = () => {
    const latDms = degToDMS(observer.lat);
    const lonDms = degToDMS(observer.lon);
    setPositionForm({
      name: '',
      latDeg: latDms.d,
      latMin: Math.round((latDms.m + latDms.s / 60) * 10) / 10,
      latDir: observer.lat >= 0 ? 'N' : 'S',
      lonDeg: lonDms.d,
      lonMin: Math.round((lonDms.m + lonDms.s / 60) * 10) / 10,
      lonDir: observer.lon >= 0 ? 'E' : 'W',
      timezone: observer.timezone,
      source: 'MANUAL',
      notes: ''
    });
    setIsEditingPosition(true);
  };

  const handleSavePositionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = dmsToDeg(positionForm.latDeg, positionForm.latMin, 0, positionForm.latDir === 'N' ? 1 : -1);
    const lon = dmsToDeg(positionForm.lonDeg, positionForm.lonMin, 0, positionForm.lonDir === 'E' ? 1 : -1);

    savePosition(
      positionForm.name,
      lat,
      lon,
      positionForm.timezone,
      positionForm.source,
      positionForm.notes,
      positionForm.id
    );

    setIsEditingPosition(false);
    refreshAllData();
  };

  const handleApplyPosition = (pos: SavedPosition) => {
    onChangeObserver({
      ...observer,
      lat: pos.latitude,
      lon: pos.longitude,
      timezone: pos.timezone
    });
    setSyncFeedback(`Applied ${pos.name} as active observer position`);
    setTimeout(() => setSyncFeedback(null), 2500);
  };

  // -------------------------------------------------------------
  // Vessel Handlers
  // -------------------------------------------------------------
  const handleSaveVesselSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vesselForm.name.trim()) return;

    saveVessel({
      id: vesselForm.id,
      name: vesselForm.name,
      imo: vesselForm.imo,
      mmsi: vesselForm.mmsi,
      callSign: vesselForm.callSign,
      length: vesselForm.length,
      beam: vesselForm.beam,
      draft: vesselForm.draft,
      notes: vesselForm.notes
    });

    setIsEditingVessel(false);
    refreshAllData();
  };

  // -------------------------------------------------------------
  // History Promotion Handler
  // -------------------------------------------------------------
  const handlePromoteHistoryItem = (item: RecentHistoryItem) => {
    saveCalculation(
      item.title,
      item.type,
      item.timestamp,
      item.observerPosition || { lat: observer.lat, lon: observer.lon, timezone: observer.timezone },
      {},
      item.summary,
      'Saved from recent activity history'
    );
    refreshAllData();
    setSyncFeedback('Saved to permanent calculations');
    setTimeout(() => setSyncFeedback(null), 2500);
  };

  return (
    <div className="space-y-4">
      {/* SECTION HEADER & NAVIGATION BAR */}
      <div className="instrument-panel p-4 sm:p-5 shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
          <div className="flex items-center gap-2">
            <Anchor className="w-5 h-5 text-[var(--brass)]" />
            <div>
              <h2 className="font-serif font-semibold text-lg text-[var(--ink)]">My Helm</h2>
              <p className="text-[11px] text-[var(--ink-soft)] font-sans">
                Personal navigation logbook, saved waypoints, vessel records, and local-first cloud sync
              </p>
            </div>
          </div>

          {/* CLOUD & SYNC ACTIONS */}
          <div className="flex items-center gap-2">
            {syncState.pendingCount > 0 && (
              <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                {syncState.pendingCount} pending offline {syncState.pendingCount === 1 ? 'change' : 'changes'}
              </span>
            )}

            <button
              onClick={handleManualSync}
              disabled={syncState.isSyncing}
              className="text-xs font-mono px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink)] cursor-pointer transition-all flex items-center gap-1.5"
              title={user ? "Sync local changes with cloud" : "Sign in to enable cloud sync"}
            >
              <RotateCw className={`w-3.5 h-3.5 text-[var(--brass)] ${syncState.isSyncing ? 'animate-spin' : ''}`} />
              <span>{syncState.isSyncing ? 'Syncing...' : user ? 'Cloud Sync' : 'Sign in to Sync'}</span>
            </button>
          </div>
        </div>

        {/* FEEDBACK BANNER */}
        {syncFeedback && (
          <div className="mt-3 p-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded text-xs font-mono flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{syncFeedback}</span>
          </div>
        )}

        {/* SECTION TABS */}
        <nav aria-label="My Helm sections" className="flex border-b border-[var(--line)] pt-3 gap-1 overflow-x-auto">
          {[
            { id: 'positions', label: `Saved Positions (${positions.length})`, icon: MapPin },
            { id: 'calculations', label: `Calculations (${calculations.length})`, icon: Bookmark },
            { id: 'history', label: `Recent (${history.length})`, icon: Clock },
            { id: 'vessels', label: `My Vessels (${vessels.length})`, icon: Ship },
            { id: 'preferences', label: 'Preferences', icon: Sliders }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id as any)} aria-pressed={isActive}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-serif font-medium border-b-2 cursor-pointer transition-all shrink-0 ${
                  isActive
                    ? 'border-[var(--brass)] text-[var(--brass)] font-semibold'
                    : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)] hover:border-[var(--line)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 1: SAVED POSITIONS */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'positions' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Saved Navigation Positions</h3>
              <p className="text-[11px] text-[var(--ink-soft)] font-sans">
                Positions saved on this device. Click "Apply" to instantly set active observer coordinates.
              </p>
            </div>
            <button
              onClick={handleOpenAddCurrentPosition}
              className="text-xs font-mono px-3 py-1.5 bg-[var(--brass)] text-amber-950 font-semibold rounded-lg hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save Current Position</span>
            </button>
          </div>

          {positions.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--ink-soft)] border border-dashed border-[var(--line)] rounded-lg">
              No saved positions yet. Use "Save Current Position" or add a custom waypoint.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {positions.map(pos => (
                <div
                  key={pos.id}
                  className="surface-hover p-3 bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg flex flex-col justify-between space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-serif font-semibold text-sm text-[var(--ink)]">{pos.name}</h4>
                      <div className="font-mono text-xs text-[var(--brass)] font-medium mt-0.5">
                        {formatNautical(pos.latitude, true)} · {formatNautical(pos.longitude, false)}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--card)] text-[var(--ink-soft)]">
                      {pos.source || 'MANUAL'}
                    </span>
                  </div>

                  {pos.notes && (
                    <p className="text-[11px] text-[var(--ink-soft)] font-sans italic border-l-2 border-[var(--brass)] pl-2">
                      {pos.notes}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--line)] text-[10px] font-mono text-[var(--ink-soft)]">
                    <span className="flex items-center gap-1">
                      UTC{pos.timezone >= 0 ? `+${pos.timezone}` : pos.timezone}
                      {pos.syncStatus === 'synced' ? (
                        <span className="text-emerald-600 dark:text-emerald-400">· Synced</span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">· Local</span>
                      )}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleApplyPosition(pos)}
                        className="px-2 py-1 bg-[var(--brass)] text-amber-950 font-semibold rounded text-[10px] hover:opacity-90 transition-opacity cursor-pointer"
                        title="Set as Observer Position"
                      >
                        Apply Position
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete saved position "${pos.name}"?`)) deletePosition(pos.id);
                        }}
                        className="p-1 text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Delete position"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 2: SAVED CALCULATIONS */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'calculations' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div>
            <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Saved Calculations & Observations</h3>
            <p className="text-[11px] text-[var(--ink-soft)] font-sans">
              Archived astronomical calculations, sight reductions, and ephemeris snapshots.
            </p>
          </div>

          {calculations.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--ink-soft)] border border-dashed border-[var(--line)] rounded-lg">
              No saved calculations. You can save calculation snapshots from the Almanac or Compass tabs.
            </div>
          ) : (
            <div className="space-y-3">
              {calculations.map(calc => (
                <div
                  key={calc.id}
                  className="surface-hover p-3 bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-semibold text-sm text-[var(--ink)]">{calc.title}</span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--card)] text-[var(--brass)] font-semibold">
                          {calc.type}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--ink-soft)] mt-0.5 block">
                        Observed: {calc.dateTime} @ {formatNautical(calc.observerPosition.lat, true)}, {formatNautical(calc.observerPosition.lon, false)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          onChangeObserver({
                            ...observer,
                            lat: calc.observerPosition.lat,
                            lon: calc.observerPosition.lon,
                            timezone: calc.observerPosition.timezone ?? observer.timezone
                          });
                          setSyncFeedback(`Restored coordinates for ${calc.title}`);
                          setTimeout(() => setSyncFeedback(null), 2500);
                        }}
                        className="px-2 py-1 bg-[var(--paper)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-[10px] font-mono text-[var(--ink)] cursor-pointer"
                        title="Apply saved calculation coordinates"
                      >
                        Restore Coordinates
                      </button>
                      <button
                        onClick={() => {
                        if (window.confirm(`Delete saved calculation "${calc.title}"?`)) deleteCalculation(calc.id);
                      }}
                        className="p-1 text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Delete calculation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Summary Box */}
                  <div className="bg-[var(--card)] p-2.5 rounded border border-[var(--line)] font-mono text-xs text-[var(--ink)] overflow-x-auto">
                    {typeof calc.resultSummary === 'string' ? (
                      <pre className="whitespace-pre-wrap font-sans text-xs">{calc.resultSummary}</pre>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {Object.entries(calc.resultSummary).map(([key, val]) => (
                          <div key={key} className="flex flex-col">
                            <span className="text-[9px] uppercase text-[var(--ink-soft)]">{key}</span>
                            <span className="font-semibold text-xs text-[var(--ink)]">{String(val)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {calc.notes && (
                    <p className="text-[11px] text-[var(--ink-soft)] font-sans italic">
                      Note: {calc.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 3: RECENT CALCULATION HISTORY */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'history' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Recent Activity History</h3>
              <p className="text-[11px] text-[var(--ink-soft)] font-sans">
                Automatic local cache of your recent calculations and astronomical queries (up to 15 items).
              </p>
            </div>
            {history.length > 0 && (
              <button
                onClick={() => {
                  if (window.confirm("Clear all recent activity history from this device?")) clearRecentHistory();
                }}
                className="text-xs font-mono px-2.5 py-1 text-red-500 hover:text-red-700 cursor-pointer"
              >
                Clear History
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--ink-soft)] border border-dashed border-[var(--line)] rounded-lg">
              No recent activity recorded. Run an almanac or compass calculation to populate history.
            </div>
          ) : (
            <div className="space-y-2">
              {history.map(item => (
                <div
                  key={item.id}
                  className="p-2.5 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg flex items-center justify-between gap-3 text-xs font-mono"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] uppercase font-semibold text-[var(--brass)] bg-[var(--card)] px-1.5 py-0.5 rounded border border-[var(--line)] shrink-0">
                      {item.type}
                    </span>
                    <span className="font-medium text-[var(--ink)] truncate">{item.title}</span>
                    <span className="text-[10px] text-[var(--ink-soft)] hidden sm:inline truncate">· {item.summary}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-[var(--ink-soft)]">
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <button
                      onClick={() => handlePromoteHistoryItem(item)}
                      className="px-2 py-1 bg-[var(--card)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-[10px] text-[var(--ink)] cursor-pointer flex items-center gap-1"
                      title="Save to permanent logbook"
                    >
                      <Save className="w-3 h-3 text-[var(--brass)]" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 4: MY VESSELS */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'vessels' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Vessel Profiles</h3>
              <p className="text-[11px] text-[var(--ink-soft)] font-sans">
                Keep vessel specifications and dimensions handy for navigation sight calculations and logbooks.
              </p>
            </div>
            <button
              onClick={() => {
                setVesselForm({ name: '', imo: '', mmsi: '', callSign: '', length: undefined, beam: undefined, draft: undefined, notes: '' });
                setIsEditingVessel(true);
              }}
              className="text-xs font-mono px-3 py-1.5 bg-[var(--brass)] text-amber-950 font-semibold rounded-lg hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Vessel</span>
            </button>
          </div>

          {vessels.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--ink-soft)] border border-dashed border-[var(--line)] rounded-lg">
              No vessel profiles registered. Add your ship, yacht, or training vessel profile.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {vessels.map(vessel => (
                <div
                  key={vessel.id}
                  className="surface-hover p-3 bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Ship className="w-4 h-4 text-[var(--brass)] shrink-0" />
                      <h4 className="font-serif font-semibold text-sm text-[var(--ink)]">{vessel.name}</h4>
                    </div>
                    <button
                      onClick={() => {
                          if (window.confirm(`Delete vessel profile "${vessel.name}"?`)) deleteVessel(vessel.id);
                        }}
                      className="p-1 text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                      title="Delete vessel"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-[var(--ink-soft)] bg-[var(--card)] p-2 rounded border border-[var(--line)]">
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--ink-soft)]">Call Sign</span>
                      <span className="font-medium text-[var(--ink)]">{vessel.callSign || '—'}</span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--ink-soft)]">IMO / MMSI</span>
                      <span className="font-medium text-[var(--ink)]">{vessel.imo || vessel.mmsi || '—'}</span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[var(--ink-soft)]">LOA × Beam</span>
                      <span className="font-medium text-[var(--ink)]">
                        {vessel.length ? `${vessel.length}m` : '—'} × {vessel.beam ? `${vessel.beam}m` : '—'}
                      </span>
                    </div>
                  </div>

                  {vessel.notes && (
                    <p className="text-[11px] text-[var(--ink-soft)] font-sans italic border-l-2 border-[var(--brass)] pl-2">
                      {vessel.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 5: PREFERENCES & CLOUD SYNC */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'preferences' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div>
            <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Nautical & Application Preferences</h3>
            <p className="text-[11px] text-[var(--ink-soft)] font-sans">
              Preferences are saved locally and automatically synced with your personal cloud account when authenticated.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Appearance */}
            <div className="p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] font-semibold">Appearance</label>
              <select aria-label="Appearance theme" value={preferences.theme} onChange={(e) => setPreferences(saveUserPreferences({ theme: e.target.value as UserPreferences['theme'] }))} className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]">
                <option value="system">System (use device setting)</option><option value="light">Light</option><option value="dark">Dark</option>
              </select>
              <p className="text-[10px] text-[var(--ink-soft)]">System follows your device's appearance setting.</p>
            </div>
            {/* Units */}
            <div className="p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] font-semibold">
                Units of Measure
              </label>
              <select
                value={preferences.units}
                onChange={(e) => setPreferences(saveUserPreferences({ units: e.target.value as any }))}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
              >
                <option value="nautical">Nautical (Nautical Miles, Knots)</option>
                <option value="metric">Metric (Kilometers, km/h)</option>
                <option value="imperial">Imperial (Statute Miles, mph)</option>
              </select>
            </div>

            {/* Coordinate Format */}
            <div className="p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] font-semibold">
                Coordinate Display
              </label>
              <select
                value={preferences.coordinateFormat}
                onChange={(e) => setPreferences(saveUserPreferences({ coordinateFormat: e.target.value as any }))}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
              >
                <option value="dms">DMS (Degrees & Minutes: 10° 04.2' N)</option>
                <option value="decimal">Decimal Degrees (10.0700°)</option>
              </select>
            </div>

            {/* Time Format */}
            <div className="p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] font-semibold">
                Time Display
              </label>
              <select
                value={preferences.timeFormat}
                onChange={(e) => setPreferences(saveUserPreferences({ timeFormat: e.target.value as any }))}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
              >
                <option value="24h">24-Hour Maritime Clock (14:30:00)</option>
                <option value="12h">12-Hour AM/PM (02:30:00 PM)</option>
              </select>
            </div>
          </div>

          {/* CLOUD ACCOUNT & SYNC STATUS CARD */}
          <div className="p-4 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-[var(--brass)]" />
                <div>
                  <h4 className="font-serif font-semibold text-sm text-[var(--ink)]">Cloud Synchronization & Account</h4>
                  <p className="text-[11px] text-[var(--ink-soft)] font-sans">
                    {user ? `Connected as ${user.email}` : 'Running in local-first anonymous mode'}
                  </p>
                </div>
              </div>

              {user ? (
                <button
                  onClick={onLogout}
                  className="px-3 py-1.5 border border-[var(--line)] bg-[var(--card)] hover:border-[var(--brass)] text-xs font-mono rounded text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  onClick={onLogin}
                  className="px-3 py-1.5 bg-[var(--brass)] text-amber-950 font-semibold text-xs font-mono rounded hover:opacity-90 cursor-pointer flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In with Google</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--line)] text-xs font-mono text-[var(--ink-soft)]">
              <div>
                <span className="text-[9px] uppercase block">Connection State</span>
                <span className="font-medium text-[var(--ink)]">
                  {navigator.onLine ? 'Online' : 'Offline (Local-First Active)'}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase block">Pending Offline Queue</span>
                <span className="font-medium text-[var(--ink)]">
                  {syncState.pendingCount} items queued
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase block">Last Cloud Sync</span>
                <span className="font-medium text-[var(--ink)]">
                  {syncState.lastSyncedAt ? new Date(syncState.lastSyncedAt).toLocaleTimeString() : 'Not synced yet'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: POSITION EDIT / CREATE */}
      {/* ------------------------------------------------------------- */}
      {isEditingPosition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-[var(--card)] border border-[var(--brass)] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
              <h3 className="font-serif font-semibold text-base text-[var(--ink)]">
                {positionForm.id ? 'Edit Saved Position' : 'Save Observer Position'}
              </h3>
              <button
                onClick={() => setIsEditingPosition(false)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePositionSubmit} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Position / Waypoint Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Cochin Anchorage Light"
                  value={positionForm.name}
                  onChange={(e) => setPositionForm({ ...positionForm, name: e.target.value })}
                  className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Latitude */}
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Latitude (DMS)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={positionForm.latDeg}
                      onChange={(e) => setPositionForm({ ...positionForm, latDeg: parseFloat(e.target.value) || 0 })}
                      className="w-12 p-1.5 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-center text-[var(--ink)]"
                    />
                    <span>°</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="59.9"
                      value={positionForm.latMin}
                      onChange={(e) => setPositionForm({ ...positionForm, latMin: parseFloat(e.target.value) || 0 })}
                      className="w-14 p-1.5 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-center text-[var(--ink)]"
                    />
                    <span>′</span>
                    <select
                      value={positionForm.latDir}
                      onChange={(e) => setPositionForm({ ...positionForm, latDir: e.target.value as any })}
                      className="p-1.5 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] cursor-pointer"
                    >
                      <option value="N">N</option>
                      <option value="S">S</option>
                    </select>
                  </div>
                </div>

                {/* Longitude */}
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Longitude (DMS)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      max="180"
                      value={positionForm.lonDeg}
                      onChange={(e) => setPositionForm({ ...positionForm, lonDeg: parseFloat(e.target.value) || 0 })}
                      className="w-14 p-1.5 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-center text-[var(--ink)]"
                    />
                    <span>°</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="59.9"
                      value={positionForm.lonMin}
                      onChange={(e) => setPositionForm({ ...positionForm, lonMin: parseFloat(e.target.value) || 0 })}
                      className="w-14 p-1.5 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-center text-[var(--ink)]"
                    />
                    <span>′</span>
                    <select
                      value={positionForm.lonDir}
                      onChange={(e) => setPositionForm({ ...positionForm, lonDir: e.target.value as any })}
                      className="p-1.5 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] cursor-pointer"
                    >
                      <option value="E">E</option>
                      <option value="W">W</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Coordinate Source</label>
                  <select
                    value={positionForm.source}
                    onChange={(e) => setPositionForm({ ...positionForm, source: e.target.value as any })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="GPS">GPS Acquired</option>
                    <option value="MANUAL">Manual Entry</option>
                    <option value="ESTIMATED">Estimated / IP</option>
                    <option value="IMPORTED">Imported Chart</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Timezone Offset</label>
                  <input
                    type="number"
                    step="0.5"
                    min="-12"
                    max="14"
                    value={positionForm.timezone}
                    onChange={(e) => setPositionForm({ ...positionForm, timezone: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Notes / Description (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Navigational landmark, berth, or anchorage details..."
                  value={positionForm.notes}
                  onChange={(e) => setPositionForm({ ...positionForm, notes: e.target.value })}
                  className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-[var(--brass)] text-amber-950 font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer text-center"
                >
                  Save Position
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingPosition(false)}
                  className="px-4 py-2 border border-[var(--line)] bg-[var(--paper-dim)] rounded-lg text-[var(--ink)] hover:border-[var(--brass)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: VESSEL CREATE / EDIT */}
      {/* ------------------------------------------------------------- */}
      {isEditingVessel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-[var(--card)] border border-[var(--brass)] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
              <h3 className="font-serif font-semibold text-base text-[var(--ink)]">Add Vessel Profile</h3>
              <button
                onClick={() => setIsEditingVessel(false)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVesselSubmit} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Vessel Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., M/V Celestial Trader"
                  value={vesselForm.name}
                  onChange={(e) => setVesselForm({ ...vesselForm, name: e.target.value })}
                  className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Call Sign</label>
                  <input
                    type="text"
                    placeholder="9V1234"
                    value={vesselForm.callSign}
                    onChange={(e) => setVesselForm({ ...vesselForm, callSign: e.target.value })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">IMO Number</label>
                  <input
                    type="text"
                    placeholder="9123456"
                    value={vesselForm.imo}
                    onChange={(e) => setVesselForm({ ...vesselForm, imo: e.target.value })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">MMSI</label>
                  <input
                    type="text"
                    placeholder="563000000"
                    value={vesselForm.mmsi}
                    onChange={(e) => setVesselForm({ ...vesselForm, mmsi: e.target.value })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Length (m)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="185.0"
                    value={vesselForm.length || ''}
                    onChange={(e) => setVesselForm({ ...vesselForm, length: parseFloat(e.target.value) || undefined })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Beam (m)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="28.0"
                    value={vesselForm.beam || ''}
                    onChange={(e) => setVesselForm({ ...vesselForm, beam: parseFloat(e.target.value) || undefined })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Draft (m)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="10.5"
                    value={vesselForm.draft || ''}
                    onChange={(e) => setVesselForm({ ...vesselForm, draft: parseFloat(e.target.value) || undefined })}
                    className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[9px] uppercase text-[var(--ink-soft)] mb-1">Vessel Notes</label>
                <textarea
                  rows={2}
                  placeholder="Bridge height, antenna height, or voyage particulars..."
                  value={vesselForm.notes}
                  onChange={(e) => setVesselForm({ ...vesselForm, notes: e.target.value })}
                  className="w-full p-2 border border-[var(--line)] rounded bg-[var(--paper-dim)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-[var(--brass)] text-amber-950 font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer text-center"
                >
                  Save Vessel
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingVessel(false)}
                  className="px-4 py-2 border border-[var(--line)] bg-[var(--paper-dim)] rounded-lg text-[var(--ink)] hover:border-[var(--brass)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

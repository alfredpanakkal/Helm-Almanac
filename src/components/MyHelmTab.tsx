import React, { useState, useEffect, useRef } from 'react';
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
  subscribeToDataChanges,
  saveCalculation,
  loadDeviationCards,
  saveDeviationCard,
  deleteDeviationCard,
  loadActiveDeviationCardId,
  saveActiveDeviationCardId,
  SavedDeviationCard
} from '../utils/localStore';
import { formatNautical, degToDMS, dmsToDeg } from '../utils/astronomy';
import { createLocalBackup, restoreLocalBackup } from '../utils/backup';
import { loadCachedObserver } from '../utils/storage';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useOfflineStatus } from '../hooks/useOfflineStatus';
import { DeviationCardChart } from './DeviationCardChart';
import { 
  Anchor, 
  Bookmark, 
  Compass, 
  Ship, 
  Clock, 
  Sliders, 
  Trash2, 
  Edit3, 
  Check, 
  MapPin, 
  Plus, 
  ExternalLink, 
  Calendar,
  Save,
  CheckCircle2,
  Download,
  Upload,
  Pause,
  RefreshCw,
  X
} from 'lucide-react';

interface MyHelmTabProps {
  observer: ObserverPosition;
  onChangeObserver: (pos: ObserverPosition) => void;
  onRestoreCalculation: (calculation: SavedCalculation) => void;
}

export const MyHelmTab: React.FC<MyHelmTabProps> = ({
  observer,
  onChangeObserver,
  onRestoreCalculation,
}) => {
  const [activeSection, setActiveSection] = useState<'positions' | 'calculations' | 'deviation' | 'history' | 'vessels' | 'preferences'>('positions');
  const { status: offlineStatus, updateAvailable, applyUpdate, start: startOfflineDownload, pause: pauseOfflineDownload, resume: resumeOfflineDownload, retry: retryOfflineDownload } = useOfflineStatus();
  
  // Data state
  const [positions, setPositions] = useState<SavedPosition[]>([]);
  const [calculations, setCalculations] = useState<SavedCalculation[]>([]);
  const [history, setHistory] = useState<RecentHistoryItem[]>([]);
  const [vessels, setVessels] = useState<VesselProfile[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(loadUserPreferences());
  const [deviationCards, setDeviationCards] = useState<SavedDeviationCard[]>(loadDeviationCards);
  const [activeDeviationCardId, setActiveDeviationCardId] = useState(loadActiveDeviationCardId);
  const [deviationDraftId, setDeviationDraftId] = useState('');
  const [deviationDraftName, setDeviationDraftName] = useState('');
  const [deviationDraftText, setDeviationDraftText] = useState(`000, 0.0E
045, 0.0E
090, 0.0E
135, 0.0E
180, 0.0E
225, 0.0E
270, 0.0E
315, 0.0E`);

  const [localFeedback, setLocalFeedback] = useState<string | null>(null);

  // Position Modal/Form state
  const [isEditingPosition, setIsEditingPosition] = useState(false);
  const positionDialogRef = useRef<HTMLDivElement>(null);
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
  const vesselDialogRef = useRef<HTMLDivElement>(null);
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

  useDialogFocus(isEditingPosition, positionDialogRef, () => setIsEditingPosition(false));
  useDialogFocus(isEditingVessel, vesselDialogRef, () => setIsEditingVessel(false));

  const refreshAllData = () => {
    setPositions(loadSavedPositions());
    setCalculations(loadSavedCalculations());
    setHistory(loadRecentHistory());
    setVessels(loadVessels());
    setPreferences(loadUserPreferences());
    const cards = loadDeviationCards();
    setDeviationCards(cards);
    const activeId = loadActiveDeviationCardId();
    setActiveDeviationCardId(cards.some(card => card.id === activeId) ? activeId : '');
  };

  useEffect(() => {
    refreshAllData();

    const unsubData = subscribeToDataChanges(() => {
      refreshAllData();
    });

    return () => {
      unsubData();
    };
  }, []);

  const parseDeviationDraft = (value: string) => value.split(String.fromCharCode(10)).flatMap(line => line.split(';'))
    .map(line => line.trim()).filter(Boolean).map(line => {
      const match = line.match(/^([0-9]+(?:[.][0-9]+)?)[,; ]+([0-9]+(?:[.][0-9]+)?)[ ]*([EW])$/i);
      if (!match) throw new RangeError(`Invalid deviation entry: ${line}`);
      return { heading: Number(match[1]), deviation: Number(match[2]) * (match[3].toUpperCase() === 'E' ? 1 : -1) };
    });

  const openDeviationCard = (card: SavedDeviationCard) => {
    setDeviationDraftId(card.id);
    setDeviationDraftName(card.name);
    setDeviationDraftText(card.points.slice().sort((a, b) => a.heading - b.heading)
      .map(point => `${point.heading.toFixed(1).padStart(5, '0')}, ${Math.abs(point.deviation).toFixed(1)}${point.deviation >= 0 ? 'E' : 'W'}`).join(String.fromCharCode(10)));
  };

  let deviationDraftPreview: Array<{ heading: number; deviation: number }> = [];
  try { deviationDraftPreview = parseDeviationDraft(deviationDraftText); } catch { /* Keep the editor usable while an entry is incomplete. */ }

  const handleSaveDeviationDraft = () => {
    try {
      const shouldActivate = !deviationDraftId || !activeDeviationCardId || activeDeviationCardId === deviationDraftId;
      const card = saveDeviationCard(deviationDraftName, parseDeviationDraft(deviationDraftText), deviationDraftId || undefined);
      if (shouldActivate) {
        saveActiveDeviationCardId(card.id);
        setActiveDeviationCardId(card.id);
      }
      setDeviationDraftId(card.id);
      setDeviationCards(loadDeviationCards());
      setLocalFeedback(shouldActivate ? 'Deviation card saved and set active' : 'Deviation card updated');
    } catch (error) {
      setLocalFeedback(error instanceof Error ? error.message : 'Could not save deviation card');
    }
  };

  const handleSelectActiveDeviationCard = (id: string) => {
    const validId = deviationCards.some(card => card.id === id) ? id : '';
    saveActiveDeviationCardId(validId);
    setActiveDeviationCardId(validId);
  };

  // -------------------------------------------------------------
  // Position Handlers
  // -------------------------------------------------------------
  const handleExportBackup = () => {
    try {
      const blob = new Blob([createLocalBackup()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `helm-almanac-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setLocalFeedback('Local backup exported');
    } catch {
      setLocalFeedback('Could not export local backup');
    }
  };

  const handleImportBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Backup files must be 5 MB or smaller.');
      if (!window.confirm('Restore this backup? The saved local data in this browser will be replaced.')) return;
      restoreLocalBackup(await file.text());
      const restoredObserver = loadCachedObserver();
      if (restoredObserver) onChangeObserver(restoredObserver);
      refreshAllData();
      setLocalFeedback('Local backup restored');
    } catch (error) {
      setLocalFeedback(error instanceof Error ? error.message : 'Could not restore local backup');
    } finally {
      event.target.value = '';
    }
  };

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
    if (!Number.isFinite(positionForm.latDeg) || positionForm.latDeg < 0 || positionForm.latDeg > 90 || !Number.isFinite(positionForm.latMin) || positionForm.latMin < 0 || positionForm.latMin >= 60 || (positionForm.latDeg === 90 && positionForm.latMin > 0) ||
      !Number.isFinite(positionForm.lonDeg) || positionForm.lonDeg < 0 || positionForm.lonDeg > 180 || !Number.isFinite(positionForm.lonMin) || positionForm.lonMin < 0 || positionForm.lonMin >= 60 || (positionForm.lonDeg === 180 && positionForm.lonMin > 0) ||
      !Number.isFinite(positionForm.timezone) || positionForm.timezone < -14 || positionForm.timezone > 14) {
      alert('Enter valid latitude, longitude and UTC offset values.');
      return;
    }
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
    setLocalFeedback(`Applied ${pos.name} as active observer position`);
    setTimeout(() => setLocalFeedback(null), 2500);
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
    setLocalFeedback('Saved to permanent calculations');
    setTimeout(() => setLocalFeedback(null), 2500);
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
                Personal navigation logbook, saved waypoints, vessel records, and device-local storage
              </p>
            </div>
          </div>

          {/* Local backup actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] text-xs font-mono text-[var(--ink)] hover:border-[var(--brass)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export backup
            </button>
            <label className="min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] text-xs font-mono text-[var(--ink)] hover:border-[var(--brass)] cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import backup
              <input type="file" accept="application/json,.json" className="sr-only" onChange={handleImportBackup} />
            </label>
          </div>
        </div>

        {/* FEEDBACK BANNER */}
        {localFeedback && (
          <div className="mt-3 p-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded text-xs font-mono flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{localFeedback}</span>
          </div>
        )}

        {/* SECTION TABS */}
        <nav aria-label="My Helm sections" className="flex border-b border-[var(--line)] pt-3 gap-1 overflow-x-auto">
          {[
            { id: 'positions', label: `Saved Positions (${positions.length})`, icon: MapPin },
            { id: 'calculations', label: `Calculations (${calculations.length})`, icon: Bookmark },
            { id: 'deviation', label: `Deviation Cards (${deviationCards.length})`, icon: Compass },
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
                className={`min-h-11 flex items-center gap-1.5 px-3 py-2 text-xs font-serif font-medium border-b-2 cursor-pointer transition-all shrink-0 ${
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
              className="min-h-11 text-xs font-mono px-3 py-1.5 bg-[var(--brass)] text-amber-950 font-semibold rounded-lg hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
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
                      <span>· On this device</span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleApplyPosition(pos)}
                        className="min-h-11 px-2 py-1 bg-[var(--brass)] text-amber-950 font-semibold rounded text-[10px] hover:opacity-90 transition-opacity cursor-pointer"
                        title="Set as Observer Position"
                      >
                        Apply Position
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete saved position "${pos.name}"?`)) deletePosition(pos.id);
                        }}
                        className="min-h-11 min-w-11 flex items-center justify-center p-1 text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Delete position"
                        aria-label={`Delete saved position ${pos.name}`}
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
                          onRestoreCalculation(calc);
                          setLocalFeedback(`Restored inputs for ${calc.title}`);
                          setTimeout(() => setLocalFeedback(null), 2500);
                        }}
                        className="min-h-11 px-2 py-1 bg-[var(--paper)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-[10px] font-mono text-[var(--ink)] cursor-pointer"
                        title="Restore the saved calculation inputs"
                      >
                        Restore Inputs
                      </button>
                      <button
                        onClick={() => {
                        if (window.confirm(`Delete saved calculation "${calc.title}"?`)) deleteCalculation(calc.id);
                      }}
                        className="p-1 text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Delete calculation"
                        aria-label={`Delete saved calculation ${calc.title}`}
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
      {/* SECTION 3: SHIP DEVIATION CARDS */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'deviation' && (
        <section className="instrument-panel p-4 sm:p-5 shadow-none space-y-4" aria-labelledby="deviation-cards-heading">
          <div>
            <h3 id="deviation-cards-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Ship Deviation Cards</h3>
            <p className="text-[11px] text-[var(--ink-soft)]">Manage the vessel's compass deviation table. The active card is used as the reference in Compass Error calculations.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
            <label className="text-[10px] text-[var(--ink-soft)] space-y-1">
              Active card used by Compass Error
              <select aria-label="Active ship deviation card" value={activeDeviationCardId} onChange={event => handleSelectActiveDeviationCard(event.target.value)} className="w-full p-2 rounded border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-xs">
                <option value="">No card selected</option>
                {deviationCards.map(card => <option key={card.id} value={card.id}>{card.name}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <button type="button" onClick={() => { setDeviationDraftId(''); setDeviationDraftName(''); setDeviationDraftText(`000, 0.0E
045, 0.0E
090, 0.0E
135, 0.0E
180, 0.0E
225, 0.0E
270, 0.0E
315, 0.0E`); }} className="min-h-11 w-full rounded-lg bg-[var(--brass)] text-white px-3 py-2 text-xs font-mono"><Plus className="inline w-3.5 h-3.5 mr-1"/>New deviation card</button>
            </div>
          </div>
          {deviationCards.length === 0 && <p className="text-xs text-[var(--ink-soft)] border border-dashed border-[var(--line)] rounded-lg p-4 text-center">No saved deviation cards yet. Create one using the editor below.</p>}
          {deviationCards.map(card => (
            <article key={card.id} className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div><h4 className="text-sm font-semibold text-[var(--ink)]">{card.name}</h4><p className="text-[10px] text-[var(--ink-soft)]">Updated {new Date(card.updatedAt).toLocaleDateString()}</p></div>
                <div className="flex gap-2 items-center">
                  {activeDeviationCardId === card.id && <span className="text-[10px] text-emerald-700 font-semibold">Active</span>}
                  <button type="button" onClick={() => openDeviationCard(card)} className="min-h-11 text-xs border border-[var(--line)] rounded px-2 py-1"><Edit3 className="inline w-3 h-3 mr-1"/>Edit</button>
                  <button type="button" aria-label={`Delete ${card.name}`} onClick={() => { if (window.confirm(`Delete deviation card "${card.name}"?`)) { deleteDeviationCard(card.id); if (activeDeviationCardId === card.id) handleSelectActiveDeviationCard(''); setDeviationCards(loadDeviationCards()); if (deviationDraftId === card.id) setDeviationDraftId(''); } }} className="min-h-11 min-w-11 flex items-center justify-center text-red-500 p-1"><Trash2 className="w-3.5 h-3.5"/></button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 items-center">
                <div className="grid grid-cols-2 gap-x-3 text-[10px] font-mono">
                  {card.points.slice().sort((a,b) => a.heading-b.heading).map(point => <div key={point.heading} className="flex justify-between border-b border-[var(--line)] py-1"><span>{point.heading.toFixed(0)}°</span><strong>{Math.abs(point.deviation).toFixed(1)}° {point.deviation >= 0 ? 'E' : 'W'}</strong></div>)}
                </div>
                <DeviationCardChart points={card.points} title={card.name}/>
              </div>
            </article>
          ))}
          <div className="rounded-lg border border-[var(--line)] p-3 space-y-3">
            <h4 className="text-xs font-semibold text-[var(--ink)]">{deviationDraftId ? 'Edit deviation card' : 'Create deviation card'}</h4>
            <label className="block text-[10px] text-[var(--ink-soft)]">Card / vessel name<input value={deviationDraftName} onChange={event => setDeviationDraftName(event.target.value)} className="mt-1 w-full p-2 rounded border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-xs" placeholder="Vessel name or card title"/></label>
            <label className="block text-[10px] text-[var(--ink-soft)]">One entry per line: heading, deviation and E/W<textarea rows={8} value={deviationDraftText} onChange={event => setDeviationDraftText(event.target.value)} className="mt-1 w-full p-2 rounded border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-xs font-mono" placeholder={`000, 0.5E
045, 0.8E
090, 0.4E`}/></label>
            <p className="text-[10px] text-[var(--ink-soft)]">Use headings from 000° to below 360°. Enter East as positive and West as negative via the E/W suffix.</p>
            {deviationDraftPreview.length >= 2 && <div className="rounded-lg border border-[var(--line)] p-2"><p className="text-[10px] text-[var(--ink-soft)] mb-1">Live curve preview</p><DeviationCardChart points={deviationDraftPreview} title={deviationDraftName || 'Deviation card draft'}/></div>}
            <div className="flex gap-2"><button type="button" onClick={handleSaveDeviationDraft} className="min-h-11 rounded-lg bg-[var(--accent-green)] text-white px-3 py-2 text-xs">{deviationDraftId ? 'Update card' : 'Save card'}</button><button type="button" onClick={() => { setDeviationDraftId(''); setDeviationDraftName(''); }} className="min-h-11 rounded-lg border border-[var(--line)] px-3 py-2 text-xs">Clear editor</button></div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 4: RECENT CALCULATION HISTORY */}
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
                className="min-h-11 text-xs font-mono px-2.5 py-1 text-red-500 hover:text-red-700 cursor-pointer"
              >
                Clear History
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--ink-soft)] border border-dashed border-[var(--line)] rounded-lg">
              No recent activity recorded. Run an almanac, compass, or sight calculation to populate history.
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
                      className="min-h-11 px-2 py-1 bg-[var(--card)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-[10px] text-[var(--ink)] cursor-pointer flex items-center gap-1"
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
      {/* SECTION 5: MY VESSELS */}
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
                      aria-label={`Delete vessel profile ${vessel.name}`}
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
      {/* SECTION 6: LOCAL PREFERENCES & BACKUP */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'preferences' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div>
            <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Nautical & Application Preferences</h3>
            <p className="text-[11px] text-[var(--ink-soft)] font-sans">
              Preferences are saved on this device and remain available offline.
            </p>
          </div>

          <section aria-labelledby="offline-status-heading" className="rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 id="offline-status-heading" className="text-xs font-semibold text-[var(--ink)]">Offline Status</h4>
                <p className="text-[10px] text-[var(--ink-soft)]">Download the remaining workspaces for use without a connection.</p>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-wide text-[var(--brass)]">
                {offlineStatus.state === 'complete' ? 'Ready offline'
                  : offlineStatus.state === 'downloading' ? 'Downloading'
                    : offlineStatus.state === 'paused' ? 'Paused'
                      : offlineStatus.state === 'failed' ? 'Needs retry'
                        : offlineStatus.state === 'unsupported' ? 'Unavailable'
                          : offlineStatus.state === 'checking' ? 'Checking'
                            : 'Not complete'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[var(--ink-soft)]">
              <span>{offlineStatus.total > 0 ? `${offlineStatus.cached} of ${offlineStatus.total} feature files cached` : 'Checking cached feature files…'}</span>
              {offlineStatus.failed > 0 && <span>{offlineStatus.failed} failed</span>}
            </div>
            {offlineStatus.total > 0 && (
              <progress
                aria-label="Offline download progress"
                className="block w-full h-1.5 accent-[var(--brass)]"
                max={offlineStatus.total}
                value={offlineStatus.cached}
              />
            )}
            {offlineStatus.version && (
              <p className="text-[10px] text-[var(--ink-soft)]">Current cache: {offlineStatus.version}</p>
            )}
            {updateAvailable && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--line)] bg-[var(--card)] p-2">
                <p className="text-[10px] text-[var(--ink-soft)]">A newer app version is ready. Apply it to refresh the cached files.</p>
                <button type="button" onClick={applyUpdate} className="min-h-11 rounded border border-[var(--brass)] px-3 py-2 text-xs font-mono text-[var(--brass)]">
                  Apply update
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {offlineStatus.state === 'downloading' && (
                <button type="button" onClick={pauseOfflineDownload} className="min-h-11 inline-flex items-center gap-1.5 rounded border border-[var(--line)] px-3 py-2 text-xs font-mono">
                  <Pause className="w-3.5 h-3.5" /> Pause
                </button>
              )}
              {offlineStatus.state === 'paused' && (
                <button type="button" onClick={resumeOfflineDownload} className="min-h-11 inline-flex items-center gap-1.5 rounded border border-[var(--line)] px-3 py-2 text-xs font-mono">
                  <Download className="w-3.5 h-3.5" /> Resume
                </button>
              )}
              {(offlineStatus.state === 'idle' || offlineStatus.state === 'partial') && (
                <button type="button" onClick={startOfflineDownload} className="min-h-11 inline-flex items-center gap-1.5 rounded border border-[var(--brass)] px-3 py-2 text-xs font-mono text-[var(--brass)]">
                  <Download className="w-3.5 h-3.5" /> Download for offline
                </button>
              )}
              {offlineStatus.state === 'failed' && (
                <button type="button" onClick={retryOfflineDownload} className="min-h-11 inline-flex items-center gap-1.5 rounded border border-[var(--brass)] px-3 py-2 text-xs font-mono text-[var(--brass)]">
                  <RefreshCw className="w-3.5 h-3.5" /> Retry download
                </button>
              )}
            </div>
            {offlineStatus.state === 'complete' && (
              <p className="text-[10px] text-[var(--ink-soft)]">The Almanac and all lazy-loaded workspaces are cached on this device.</p>
            )}
            {offlineStatus.state === 'failed' && (
              <p role="status" className="text-[10px] text-[var(--ink-soft)]">Some files could not be cached. Reconnect and retry; already cached files are kept.</p>
            )}
          </section>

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
              <label htmlFor="angular-display-format" className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] font-semibold">
                Angular Display Format
              </label>
              <select
                id="angular-display-format"
                aria-label="Angular display format"
                value={preferences.coordinateFormat}
                onChange={(e) => setPreferences(saveUserPreferences({ coordinateFormat: e.target.value as any }))}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
              >
                <option value="dms">DMS — Degrees, minutes, seconds (10° 04′ 12″ N)</option>
                <option value="ddm">DDM — Degrees and decimal minutes (10° 04.2′ N)</option>
                <option value="decimal">DD — Decimal degrees (10.0700°)</option>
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

          
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: POSITION EDIT / CREATE */}
      {/* ------------------------------------------------------------- */}
      {isEditingPosition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div
            ref={positionDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="position-editor-title"
            tabIndex={-1}
            className="bg-[var(--card)] border border-[var(--brass)] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
              <h3 id="position-editor-title" className="font-serif font-semibold text-base text-[var(--ink)]">
                {positionForm.id ? 'Edit Saved Position' : 'Save Observer Position'}
              </h3>
              <button
                onClick={() => setIsEditingPosition(false)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                aria-label="Close position editor"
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
          <div
            ref={vesselDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="vessel-editor-title"
            tabIndex={-1}
            className="bg-[var(--card)] border border-[var(--brass)] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
              <h3 id="vessel-editor-title" className="font-serif font-semibold text-base text-[var(--ink)]">Add Vessel Profile</h3>
              <button
                onClick={() => setIsEditingVessel(false)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                aria-label="Close vessel profile editor"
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

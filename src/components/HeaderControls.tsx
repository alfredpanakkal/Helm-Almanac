import React, { useState, useEffect } from 'react';
import { ObserverPosition } from '../types';
import { 
  MapPin, 
  Calendar, 
  Clock, 
  Anchor, 
  Save, 
  Trash2, 
  Wifi, 
  WifiOff, 
  Check, 
  Smartphone, 
  Edit3, 
  RotateCw, 
  AlertTriangle, 
  X, 
  Loader2,
  Bookmark
} from 'lucide-react';
import { 
  formatNautical, 
  getDeviceTimeAndOffset, 
  getExpectedTimezoneOffsetFromCoords, 
  formatUTCOffset 
} from '../utils/astronomy';
import { loadCachedWaypoints, saveWaypointToCache, deleteWaypointFromCache, SavedWaypoint } from '../utils/storage';
import { subscribeToSyncState, subscribeToDataChanges } from '../utils/syncEngine';

interface HeaderControlsProps {
  observer: ObserverPosition;
  onChange: (obs: ObserverPosition) => void;
}

const PRESET_LOCATIONS = [
  { name: "Malacca Strait", lat: 2.50, lon: 101.50, timezone: 8 },
  { name: "English Channel", lat: 50.50, lon: -1.00, timezone: 1 },
  { name: "Cape Horn", lat: -56.00, lon: -67.25, timezone: -3 },
  { name: "Suez Canal", lat: 29.95, lon: 32.55, timezone: 2 },
  { name: "Mid-Atlantic Void", lat: 35.00, lon: -40.00, timezone: -2 },
  { name: "Cape of Good Hope", lat: -34.35, lon: 18.47, timezone: 2 },
];

export const HeaderControls: React.FC<HeaderControlsProps> = ({ observer, onChange }) => {
  const [showWaypoints, setShowWaypoints] = useState(false);
  const [waypointName, setWaypointName] = useState('');
  const [savedWaypoints, setSavedWaypoints] = useState<SavedWaypoint[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [showSavedFeedback, setShowSavedFeedback] = useState(false);
  const [locationSource, setLocationSource] = useState<'GPS' | 'MANUAL' | 'ESTIMATED'>('MANUAL');
  const [syncState, setSyncState] = useState({ isSyncing: false, pendingCount: 0 });

  // Time Sync & GPS Mismatch state
  const [isAutoSynced, setIsAutoSynced] = useState<boolean>(true);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [mismatchModal, setMismatchModal] = useState<{
    isOpen: boolean;
    lat: number;
    lon: number;
    deviceDate: string;
    deviceTime: string;
    deviceOffset: number;
    locationOffset: number;
    deviceTzName?: string;
  } | null>(null);

  useEffect(() => {
    setSavedWaypoints(loadCachedWaypoints());

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const unsubSync = subscribeToSyncState(s => setSyncState({ isSyncing: s.isSyncing, pendingCount: s.pendingCount }));
    const unsubData = subscribeToDataChanges(() => setSavedWaypoints(loadCachedWaypoints()));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubSync();
      unsubData();
    };
  }, []);

  const handleSaveWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveWaypointToCache(waypointName, observer.lat, observer.lon, observer.timezone, locationSource);
    setSavedWaypoints(updated);
    setWaypointName('');
    setShowSavedFeedback(true);
    setTimeout(() => setShowSavedFeedback(false), 2500);
  };

  const handleDeleteWaypoint = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteWaypointFromCache(id);
    setSavedWaypoints(updated);
  };

  // Manual input state conversions
  const handleLatChange = (degStr: string, minStr: string, dir: "N" | "S") => {
    setLocationSource('MANUAL');
    const d = Math.abs(parseFloat(degStr) || 0);
    const m = Math.abs(parseFloat(minStr) || 0);
    const val = (d + m / 60) * (dir === "N" ? 1 : -1);
    onChange({ ...observer, lat: val });
  };

  const handleLonChange = (degStr: string, minStr: string, dir: "E" | "W") => {
    setLocationSource('MANUAL');
    const d = Math.abs(parseFloat(degStr) || 0);
    const m = Math.abs(parseFloat(minStr) || 0);
    const val = (d + m / 60) * (dir === "E" ? 1 : -1);
    onChange({ ...observer, lon: val });
  };

  const handleDateChange = (newDate: string) => {
    onChange({ ...observer, date: newDate });
    setIsAutoSynced(false);
  };

  const handleTimeChange = (newTime: string) => {
    onChange({ ...observer, time: newTime });
    setIsAutoSynced(false);
  };

  const handleTimezoneChange = (newTz: number) => {
    onChange({ ...observer, timezone: newTz });
    setIsAutoSynced(false);
  };

  const handleReSyncDeviceClock = () => {
    const { dateStr, timeStr, offsetHours } = getDeviceTimeAndOffset();
    onChange({
      ...observer,
      date: dateStr,
      time: timeStr,
      timezone: offsetHours
    });
    setIsAutoSynced(true);
  };

  const getDMS = (val: number) => {
    const absVal = Math.abs(val);
    const d = Math.floor(absVal);
    const m = Math.round((absVal - d) * 60 * 10) / 10;
    return { d, m };
  };

  const latDMS = getDMS(observer.lat);
  const lonDMS = getDMS(observer.lon);

  const getGeoLocation = () => {
    setIsLocating(true);

    const processPosition = (lat: number, lon: number, src: 'GPS' | 'ESTIMATED') => {
      setLocationSource(src);
      const { dateStr, timeStr, offsetHours, timeZoneName } = getDeviceTimeAndOffset();
      const expectedOffset = getExpectedTimezoneOffsetFromCoords(lat, lon);
      const diff = Math.abs(offsetHours - expectedOffset);

      if (diff > 0.5) {
        // Discrepancy detected between device timezone and GPS location
        setMismatchModal({
          isOpen: true,
          lat,
          lon,
          deviceDate: dateStr,
          deviceTime: timeStr,
          deviceOffset: offsetHours,
          locationOffset: expectedOffset,
          deviceTzName: timeZoneName,
        });

        // Pre-populate with GPS coords, device clock, and device offset first
        onChange({
          ...observer,
          lat,
          lon,
          date: dateStr,
          time: timeStr,
          timezone: offsetHours,
        });
        setIsAutoSynced(true);
      } else {
        // Normal matching timezone
        onChange({
          ...observer,
          lat,
          lon,
          date: dateStr,
          time: timeStr,
          timezone: offsetHours,
        });
        setIsAutoSynced(true);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setIsLocating(false);
          processPosition(pos.coords.latitude, pos.coords.longitude, 'GPS');
        },
        async () => {
          // IP Geolocation fallback if GPS fails or permission denied - NEVER misrepresent as GPS
          try {
            const res = await fetch('https://ipapi.co/json/');
            if (res.ok) {
              const data = await res.json();
              if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
                setIsLocating(false);
                processPosition(data.latitude, data.longitude, 'ESTIMATED');
                return;
              }
            }
          } catch (e) {
            console.warn('IP Geolocation fallback failed:', e);
          }
          setIsLocating(false);
          alert("Geolocation acquisition failed. Please check browser permissions or enter coordinates manually.");
        },
        { timeout: 10000, enableHighAccuracy: true }
      );
    } else {
      setIsLocating(false);
      alert("Geolocation is not supported by this browser.");
    }
  };

  return (
    <section className="instrument-panel relative p-4 sm:p-5 mb-0 shadow-none">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[var(--line)]">
        <div className="flex items-center gap-2">
          <Anchor className="w-5 h-5 text-[var(--brass)]" />
          <div>
            <p className="instrument-eyebrow mb-1">Position reference</p>
            <h2 className="instrument-heading text-base sm:text-lg">Observer position</h2>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          {/* Online/Offline Status & Local-First Sync Indicator */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border ${
              isOnline
                ? syncState.isSyncing
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
            }`}
            title={isOnline ? (syncState.isSyncing ? "Syncing changes with cloud..." : "Connected - Local-first cache active & synchronized") : "Offline - Running fully from Local Storage Cache"}
          >
            {isOnline ? (
              syncState.isSyncing ? (
                <RotateCw className="w-3 h-3 text-[var(--brass)] animate-spin" />
              ) : (
                <Wifi className="w-3 h-3" />
              )
            ) : (
              <WifiOff className="w-3 h-3 animate-pulse" />
            )}
            <span>
              {isOnline 
                ? syncState.isSyncing 
                  ? "Syncing..." 
                  : syncState.pendingCount > 0 
                    ? `Online (${syncState.pendingCount} pending sync)` 
                    : "Online (Synced)" 
                : syncState.pendingCount > 0 
                  ? `Offline (${syncState.pendingCount} queued)` 
                  : "Offline (Local Cache Active)"}
            </span>
          </div>

          <button
            onClick={() => setShowWaypoints(!showWaypoints)}
            className="min-h-11 text-xs font-mono px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer transition-all flex items-center gap-1"
            title="Saved Locations & Waypoints"
          >
            <Bookmark className="w-3 h-3 text-[var(--brass)]" />
            <span className="hidden sm:inline">Waypoints</span>
          </button>

          <button
            onClick={getGeoLocation}
            disabled={isLocating}
            className="min-h-11 text-xs font-mono px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer transition-all flex items-center gap-1.5 disabled:opacity-60"
            title="Auto-fill coordinates, date, time & UTC offset from GPS"
          >
            {isLocating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--brass)]" />
                <span>Acquiring...</span>
              </>
            ) : (
              <>
                <MapPin className="w-3.5 h-3.5 text-[var(--brass)]" />
                <span>Get GPS</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* WAYPOINTS / QUICK RECALL DRAWER */}
      {showWaypoints && (
        <div className="mb-4 p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg text-xs space-y-3 animate-fadeIn">
          {/* Form to save current position to offline cache */}
          <form onSubmit={handleSaveWaypoint} className="flex flex-wrap gap-2 items-center">
            <input
              type="text"
              placeholder="Custom Location Name (e.g., Anchorage 4)"
              value={waypointName}
              onChange={(e) => setWaypointName(e.target.value)}
              className="flex-1 min-w-[200px] text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-[var(--brass)] text-amber-950 font-semibold rounded hover:opacity-90 cursor-pointer flex items-center gap-1 text-xs transition-opacity shrink-0"
            >
              {showSavedFeedback ? <Check className="w-3.5 h-3.5 text-emerald-800" /> : <Save className="w-3.5 h-3.5" />}
              <span>{showSavedFeedback ? 'Cached!' : 'Cache Waypoint'}</span>
            </button>
          </form>

          {/* User's Local Storage Cached Waypoints */}
          {savedWaypoints.length > 0 && (
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1.5 font-semibold">
                Saved Offline Waypoints
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                {savedWaypoints.map((wp) => (
                  <div
                    key={wp.id}
                    onClick={() => {
                      onChange({ ...observer, lat: wp.lat, lon: wp.lon, timezone: wp.timezone });
                      setIsAutoSynced(false);
                    }}
                    className="group flex items-center gap-2 px-2.5 py-1 rounded bg-[var(--card)] border border-[var(--line)] hover:border-[var(--brass)] cursor-pointer transition-all text-xs font-mono"
                  >
                    <span className="font-medium text-[var(--ink)]">{wp.name}</span>
                    <span className="text-[10px] text-[var(--ink-soft)]">
                      ({formatNautical(wp.lat, true)}, {formatNautical(wp.lon, false)})
                    </span>
                    {wp.source && (
                      <span className="text-[9px] font-mono px-1 py-0.2 rounded border border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink-soft)]">
                        {wp.source}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteWaypoint(wp.id, e)}
                      className="text-red-400 hover:text-red-600 opacity-60 hover:opacity-100 transition-opacity"
                      title="Remove from Cache"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Standard Presets */}
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1.5 font-semibold">
              Standard Nautical Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_LOCATIONS.map((preset) => (
                <button
                  type="button"
                  key={preset.name}
                  onClick={() => {
                    onChange({ ...observer, lat: preset.lat, lon: preset.lon, timezone: preset.timezone });
                    setIsAutoSynced(false);
                  }}
                  className="px-2.5 py-1 rounded bg-[var(--card)] border border-[var(--line)] hover:border-[var(--brass)] cursor-pointer transition-all text-xs font-mono text-[var(--ink-soft)] hover:text-[var(--ink)]"
                >
                  {preset.name} ({preset.lat >= 0 ? `${preset.lat}°N` : `${Math.abs(preset.lat)}°S`})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* INPUT CONTROLS SECTION */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* LEFT COLUMN: LATITUDE & LONGITUDE DMS INPUTS */}
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
          {/* Latitude DMS inputs */}
          <div>
            <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[var(--brass)]" /> Latitude
            </label>
            <div className="flex min-w-0 gap-1 items-center">
              <input
                type="number"
                min="0"
                max="90"
                value={latDMS.d}
                onChange={(e) => handleLatChange(e.target.value, String(latDMS.m), observer.lat >= 0 ? "N" : "S")}
                className="w-12 text-center text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
              <span className="text-xs font-mono text-[var(--ink-soft)]">°</span>
              <input
                type="number"
                min="0"
                max="59.9"
                step="0.1"
                value={latDMS.m}
                onChange={(e) => handleLatChange(String(latDMS.d), e.target.value, observer.lat >= 0 ? "N" : "S")}
                className="w-16 text-center text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
              <span className="text-xs font-mono text-[var(--ink-soft)]">′</span>
              <select
                value={observer.lat >= 0 ? "N" : "S"}
                onChange={(e) => handleLatChange(String(latDMS.d), String(latDMS.m), e.target.value as "N" | "S")}
                className="text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none cursor-pointer"
              >
                <option value="N">N</option>
                <option value="S">S</option>
              </select>
            </div>
          </div>

          {/* Longitude DMS inputs */}
          <div>
            <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[var(--brass)]" /> Longitude
            </label>
            <div className="flex min-w-0 gap-1 items-center">
              <input
                type="number"
                min="0"
                max="180"
                value={lonDMS.d}
                onChange={(e) => handleLonChange(e.target.value, String(lonDMS.m), observer.lon >= 0 ? "E" : "W")}
                className="w-14 text-center text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
              <span className="text-xs font-mono text-[var(--ink-soft)]">°</span>
              <input
                type="number"
                min="0"
                max="59.9"
                step="0.1"
                value={lonDMS.m}
                onChange={(e) => handleLonChange(String(lonDMS.d), e.target.value, observer.lon >= 0 ? "E" : "W")}
                className="w-16 text-center text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
              <span className="text-xs font-mono text-[var(--ink-soft)]">′</span>
              <select
                value={observer.lon >= 0 ? "E" : "W"}
                onChange={(e) => handleLonChange(String(lonDMS.d), String(lonDMS.m), e.target.value as "E" | "W")}
                className="text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none cursor-pointer"
              >
                <option value="E">E</option>
                <option value="W">W</option>
              </select>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: DATE, TIME, AND UTC OFFSET WITH AUTO-SYNC STATUS BADGE */}
        <div>
          {/* Status Badge & Quick Re-Sync Button */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              {isAutoSynced ? (
                <div 
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-semibold shadow-2xs"
                  title="Date, time, and UTC offset are synced with your browser device clock"
                >
                  <Smartphone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Synced with Device Clock</span>
                </div>
              ) : (
                <div 
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 font-semibold shadow-2xs"
                  title="Values modified manually by user"
                >
                  <Edit3 className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Manual Override</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReSyncDeviceClock}
              className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer transition-all"
              title="Re-sync with current live device clock"
            >
              <RotateCw className="w-2.5 h-2.5 text-[var(--brass)]" />
              <span>Re-Sync Clock</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[var(--brass)]" /> Date (Local)
              </label>
              <input
                type="date"
                value={observer.date}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
            </div>

            <div>
              <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3 text-[var(--brass)]" /> Time (Local)
              </label>
              <input
                type="time"
                step="1"
                value={observer.time}
                onChange={(e) => handleTimeChange(e.target.value)}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
            </div>

            <div>
              <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
                UTC Offset
              </label>
              <select
                value={observer.timezone}
                onChange={(e) => handleTimezoneChange(parseFloat(e.target.value))}
                className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none cursor-pointer"
              >
                {Array.from({ length: 55 }, (_, i) => (i - 24) / 2).map((offset) => (
                  <option key={offset} value={offset}>
                    {formatUTCOffset(offset)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* LOCATION / IP OFFSET MISMATCH MODAL WARNING */}
      {mismatchModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-[var(--card)] border border-[var(--brass)] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4 text-left">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-3">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-5 h-5 shrink-0 animate-pulse" />
                <h3 className="font-serif font-semibold text-base text-[var(--ink)]">
                  Timezone Mismatch Detected
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMismatchModal(null)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)] p-1 rounded hover:bg-[var(--paper-dim)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--ink-soft)] leading-relaxed font-sans">
              Warning: Your device timezone (
              <strong className="text-[var(--ink)] font-mono font-semibold">
                {formatUTCOffset(mismatchModal.deviceOffset)}
                {mismatchModal.deviceTzName ? ` - ${mismatchModal.deviceTzName}` : ''}
              </strong>
              ) does not match your current GPS location (
              <strong className="text-[var(--ink)] font-mono font-semibold">
                {formatUTCOffset(mismatchModal.locationOffset)}
              </strong>
              ).
            </p>

            {/* Comparison Details Box */}
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg p-3 text-xs space-y-2 font-mono">
              <div className="flex justify-between items-center border-b border-[var(--line)] pb-1.5">
                <span className="text-[var(--ink-soft)]">Device Clock:</span>
                <span className="text-[var(--ink)] font-semibold">
                  {mismatchModal.deviceDate} {mismatchModal.deviceTime} ({formatUTCOffset(mismatchModal.deviceOffset)})
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[var(--ink-soft)]">GPS Location:</span>
                <span className="text-[var(--ink)] font-semibold">
                  {formatNautical(mismatchModal.lat, true)}, {formatNautical(mismatchModal.lon, false)} ({formatUTCOffset(mismatchModal.locationOffset)})
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[var(--ink-soft)]">
              Would you like to use the GPS location offset or keep your current device clock offset?
            </p>

            {/* Modal Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...observer,
                    lat: mismatchModal.lat,
                    lon: mismatchModal.lon,
                    date: mismatchModal.deviceDate,
                    time: mismatchModal.deviceTime,
                    timezone: mismatchModal.locationOffset,
                  });
                  setIsAutoSynced(true);
                  setMismatchModal(null);
                }}
                className="flex-1 px-3 py-2 bg-[var(--brass)] text-amber-950 font-semibold text-xs rounded-lg hover:opacity-90 transition-opacity cursor-pointer text-center font-mono"
              >
                Use Location Offset ({formatUTCOffset(mismatchModal.locationOffset)})
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...observer,
                    lat: mismatchModal.lat,
                    lon: mismatchModal.lon,
                    date: mismatchModal.deviceDate,
                    time: mismatchModal.deviceTime,
                    timezone: mismatchModal.deviceOffset,
                  });
                  setIsAutoSynced(true);
                  setMismatchModal(null);
                }}
                className="flex-1 px-3 py-2 border border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink)] font-medium text-xs rounded-lg hover:border-[var(--brass)] transition-colors cursor-pointer text-center font-mono"
              >
                Keep Device Time ({formatUTCOffset(mismatchModal.deviceOffset)})
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

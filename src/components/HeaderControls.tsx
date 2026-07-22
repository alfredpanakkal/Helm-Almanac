import React, { useState, useEffect } from 'react';
import { ObserverPosition } from '../types';
import { MapPin, Calendar, Clock, Anchor, Compass, Bookmark, Save, Trash2, Wifi, WifiOff, Check } from 'lucide-react';
import { formatNautical } from '../utils/astronomy';
import { loadCachedWaypoints, saveWaypointToCache, deleteWaypointFromCache, SavedWaypoint } from '../utils/storage';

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

  useEffect(() => {
    setSavedWaypoints(loadCachedWaypoints());

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSaveWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveWaypointToCache(waypointName, observer.lat, observer.lon, observer.timezone);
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
    const d = Math.abs(parseFloat(degStr) || 0);
    const m = Math.abs(parseFloat(minStr) || 0);
    const val = (d + m / 60) * (dir === "N" ? 1 : -1);
    onChange({ ...observer, lat: val });
  };

  const handleLonChange = (degStr: string, minStr: string, dir: "E" | "W") => {
    const d = Math.abs(parseFloat(degStr) || 0);
    const m = Math.abs(parseFloat(minStr) || 0);
    const val = (d + m / 60) * (dir === "E" ? 1 : -1);
    onChange({ ...observer, lon: val });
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
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const tzOffset = -pos.coords.longitude / 15; // Rough timezone estimation
          const tzRounded = Math.round(tzOffset);
          onChange({
            ...observer,
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            timezone: tzRounded
          });
        },
        () => {
          alert("Geolocation acquisition failed. Please enter coordinates manually.");
        }
      );
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  };

  return (
    <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-4 mb-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-[var(--line)]">
        <div className="flex items-center gap-2">
          <Anchor className="w-5 h-5 text-[var(--brass)]" />
          <h2 className="font-serif font-semibold text-lg text-[var(--ink)]">Observer Assumed Position</h2>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          {/* Online/Offline Status Indicator */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border ${
              isOnline
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
            }`}
            title={isOnline ? "Connected - Offline Cache active & ready" : "Offline - Running fully from Local Storage Cache"}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3 animate-pulse" />}
            <span>{isOnline ? "Online (Cache Ready)" : "Offline (Local Cache Active)"}</span>
          </div>

          <button
            onClick={getGeoLocation}
            className="text-xs font-mono px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer transition-all"
          >
            Get GPS
          </button>
        </div>
      </div>

      {/* WAYPOINTS / QUICK RECALL DRAWER */}
      {showWaypoints && (
        <div className="mb-4 p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg text-xs space-y-3">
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
              className="px-3 py-1.5 bg-[var(--brass)] text-[var(--bg-dark)] font-medium rounded hover:opacity-90 cursor-pointer flex items-center gap-1 text-xs transition-opacity shrink-0 text-amber-950 font-semibold"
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
                    onClick={() => onChange({ ...observer, lat: wp.lat, lon: wp.lon, timezone: wp.timezone })}
                    className="group flex items-center gap-2 px-2.5 py-1 rounded bg-[var(--card)] border border-[var(--line)] hover:border-[var(--brass)] cursor-pointer transition-all text-xs font-mono"
                  >
                    <span className="font-medium text-[var(--ink)]">{wp.name}</span>
                    <span className="text-[10px] text-[var(--ink-soft)]">
                      ({formatNautical(wp.lat, true)}, {formatNautical(wp.lon, false)})
                    </span>
                    <button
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
                  key={preset.name}
                  onClick={() => onChange({ ...observer, lat: preset.lat, lon: preset.lon, timezone: preset.timezone })}
                  className="px-2.5 py-1 rounded bg-[var(--card)] border border-[var(--line)] hover:border-[var(--brass)] cursor-pointer transition-all text-xs font-mono text-[var(--ink-soft)] hover:text-[var(--ink)]"
                >
                  {preset.name} ({preset.lat >= 0 ? `${preset.lat}°N` : `${Math.abs(preset.lat)}°S`})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Input Coordinates Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="grid grid-cols-2 gap-3">
          {/* Latitude DMS inputs */}
          <div>
            <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[var(--brass)]" /> Latitude
            </label>
            <div className="flex gap-1 items-center">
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
                className="text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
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
            <div className="flex gap-1 items-center">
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
                className="text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              >
                <option value="E">E</option>
                <option value="W">W</option>
              </select>
            </div>
          </div>
        </div>

        {/* Date, Time, and Timezone inputs */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[var(--brass)]" /> Date (Local)
            </label>
            <input
              type="date"
              value={observer.date}
              onChange={(e) => onChange({ ...observer, date: e.target.value })}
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
              onChange={(e) => onChange({ ...observer, time: e.target.value })}
              className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
            />
          </div>

          <div>
            <label className="block text-[9px] font-mono uppercase tracking-wider text-[var(--ink-soft)] mb-1 flex items-center gap-1">
              UTC Offset
            </label>
            <select
              value={observer.timezone}
              onChange={(e) => onChange({ ...observer, timezone: parseFloat(e.target.value) })}
              className="w-full text-xs font-mono p-1.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
            >
              {Array.from({ length: 55 }, (_, i) => (i - 24) / 2).map((offset) => (
                <option key={offset} value={offset}>
                  {offset >= 0 ? `UTC+${offset}` : `UTC${offset}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};

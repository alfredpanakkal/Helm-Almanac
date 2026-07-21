import React, { useState } from 'react';
import { ObserverPosition } from '../types';
import { MapPin, Calendar, Clock, Anchor, Compass } from 'lucide-react';
import { formatNautical } from '../utils/astronomy';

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
  const [showPresets, setShowPresets] = useState(false);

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
        (err) => {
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
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPresets(!showPresets)}
            className="text-xs font-mono px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer transition-all flex items-center gap-1"
          >
            <Compass className="w-3.5 h-3.5" />
            Presets
          </button>
          <button
            onClick={getGeoLocation}
            className="text-xs font-mono px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer transition-all"
          >
            Get GPS
          </button>
        </div>
      </div>

      {showPresets && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4 p-2.5 bg-[var(--paper-dim)] rounded-lg border border-[var(--line)] animate-fadeIn">
          {PRESET_LOCATIONS.map((loc) => (
            <button
              key={loc.name}
              onClick={() => {
                onChange({
                  ...observer,
                  lat: loc.lat,
                  lon: loc.lon,
                  timezone: loc.timezone
                });
                setShowPresets(false);
              }}
              className="text-left p-1.5 rounded hover:bg-[var(--card)] border border-transparent hover:border-[var(--line)] transition-all cursor-pointer"
            >
              <div className="text-xs font-medium text-[var(--ink)] truncate">{loc.name}</div>
              <div className="text-[10px] font-mono text-[var(--ink-soft)] truncate">
                {loc.lat >= 0 ? `${loc.lat.toFixed(1)}°N` : `${Math.abs(loc.lat).toFixed(1)}°S`},{' '}
                {loc.lon >= 0 ? `${loc.lon.toFixed(1)}°E` : `${Math.abs(loc.lon).toFixed(1)}°W`}
              </div>
            </button>
          ))}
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
              {Array.from({ length: 27 }, (_, i) => i - 12).map((offset) => (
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

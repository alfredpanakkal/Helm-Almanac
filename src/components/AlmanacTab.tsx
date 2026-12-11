import React, { useEffect, useMemo, useState } from 'react';
import { ObserverPosition, NAV_STARS, Star, CelestialBody, AlmanacResults } from '../types';
import {
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  calculateRiseSetTwilight,
  formatTime,
  getAltAz,
  norm360
} from '../utils/astronomy';
import { formatNautical } from '../utils/formatNautical';
import { Sun, Moon, Sparkles, Star as StarIcon, Compass, BookOpen, Clock, Save, Check } from 'lucide-react';
import { saveCalculation } from '../utils/localStore';

const EMPTY_ALMANAC_RESULTS: AlmanacResults = {
  sunrise: '—',
  sunset: '—',
  merpass: '—',
  civilTwilightAM: '—',
  civilTwilightPM: '—',
  nauticalTwilightAM: '—',
  nauticalTwilightPM: '—',
  moonrise: '—',
  moonset: '—',
  moonPhase: '—'
};

interface AlmanacTabProps {
  observer: ObserverPosition;
  selectedStarName: string;
  onSelectStar: (name: string) => void;
  onUseAzimuth: (body: string, azimuth: number) => void;
}

export const AlmanacTab: React.FC<AlmanacTabProps> = ({
  observer,
  selectedStarName,
  onSelectStar,
  onUseAzimuth
}) => {
  const [starSearch, setStarSearch] = useState("");
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [riseSetResult, setRiseSetResult] = useState<{
    key: string;
    value: AlmanacResults;
    error?: boolean;
  } | null>(null);

  const calculationKey = `${observer.lat}|${observer.lon}|${observer.date}|${observer.timezone}`;

  const handleUseAzimuth = (body: string, azimuth: number | null) => {
    if (azimuth !== null) onUseAzimuth(body, azimuth);
  };

  // Keep the first-render astronomy work together and avoid repeating it for
  // unrelated UI updates such as star-search input.
  const {
    ghaAries,
    sunCoords,
    moonCoords,
    venusCoords,
    marsCoords,
    jupiterCoords,
    saturnCoords,
    sunAltAz,
    moonAltAz,
    venusAltAz,
    marsAltAz,
    jupiterAltAz,
    saturnAltAz
  } = useMemo(() => {
    const jdLocal = getJulianDate(observer.date, observer.time);
    const jdUTC = jdLocal - observer.timezone / 24;

    const ghaAries = getGHAAries(jdUTC);
    const sunCoords = getSunCoordinates(jdUTC);
    const moonCoords = getMoonCoordinates(jdUTC);
    const venusCoords = getPlanetCoordinates('venus', jdUTC);
    const marsCoords = getPlanetCoordinates('mars', jdUTC);
    const jupiterCoords = getPlanetCoordinates('jupiter', jdUTC);
    const saturnCoords = getPlanetCoordinates('saturn', jdUTC);

    return {
      ghaAries,
      sunCoords,
      moonCoords,
      venusCoords,
      marsCoords,
      jupiterCoords,
      saturnCoords,
      sunAltAz: getAltAz(sunCoords.gha, sunCoords.dec, observer.lat, observer.lon),
      moonAltAz: getAltAz(moonCoords.gha, moonCoords.dec, observer.lat, observer.lon),
      venusAltAz: getAltAz(venusCoords.gha, venusCoords.dec, observer.lat, observer.lon),
      marsAltAz: getAltAz(marsCoords.gha, marsCoords.dec, observer.lat, observer.lon),
      jupiterAltAz: getAltAz(jupiterCoords.gha, jupiterCoords.dec, observer.lat, observer.lon),
      saturnAltAz: getAltAz(saturnCoords.gha, saturnCoords.dec, observer.lat, observer.lon)
    };
  }, [observer.date, observer.time, observer.timezone, observer.lat, observer.lon]);

  // Rise/set and twilight searches are independent of the instant-by-instant
  // celestial readout. Run them when the browser is idle, with a bounded delay.
  useEffect(() => {
    let cancelled = false;
    let timeoutId: number | undefined;
    let idleId: number | undefined;
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    const calculate = () => {
      try {
        const value = calculateRiseSetTwilight(
          observer.lat,
          observer.lon,
          observer.date,
          observer.timezone
        );
        if (!cancelled) setRiseSetResult({ key: calculationKey, value });
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to calculate rise/set and twilight times:', error);
          setRiseSetResult({ key: calculationKey, value: EMPTY_ALMANAC_RESULTS, error: true });
        }
      }
    };

    if (idleWindow.requestIdleCallback) {
      idleId = idleWindow.requestIdleCallback(calculate, { timeout: 1000 });
    } else {
      timeoutId = window.setTimeout(calculate, 0);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [calculationKey]);

  const times = riseSetResult?.key === calculationKey
    ? riseSetResult.value
    : EMPTY_ALMANAC_RESULTS;
  const isRiseSetLoading = riseSetResult?.key !== calculationKey;
  const isRiseSetError = riseSetResult?.key === calculationKey && riseSetResult.error === true;

  const handleSaveAlmanac = () => {
    if (isRiseSetLoading || isRiseSetError) return;
    saveCalculation(
      `Almanac Snapshot (${observer.date})`,
      'almanac',
      `${observer.date} ${observer.time}`,
      { lat: observer.lat, lon: observer.lon, timezone: observer.timezone },
      { date: observer.date, time: observer.time, timezone: observer.timezone },
      {
        Sunrise: times.sunrise,
        Sunset: times.sunset,
        Merpass: times.merpass,
        CivilTwilight: `${times.civilTwilightAM} / ${times.civilTwilightPM}`,
        MoonPhase: times.moonPhase,
        SunDec: `${sunCoords.dec >= 0 ? '+' : ''}${sunCoords.dec.toFixed(1)}°`,
        SunAlt: `${sunAltAz.alt.toFixed(1)}°`
      },
      `Observed at ${formatNautical(observer.lat, true)}, ${formatNautical(observer.lon, false)}`
    );
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  const activeStar = useMemo(
    () => NAV_STARS.find((star) => star.name === selectedStarName) || NAV_STARS[0],
    [selectedStarName]
  );
  const starAltAz = useMemo(() => {
    const starGHA = norm360(ghaAries + activeStar.sha);
    return getAltAz(starGHA, activeStar.dec, observer.lat, observer.lon);
  }, [ghaAries, activeStar, observer.lat, observer.lon]);

  const filteredStars = useMemo(() => NAV_STARS.filter((star) =>
    star.name.toLowerCase().includes(starSearch.toLowerCase())
  ).slice(0, 5), [starSearch]);

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* 1. SUN & MOON TIMES CARD */}
      <section aria-labelledby="almanac-times-heading">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 id="almanac-times-heading" className="instrument-eyebrow flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Sunrise, Sunset &amp; Twilight
            </h2>
            {(isRiseSetLoading || isRiseSetError) && (
              <p role="status" aria-live="polite" className="mt-1 text-[10px] font-mono text-[var(--ink-soft)]">
                {isRiseSetLoading ? 'Calculating rise/set and twilight…' : 'Rise/set calculation unavailable.'}
              </p>
            )}
          </div>
          <button
            onClick={handleSaveAlmanac}
            disabled={isRiseSetLoading || isRiseSetError}
            className="text-[10px] font-mono px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--card)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer flex items-center gap-1 transition-all"
            title={isRiseSetLoading ? "Waiting for rise/set calculation" : isRiseSetError ? "Rise/set calculation failed" : "Save this ephemeris calculation to My Helm"}
          >
            {savedFeedback ? (
              <>
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-400">Saved to My Helm</span>
              </>
            ) : (
              <>
                <Save className="w-3 h-3 text-[var(--brass)]" />
                <span>{isRiseSetLoading ? "Calculating…" : isRiseSetError ? "Unavailable" : "Save to My Helm"}</span>
              </>
            )}
          </button>
        </div>
        <div className="instrument-panel p-4 sm:p-5 shadow-none">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <span className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Sunrise / Sunset</span>
              <span className="text-sm font-mono font-semibold text-[var(--ink)] flex items-center gap-1">
                <Sun className="w-4 h-4 text-amber-500" />
                {times.sunrise} / {times.sunset}
              </span>
            </div>

            <div>
              <span className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Civil Twilight</span>
              <span className="text-sm font-mono font-semibold text-[var(--ink)]">
                {times.civilTwilightAM} / {times.civilTwilightPM}
              </span>
            </div>

            <div>
              <span className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Nautical Twilight</span>
              <span className="text-sm font-mono font-semibold text-[var(--ink)]">
                {times.nauticalTwilightAM} / {times.nauticalTwilightPM}
              </span>
            </div>

            <div>
              <span className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Meridian Passage</span>
              <span className="text-sm font-mono font-semibold text-[var(--ink)] flex items-center gap-1">
                <Compass className="w-4 h-4 text-[var(--brass)]" />
                {times.merpass}
              </span>
            </div>
          </div>

          <div className="border-t border-[var(--line)] mt-3 pt-3 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <span className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Moonrise / Moonset</span>
              <span className="text-sm font-mono font-semibold text-[var(--ink)] flex items-center gap-1">
                <Moon className="w-4 h-4 text-slate-400" />
                {times.moonrise} / {times.moonset}
              </span>
            </div>

            <div className="col-span-1 sm:col-span-2">
              <span className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Moon Phase</span>
              <span className="text-sm font-mono font-semibold text-[var(--ink)]">
                {times.moonPhase}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ALMANAC DATA (GHA & DEC TABLE) */}
      <section aria-labelledby="almanac-data-heading">
        <h2 id="almanac-data-heading" className="instrument-eyebrow mb-2 flex items-center gap-1">
          <BookOpen className="w-3.5 h-3.5" /> Daily Almanac (GHA / Declination / Alt-Az)
        </h2>
        <div className="instrument-panel p-4 sm:p-5 shadow-none overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--line)] pb-2 text-[10px] uppercase tracking-wider text-[var(--ink-soft)]">
                <th className="py-2">Celestial Body</th>
                <th className="py-2 text-right">GHA</th>
                <th className="py-2 text-right">Declination</th>
                <th className="py-2 text-right">Altitude (Hc)</th>
                <th className="py-2 text-right">Azimuth (Zn)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              <tr>
                <td className="py-2.5 font-semibold text-[var(--ink)] flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-amber-500"></span> Sun
                </td>
                <td className="py-2.5 text-right">{formatNautical(sunCoords.gha, false)}</td>
                <td className="py-2.5 text-right">{formatNautical(sunCoords.dec, true)}</td>
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{sunAltAz.alt > 0 ? `${sunAltAz.alt.toFixed(1)}°` : "—"}</td>
                <td className="py-2.5 text-right">
                  {sunAltAz.alt > 0 && sunAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Sun', sunAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Sun azimuth for compass error">
                      {sunAltAz.az.toFixed(1)}° · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[var(--ink)] flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-slate-400"></span> Moon
                </td>
                <td className="py-2.5 text-right">{formatNautical(moonCoords.gha, false)}</td>
                <td className="py-2.5 text-right">{formatNautical(moonCoords.dec, true)}</td>
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{moonAltAz.alt > 0 ? `${moonAltAz.alt.toFixed(1)}°` : "—"}</td>
                <td className="py-2.5 text-right">
                  {moonAltAz.alt > 0 && moonAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Moon', moonAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Moon azimuth for compass error">
                      {moonAltAz.az.toFixed(1)}° · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
              <tr className="bg-[var(--paper-dim)]">
                <td className="py-2.5 font-semibold text-[var(--brass)] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Aries (LHA)
                </td>
                <td className="py-2.5 text-right font-semibold">{formatNautical(ghaAries, false)}</td>
                <td className="py-2.5 text-right">—</td>
                <td className="py-2.5 text-right">—</td>
                <td className="py-2.5 text-right">—</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--ink)] flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-teal-600"></span> Venus
                </td>
                <td className="py-2.5 text-right">{formatNautical(venusCoords.gha, false)}</td>
                <td className="py-2.5 text-right">{formatNautical(venusCoords.dec, true)}</td>
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{venusAltAz.alt > 0 ? `${venusAltAz.alt.toFixed(1)}°` : "—"}</td>
                <td className="py-2.5 text-right">
                  {venusAltAz.alt > 0 && venusAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Venus', venusAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Venus azimuth for compass error">
                      {venusAltAz.az.toFixed(1)}° · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--ink)] flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-red-500"></span> Mars
                </td>
                <td className="py-2.5 text-right">{formatNautical(marsCoords.gha, false)}</td>
                <td className="py-2.5 text-right">{formatNautical(marsCoords.dec, true)}</td>
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{marsAltAz.alt > 0 ? `${marsAltAz.alt.toFixed(1)}°` : "—"}</td>
                <td className="py-2.5 text-right">
                  {marsAltAz.alt > 0 && marsAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Mars', marsAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Mars azimuth for compass error">
                      {marsAltAz.az.toFixed(1)}° · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--ink)] flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-600"></span> Jupiter
                </td>
                <td className="py-2.5 text-right">{formatNautical(jupiterCoords.gha, false)}</td>
                <td className="py-2.5 text-right">{formatNautical(jupiterCoords.dec, true)}</td>
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{jupiterAltAz.alt > 0 ? `${jupiterAltAz.alt.toFixed(1)}°` : "—"}</td>
                <td className="py-2.5 text-right">
                  {jupiterAltAz.alt > 0 && jupiterAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Jupiter', jupiterAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Jupiter azimuth for compass error">
                      {jupiterAltAz.az.toFixed(1)}° · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--ink)] flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-orange-600"></span> Saturn
                </td>
                <td className="py-2.5 text-right">{formatNautical(saturnCoords.gha, false)}</td>
                <td className="py-2.5 text-right">{formatNautical(saturnCoords.dec, true)}</td>
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{saturnAltAz.alt > 0 ? `${saturnAltAz.alt.toFixed(1)}°` : "—"}</td>
                <td className="py-2.5 text-right">
                  {saturnAltAz.alt > 0 && saturnAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Saturn', saturnAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Saturn azimuth for compass error">
                      {saturnAltAz.az.toFixed(1)}° · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. NAVIGATIONAL STARS SELECT & DETAILS */}
      <section aria-labelledby="almanac-star-heading">
        <h2 id="almanac-star-heading" className="instrument-eyebrow mb-2 flex items-center gap-1">
          <StarIcon className="w-3.5 h-3.5" /> Selected Star Coordinates
        </h2>
        <div className="instrument-panel p-4 sm:p-5 shadow-none">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search and Quick Selector */}
            <div className="flex-1 space-y-2">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)]">
                Select Navigation Star
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search 57 navigational stars..."
                  value={starSearch}
                  onChange={(e) => setStarSearch(e.target.value)}
                  className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                />
                {starSearch && (
                  <div className="absolute z-10 w-full mt-1 bg-[var(--card)] border border-[var(--line)] rounded shadow-md overflow-hidden max-h-48 divide-y divide-[var(--line)]">
                    {filteredStars.map((s) => (
                      <button
                        key={s.name}
                        onClick={() => {
                          onSelectStar(s.name);
                          setStarSearch("");
                        }}
                        className="w-full text-left p-2 hover:bg-[var(--paper-dim)] text-xs font-mono text-[var(--ink)] transition-colors cursor-pointer flex justify-between"
                      >
                        <span>{s.name}</span>
                        <span className="text-[10px] text-[var(--ink-soft)]">mag {s.mag}</span>
                      </button>
                    ))}
                    {filteredStars.length === 0 && (
                      <div className="p-2 text-xs text-[var(--ink-soft)] italic">No stars match search</div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {["Polaris", "Vega", "Sirius", "Arcturus", "Canopus"].map((name) => (
                  <button
                    key={name}
                    onClick={() => onSelectStar(name)}
                    className={`text-[10px] font-mono px-2.5 py-1 rounded-full border cursor-pointer transition-all ${
                      selectedStarName === name
                        ? "bg-[var(--brass)] text-white border-[var(--brass)]"
                        : "bg-[var(--paper-dim)] border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--brass)]"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            {/* Readout details */}
            <div className="flex-1 bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg p-3 grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="col-span-2 flex items-center justify-between border-b border-[var(--line)] pb-1.5">
                <span className="font-serif font-semibold text-sm text-[var(--ink)]">{activeStar.name}</span>
                <span className="text-[10px] text-[var(--ink-soft)]">Magnitude {activeStar.mag}</span>
              </div>
              <div>
                <span className="block text-[9px] text-[var(--ink-soft)] uppercase tracking-wider mb-0.5">SHA</span>
                <span className="font-semibold text-[var(--ink)]">{formatNautical(activeStar.sha, false)}</span>
              </div>
              <div>
                <span className="block text-[9px] text-[var(--ink-soft)] uppercase tracking-wider mb-0.5">Declination</span>
                <span className="font-semibold text-[var(--ink)]">{formatNautical(activeStar.dec, true)}</span>
              </div>
              <div>
                <span className="block text-[9px] text-[var(--ink-soft)] uppercase tracking-wider mb-0.5">Alt (Hc)</span>
                <span className="font-semibold text-[var(--ink)]">
                  {starAltAz.alt > 0 ? `${starAltAz.alt.toFixed(1)}°` : "— (Below Horizon)"}
                </span>
              </div>
              <div>
                <span className="block text-[9px] text-[var(--ink-soft)] uppercase tracking-wider mb-0.5">Azimuth (Zn)</span>
                <span className="font-semibold text-[var(--brass)]">
                  {starAltAz.alt > 0 && starAltAz.az !== null ? `${starAltAz.az.toFixed(1)}° (T)` : "—"}
                </span>
              </div>
              <div className="col-span-2">
                <button type="button" disabled={starAltAz.alt <= 0 || starAltAz.az === null} onClick={() => handleUseAzimuth(activeStar.name, starAltAz.az)} className="w-full px-3 py-2 rounded-lg border border-[var(--brass)] text-[var(--brass)] text-xs font-mono font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--paper)] cursor-pointer transition-colors">
                  Use {activeStar.name} Azimuth for Compass Error
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

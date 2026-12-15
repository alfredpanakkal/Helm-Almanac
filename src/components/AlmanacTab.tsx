import React, { useEffect, useMemo, useState } from 'react';
import { ObserverPosition, AlmanacResults } from '../types';
import {
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  calculateRiseSetTwilight,
  formatTime,
  getAltAz,
} from '../utils/astronomy';
import { formatAngle, formatNautical } from '../utils/formatNautical';
import { getAltitudeStatus } from '../utils/observerDisplay';
import { Sun, Moon, Sparkles, Compass, BookOpen, Clock, Save, Check } from 'lucide-react';
import { saveCalculation } from '../utils/localStore';
import { scheduleIdleTask } from '../utils/idleTask';
import { StarChartTab } from './StarChartTab';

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
    const calculate = () => {
      try {
        const value = calculateRiseSetTwilight(
          observer.lat,
          observer.lon,
          observer.date,
          observer.timezone
        );
        setRiseSetResult({ key: calculationKey, value });
      } catch (error) {
        console.error('Failed to calculate rise/set and twilight times:', error);
        setRiseSetResult({ key: calculationKey, value: EMPTY_ALMANAC_RESULTS, error: true });
      }
    };

    return scheduleIdleTask(calculate, window);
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
        SunDec: formatNautical(sunCoords.dec, true),
        SunAlt: formatAngle(sunAltAz.alt)
      },
      `Observed at ${formatNautical(observer.lat, true)}, ${formatNautical(observer.lon, false)}`
    );
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };


  return (
    <div className="space-y-5 animate-fadeIn">
      {/* 1. SUN & MOON TIMES CARD */}
      <section aria-labelledby="almanac-times-heading">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 id="almanac-times-heading" className="instrument-section-heading flex items-center gap-1">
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
            className="min-h-11 text-[10px] font-mono px-3 py-2 rounded border border-[var(--line)] bg-[var(--card)] hover:border-[var(--brass)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer flex items-center gap-1 transition-all"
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

      {/* Unified star chart, recommendations and catalogue share the page selection state. */}
      <section aria-labelledby="almanac-sky-heading">
        <div className="flex items-center justify-between mb-2">
          <h2 id="almanac-sky-heading" className="instrument-section-heading flex items-center gap-1">
            <Compass className="w-3.5 h-3.5" /> Sky View &amp; Navigational Stars
          </h2>
          <span className="instrument-eyebrow">Live observer position</span>
        </div>
        <StarChartTab
          observer={observer}
          selectedStarName={selectedStarName}
          onSelectStar={onSelectStar}
          onUseAzimuth={handleUseAzimuth}
        />
      </section>

      {/* 2. ALMANAC DATA (GHA & DEC TABLE) */}
      <section aria-labelledby="almanac-data-heading">
        <h2 id="almanac-data-heading" className="instrument-section-heading mb-2 flex items-center gap-1">
          <BookOpen className="w-3.5 h-3.5" /> Daily Almanac (GHA / Declination / Alt-Az)
        </h2>
        <div className="instrument-panel p-4 sm:p-5 shadow-none overflow-x-auto">
          <p className="mb-2 text-[11px] font-mono text-[var(--ink-soft)] sm:hidden">
            Swipe horizontally to view all values
          </p>
          <p className="mb-2 text-[11px] text-[var(--ink-soft)]">Negative altitude is shown as “Below horizon”; 0° is “At horizon”. A dash in azimuth means no usable azimuth is available.</p>
          <table className="w-full min-w-[560px] border-collapse font-mono text-xs text-left whitespace-nowrap">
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
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{getAltitudeStatus(sunAltAz.alt)}</td>
                <td className="py-2.5 text-right">
                  {sunAltAz.alt > 0 && sunAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Sun', sunAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Sun azimuth for compass error">
                      {formatAngle(sunAltAz.az)} · Use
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
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{getAltitudeStatus(moonAltAz.alt)}</td>
                <td className="py-2.5 text-right">
                  {moonAltAz.alt > 0 && moonAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Moon', moonAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Moon azimuth for compass error">
                      {formatAngle(moonAltAz.az)} · Use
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
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{getAltitudeStatus(venusAltAz.alt)}</td>
                <td className="py-2.5 text-right">
                  {venusAltAz.alt > 0 && venusAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Venus', venusAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Venus azimuth for compass error">
                      {formatAngle(venusAltAz.az)} · Use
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
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{getAltitudeStatus(marsAltAz.alt)}</td>
                <td className="py-2.5 text-right">
                  {marsAltAz.alt > 0 && marsAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Mars', marsAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Mars azimuth for compass error">
                      {formatAngle(marsAltAz.az)} · Use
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
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{getAltitudeStatus(jupiterAltAz.alt)}</td>
                <td className="py-2.5 text-right">
                  {jupiterAltAz.alt > 0 && jupiterAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Jupiter', jupiterAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Jupiter azimuth for compass error">
                      {formatAngle(jupiterAltAz.az)} · Use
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
                <td className="py-2.5 text-right font-semibold text-[var(--ink)]">{getAltitudeStatus(saturnAltAz.alt)}</td>
                <td className="py-2.5 text-right">
                  {saturnAltAz.alt > 0 && saturnAltAz.az !== null ? (
                    <button type="button" onClick={() => handleUseAzimuth('Saturn', saturnAltAz.az)} className="text-[var(--brass)] underline underline-offset-2 hover:opacity-80 cursor-pointer" title="Use Saturn azimuth for compass error">
                      {formatAngle(saturnAltAz.az)} · Use
                    </button>
                  ) : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>


    </div>
  );
};

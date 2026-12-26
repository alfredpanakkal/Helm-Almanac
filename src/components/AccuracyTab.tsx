import React, { useEffect, useState } from 'react';
import { ObserverPosition } from '../types';
import {
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  calculateRiseSetTwilight,
  formatNautical,
  norm360,
  toDeg,
  toRad
} from '../utils/astronomy';
import { CheckCircle, ShieldAlert, Award, Compass, RotateCcw, HelpCircle, Activity, ChevronRight, HelpCircle as HelpIcon } from 'lucide-react';
import { averageOrNull, calculateAngularDifferenceArcminutes, circularMinuteDifference, getAccuracyParameter, maximumOrNull, parseAngularReferenceValue, parseLocalTimeToMinutes, sameCalculationInstant } from '../utils/accuracy';

interface AccuracyTabProps {
  observer: ObserverPosition;
  onChangeObserver: (newObs: ObserverPosition) => void;
}

interface BenchmarkCase {
  id: string;
  title: string;
  category: 'Sun' | 'Moon' | 'Aries' | 'Planet' | 'Times';
  description: string;
  // Test inputs
  date: string;
  time: string; // UTC (except for rise/set which uses local time)
  timezone: number;
  lat: number;
  lon: number;
  // Official References
  references: {
    label: string;
    type: 'gha' | 'dec' | 'time';
    officialValue: number; // degrees or minutes from midnight
    officialStr: string;
  }[];
}

const BENCHMARK_CASES: BenchmarkCase[] = [
  {
    id: 'case-1',
    title: 'J2000.0 Standard Epoch (Sun)',
    category: 'Sun',
    description: 'USNO CelNav API v4.0.1 reference for 2000-01-01 12:00 UT1 at 0°, 0°. Numeric values retain API precision; display values are rounded to 0.1′.',
    date: '2000-01-01',
    time: '12:00:00',
    timezone: 0,
    lat: 0.0,
    lon: 0.0,
    references: [
      { label: 'Sun GHA', type: 'gha', officialValue: 359.178715, officialStr: '359° 10.7′' },
      { label: 'Sun Declination', type: 'dec', officialValue: -23.032432, officialStr: '23° 01.9′ S' },
      { label: 'Aries GHA', type: 'gha', officialValue: 280.457072, officialStr: '280° 27.4′' }
    ]
  },
  {
    id: 'case-2',
    title: 'Summer Solstice (Greenwich)',
    category: 'Sun',
    description: 'USNO CelNav API v4.0.1 reference for 2026-06-21 12:00 UT1 at 51.48° N, 0° E.',
    date: '2026-06-21',
    time: '12:00:00',
    timezone: 0,
    lat: 51.48,
    lon: 0.0,
    references: [
      { label: 'Sun GHA', type: 'gha', officialValue: 359.545561, officialStr: '359° 32.7′' },
      { label: 'Sun Declination', type: 'dec', officialValue: 23.437851, officialStr: '23° 26.3′ N' },
      { label: 'Aries GHA', type: 'gha', officialValue: 89.701353, officialStr: '89° 42.1′' }
    ]
  },
  {
    id: 'case-3',
    title: 'Moon Position Comparison',
    category: 'Moon',
    description: 'USNO CelNav API v4.0.1 geocentric Moon reference for 2026-07-19 07:30 UT1 at 10.07° N, 76.36° E.',
    date: '2026-07-19',
    time: '07:30:00',
    timezone: 0,
    lat: 10.07,
    lon: 76.36,
    references: [
      { label: 'Moon GHA', type: 'gha', officialValue: 229.404669, officialStr: '229° 24.3′' },
      { label: 'Moon Declination', type: 'dec', officialValue: -3.033258, officialStr: '3° 02.0′ S' }
    ]
  },
  {
    id: 'case-4',
    title: 'Venus Position Comparison',
    category: 'Planet',
    description: 'USNO CelNav API v4.0.1 geocentric Venus reference for 2026-10-15 06:00 UT1 at 20° N, 45° E.',
    date: '2026-10-15',
    time: '06:00:00',
    timezone: 0,
    lat: 20.0,
    lon: 45.0,
    references: [
      { label: 'Venus GHA', type: 'gha', officialValue: 263.042236, officialStr: '263° 02.5′' },
      { label: 'Venus Declination', type: 'dec', officialValue: -20.465857, officialStr: '20° 28.0′ S' }
    ]
  },
  {
    id: 'case-5',
    title: 'Cochin Twilight & Sunrise',
    category: 'Times',
    description: 'USNO RSTT API v4.0.1 local-time reference for 2026-07-19 at 10.07° N, 76.36° E, UTC+05:30.',
    date: '2026-07-19',
    time: '13:00:00', // Reference time for the day
    timezone: 5.5,
    lat: 10.07,
    lon: 76.36,
    references: [
      { label: 'Sunrise', type: 'time', officialValue: 6 * 60 + 12, officialStr: '06:12' },
      { label: 'Sunset', type: 'time', officialValue: 18 * 60 + 50, officialStr: '18:50' },
      { label: 'Civil Twilight AM', type: 'time', officialValue: 5 * 60 + 49, officialStr: '05:49' }
    ]
  }
];

export const AccuracyTab: React.FC<AccuracyTabProps> = ({ observer, onChangeObserver }) => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(BENCHMARK_CASES[0].id);
  const [userOfficialVal, setUserOfficialVal] = useState<string>("");
  const [userParamType, setUserParamType] = useState<'gha' | 'dec'>('gha');
  const [userBody, setUserBody] = useState<'sun' | 'moon' | 'aries' | 'venus'>('sun');
  const [userResult, setUserResult] = useState<{ computed: string; official: string; delta: string; rating: string; observerInstant: Pick<ObserverPosition, 'date' | 'time' | 'timezone'> } | null>(null);

  // A result is valid only for the exact UTC instant used to calculate it.
  useEffect(() => {
    setUserResult(null);
  }, [observer.date, observer.time, observer.timezone]);

  const isUserResultCurrent = userResult !== null && sameCalculationInstant(userResult.observerInstant, observer);

  const activeCase = BENCHMARK_CASES.find(c => c.id === selectedCaseId) || BENCHMARK_CASES[0];

  // Helper: Find absolute difference between two angles handling wrap-around
  const getAngleDiff = (a: number, b: number): number => {
    let diff = Math.abs(norm360(a) - norm360(b));
    if (diff > 180) diff = 360 - diff;
    return diff;
  };

  // Compute live values for active case to compare with pre-loaded official values
  const getLiveCaseValues = (c: BenchmarkCase) => {
    const jdLocal = getJulianDate(c.date, c.time);
    const jdUTC = jdLocal - c.timezone / 24;

    const sun = getSunCoordinates(jdUTC);
    const moon = getMoonCoordinates(jdUTC);
    const venus = getPlanetCoordinates('venus', jdUTC);
    const ghaAries = getGHAAries(jdUTC);
    const times = calculateRiseSetTwilight(c.lat, c.lon, c.date, c.timezone);

    return c.references.map(ref => {
      let computedStr = "";
      let delta: number | null = null;
      let unit = "′";

      if (ref.label === 'Sun GHA') {
        computedStr = formatNautical(sun.gha, false);
        delta = getAngleDiff(sun.gha, ref.officialValue) * 60; // in arcminutes
      } else if (ref.label === 'Sun Declination') {
        computedStr = formatNautical(sun.dec, true);
        delta = Math.abs(sun.dec - ref.officialValue) * 60; // in arcminutes
      } else if (ref.label === 'Aries GHA') {
        computedStr = formatNautical(ghaAries, false);
        delta = getAngleDiff(ghaAries, ref.officialValue) * 60; // in arcminutes
      } else if (ref.label === 'Moon GHA') {
        computedStr = formatNautical(moon.gha, false);
        delta = getAngleDiff(moon.gha, ref.officialValue) * 60;
      } else if (ref.label === 'Moon Declination') {
        computedStr = formatNautical(moon.dec, true);
        delta = Math.abs(moon.dec - ref.officialValue) * 60;
      } else if (ref.label === 'Venus GHA') {
        computedStr = formatNautical(venus.gha, false);
        delta = getAngleDiff(venus.gha, ref.officialValue) * 60;
      } else if (ref.label === 'Venus Declination') {
        computedStr = formatNautical(venus.dec, true);
        delta = Math.abs(venus.dec - ref.officialValue) * 60;
      } else if (ref.label === 'Sunrise') {
        const eventMinutes = parseLocalTimeToMinutes(times.sunrise);
        computedStr = times.sunrise;
        delta = circularMinuteDifference(eventMinutes, ref.officialValue);
        unit = " min";
      } else if (ref.label === 'Sunset') {
        const eventMinutes = parseLocalTimeToMinutes(times.sunset);
        computedStr = times.sunset;
        delta = circularMinuteDifference(eventMinutes, ref.officialValue);
        unit = " min";
      } else if (ref.label === 'Civil Twilight AM') {
        const eventMinutes = parseLocalTimeToMinutes(times.civilTwilightAM);
        computedStr = times.civilTwilightAM;
        delta = circularMinuteDifference(eventMinutes, ref.officialValue);
        unit = " min";
      }

      // Determine quality rating
      let status: 'excellent' | 'good' | 'fair' | 'unavailable' = 'excellent';
      if (delta === null) {
        status = 'unavailable';
      } else if (unit === "′") {
        if (delta < 0.5) status = 'excellent';
        else if (delta < 1.5) status = 'good';
        else status = 'fair';
      } else {
        if (delta <= 1.0) status = 'excellent';
        else if (delta <= 3.0) status = 'good';
        else status = 'fair';
      }

      return {
        label: ref.label,
        official: ref.officialStr,
        computed: computedStr,
        error: delta,
        unit,
        status
      };
    });
  };

  const currentCaseResults = getLiveCaseValues(activeCase);

  // Compute aggregate statistics for Case Benchmarks
  const allResults = BENCHMARK_CASES.flatMap(c => getLiveCaseValues(c));
  const ghaErrors = allResults.flatMap(r => r.unit === "′" && r.label.includes('GHA') && r.error !== null ? [r.error] : []);
  const decErrors = allResults.flatMap(r => r.unit === "′" && r.label.includes('Declination') && r.error !== null ? [r.error] : []);
  const angularErrors = allResults.flatMap(r => r.unit === "′" && r.error !== null ? [r.error] : []);

  const avgGhaErr = averageOrNull(ghaErrors);
  const avgDecErr = averageOrNull(decErrors);
  const maxErr = maximumOrNull(angularErrors);

  const applyCaseToObserver = () => {
    onChangeObserver({
      lat: activeCase.lat,
      lon: activeCase.lon,
      date: activeCase.date,
      time: activeCase.time,
      timezone: activeCase.timezone
    });
  };

  // Custom User Calibration / Cross-Check Solver
  const handleUserCrossCheck = () => {
    const parameter = getAccuracyParameter(userBody, userParamType);
    const rawVal = parseAngularReferenceValue(userOfficialVal, parameter);
    if (rawVal === null) {
      alert(parameter === 'gha'
        ? 'Enter a valid GHA from 0° up to, but not including, 360°.'
        : 'Enter a valid declination between 90° S and 90° N.');
      return;
    }

    const jdLocal = getJulianDate(observer.date, observer.time);
    const jdUTC = jdLocal - observer.timezone / 24;

    let computedVal: number | null = null;
    let computedStr = "";
    let delta = 0;

    if (userBody === 'sun') {
      const coords = getSunCoordinates(jdUTC);
      computedVal = parameter === 'gha' ? coords.gha : coords.dec;
      computedStr = formatNautical(computedVal, parameter === 'dec');
    } else if (userBody === 'moon') {
      const coords = getMoonCoordinates(jdUTC);
      computedVal = parameter === 'gha' ? coords.gha : coords.dec;
      computedStr = formatNautical(computedVal, parameter === 'dec');
    } else if (userBody === 'aries') {
      computedVal = getGHAAries(jdUTC);
      computedStr = formatNautical(computedVal, false);
    } else if (userBody === 'venus') {
      const coords = getPlanetCoordinates('venus', jdUTC);
      computedVal = parameter === 'gha' ? coords.gha : coords.dec;
      computedStr = formatNautical(computedVal, parameter === 'dec');
    }

    if (computedVal === null || !Number.isFinite(computedVal)) {
      alert('The app could not calculate a valid value for this comparison.');
      return;
    }
    const calculatedDelta = calculateAngularDifferenceArcminutes(computedVal, rawVal, parameter);
    if (calculatedDelta === null) {
      alert('The comparison could not be calculated from the supplied values.');
      return;
    }
    delta = calculatedDelta;

    let rating = "Below threshold (Under 0.5′)";
    if (delta > 0.5 && delta <= 1.5) rating = "Difference within 1.5′";
    else if (delta > 1.5) rating = "Difference exceeds the comparison threshold";

    setUserResult({
      computed: computedStr,
      official: `${rawVal.toFixed(3)}°`,
      delta: `${delta.toFixed(2)}′`,
      rating,
      observerInstant: { date: observer.date, time: observer.time, timezone: observer.timezone }
    });
  };

  return (
    <div className="space-y-4 animate-fadeIn" id="accuracy-benchmark-tab">
      
      {/* SECTION 1: GLOBAL CALIBRATION OVERVIEW BANNER */}
      <div className="instrument-panel p-4 sm:p-5 shadow-none" id="calib-overview">
        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="bg-[var(--paper-dim)] p-3 rounded-full border border-[var(--line)]">
            <Award className="w-8 h-8 text-[var(--brass)]" id="badge-icon" />
          </div>
          <div className="flex-1 space-y-1">
            <h3 className="font-serif font-semibold text-base text-[var(--ink)]">
              Example Calculation Comparisons
            </h3>
            <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
              The Sun, Moon, planets and Aries examples use reference values from the <a href="https://aa.usno.navy.mil/data/celnav" target="_blank" rel="noopener noreferrer" className="underline">USNO Celestial Navigation API</a>; rise, set and twilight references use the <a href="https://aa.usno.navy.mil/data/RS_OneDay" target="_blank" rel="noopener noreferrer" className="underline">USNO One-Day Sun and Moon API</a>. Numeric celestial-navigation references retain API precision and are displayed to 0.1′. The API reports celestial-navigation coordinates for UT1 and event times in the requested local time zone. Star comparisons remain outside this diagnostic set: the bundled star coordinates use the 2026 USNO annual tables and are not propagated to the selected date or other years. Match the date, time scale and observer coordinates when reproducing a comparison. These checks are diagnostic, not a certification or a navigational accuracy rating.
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg px-3 py-2 text-center">
              <span className="block text-[8px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">Avg GHA Error</span>
              <span className="text-xs font-mono font-bold text-[var(--brass)]">{avgGhaErr === null ? '—' : `±${avgGhaErr.toFixed(2)}′`}</span>
            </div>
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg px-3 py-2 text-center">
              <span className="block text-[8px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">Avg Dec Error</span>
              <span className="text-xs font-mono font-bold text-[var(--brass)]">{avgDecErr === null ? '—' : `±${avgDecErr.toFixed(2)}′`}</span>
            </div>
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg px-3 py-2 text-center">
              <span className="block text-[8px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">Peak Angular Error</span>
              <span className="text-xs font-mono font-bold text-[var(--brass)]">{maxErr === null ? '—' : `${maxErr.toFixed(1)}′`}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="benchmark-layout-grid">
        
        {/* SIDE PANEL: CURATED CASES SELECTOR */}
        <div className="space-y-3 md:col-span-1" id="benchmark-case-sidebar">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--brass)] block">
            Select Calibration Dataset
          </span>
          <div className="instrument-panel overflow-hidden divide-y divide-[var(--line)] shadow-none" id="case-selectors-list">
            {BENCHMARK_CASES.map((c) => {
              const isActive = c.id === selectedCaseId;
              return (
                <button
                  key={c.id}
                  id={`btn-${c.id}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    setSelectedCaseId(c.id);
                    setUserResult(null);
                  }}
                  className={`w-full text-left p-3 transition-colors hover:bg-[var(--paper-dim)] cursor-pointer flex flex-col space-y-1.5 ${
                    isActive ? "bg-[var(--paper-dim)]" : "bg-[var(--card)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-serif font-bold text-[var(--ink)]">{c.title}</span>
                    <span className="text-[8px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--paper)] text-[var(--ink-soft)]">
                      {c.category}
                    </span>
                  </div>
                  <p className="text-[10px] text-[var(--ink-soft)] leading-snug line-clamp-2">
                    {c.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* MAIN PANEL: LIVE COMPARISON CHART */}
        <div className="space-y-3 md:col-span-2" id="benchmark-results-panel">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--brass)]">
              Live Value Comparison
            </span>
            <button
              id="btn-apply-obs-settings"
              onClick={applyCaseToObserver}
              className="text-[9px] font-mono bg-[var(--brass)] hover:opacity-90 px-2.5 py-1 rounded border border-[var(--brass-line)] cursor-pointer transition-all flex items-center gap-1"
              style={{ color: 'var(--on-primary)' }}
            >
              <Compass className="w-3 h-3" /> Apply coordinates to App
            </button>
          </div>

          <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4" id="active-benchmark-view">
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] p-3 rounded-lg text-xs space-y-2 font-mono">
              <div className="text-[10px] text-[var(--brass)] font-semibold uppercase tracking-wider">
                Benchmark Conditions:
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--ink)]">
                <div>UTC Timestamp: <strong className="text-[var(--ink)]">{activeCase.date} @ {activeCase.time}</strong></div>
                <div>Timezone: <strong className="text-[var(--ink)]">UTC{activeCase.timezone >= 0 ? `+${activeCase.timezone}` : activeCase.timezone}</strong></div>
                <div>Latitude: <strong className="text-[var(--ink)]">{formatNautical(activeCase.lat, true)}</strong></div>
                <div>Longitude: <strong className="text-[var(--ink)]">{formatNautical(activeCase.lon, false)}</strong></div>
              </div>
            </div>

            <div className="overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brass)]" id="evaluation-table-wrapper" role="region" aria-label="Accuracy comparison table" tabIndex={0}>
              <table className="w-full text-left font-mono text-xs border-collapse" id="evaluation-table">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[10px] uppercase text-[var(--ink-soft)] pb-2">
                    <th className="py-2 font-semibold">Coordinate / Factor</th>
                    <th className="py-2 text-right font-semibold">Stored value (source not shown)</th>
                    <th className="py-2 text-right font-semibold">App Live Computed</th>
                    <th className="py-2 text-right font-semibold">Discrepancy (Δ)</th>
                    <th className="py-2 text-right font-semibold">Difference band</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {currentCaseResults.map((r, i) => (
                    <tr key={i} className="hover:bg-[var(--paper-dim)]/50 transition-colors">
                      <td className="py-2.5 font-semibold text-[var(--ink)]">{r.label}</td>
                      <td className="py-2.5 text-right font-bold text-[var(--ink)]">{r.official}</td>
                      <td className="py-2.5 text-right font-bold text-[var(--brass)]">{r.computed}</td>
                      <td className="py-2.5 text-right font-semibold text-[var(--ink)]">
                        {r.error === null ? '—' : r.error.toFixed(2)}{r.error === null ? '' : r.unit}
                      </td>
                      <td className="py-2.5 text-right">
                        {r.status === 'unavailable' ? (
                          <span className="text-[10px] font-semibold text-[var(--ink-soft)]">Unavailable</span>
                        ) : r.status === 'excellent' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--brass)] bg-[var(--paper-dim)] px-2 py-0.5 rounded border border-[var(--line)]">
                            <CheckCircle className="w-3 h-3" /> Below threshold
                          </span>
                        ) : r.status === 'good' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--ink)] bg-[var(--paper-dim)] px-2 py-0.5 rounded border border-[var(--line)]">
                            <CheckCircle className="w-3 h-3" /> Within threshold
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--accent-red)] bg-[var(--paper-dim)] px-2 py-0.5 rounded border border-[var(--line)]">
                            <ShieldAlert className="w-3 h-3" /> Above threshold
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-2.5 bg-[var(--paper-dim)] p-3 rounded-lg border border-[var(--line)] text-[11px] text-[var(--ink-soft)] leading-relaxed" id="lop-accuracy-note">
              <Activity className="w-4 h-4 text-[var(--brass)] shrink-0 mt-0.5" />
              <div>
                <strong>How to read this comparison:</strong> A small numerical difference does not by itself prove navigational accuracy. Results depend on the reference source, epoch, time conversion, model, rounding and corrections. These figures are not a safety rating and must not be used to justify navigation decisions.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: INTERACTIVE CALIBRATION MANUAL PLAYGROUND */}
      <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4 animate-fadeIn" id="manual-calculator-playground">
        <div className="border-b border-[var(--line)] pb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <HelpIcon className="w-4 h-4 text-[var(--brass)]" id="help-badge-icon" />
            <h3 className="font-serif font-bold text-xs sm:text-sm text-[var(--ink)]">
              Manual Almanac Accuracy Cross-Check
            </h3>
          </div>
          <span className="text-[9px] font-mono text-[var(--ink-soft)] uppercase">
            Interactive Calibration Tool
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="manual-cross-check-grid">
          <div className="space-y-3">
            <p className="text-[11px] text-[var(--ink-soft)] leading-relaxed font-sans">
              Enter a value from the reference almanac you are using, then select the same body and quantity in the app. Match the date, UTC instant, units and rounding. This compares the entered numbers; it does not validate the reference source or apply sight-reduction corrections.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1" htmlFor="calib-body">
                  Target Celestial Body
                </label>
                <select
                  id="calib-body"
                  value={userBody}
                  onChange={(e) => {
                    const body = e.target.value as typeof userBody;
                    setUserBody(body);
                    setUserParamType(getAccuracyParameter(body, userParamType));
                    setUserResult(null);
                  }}
                  className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                >
                  <option value="sun">Sun</option>
                  <option value="moon">Moon</option>
                  <option value="aries">Aries (GHA only)</option>
                  <option value="venus">Venus</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1" htmlFor="calib-param">
                  Coordinate Factor
                </label>
                <select
                  id="calib-param"
                  value={userParamType}
                  disabled={userBody === 'aries'}
                  onChange={(e) => {
                    setUserParamType(e.target.value as 'gha' | 'dec');
                    setUserResult(null);
                  }}
                  className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                >
                  <option value="gha">Greenwich Hour Angle (GHA)</option>
                  <option value="dec">Declination (Dec)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1" htmlFor="calib-input">
                Reference Value (Decimal Degrees, e.g. 181.57 or -23.03)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.001"
                  id="calib-input"
                  placeholder="e.g. 179.236"
                  value={userOfficialVal}
                  onChange={(e) => {
                    setUserOfficialVal(e.target.value);
                    setUserResult(null);
                  }}
                  className="flex-1 text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                />
                <button
                  id="btn-evaluate-custom"
                  onClick={handleUserCrossCheck}
                  className="bg-[var(--brass)] hover:opacity-90 font-mono text-xs font-semibold px-4 py-2 rounded border border-[var(--brass-line)] cursor-pointer shadow-sm transition-all"
                  style={{ color: 'var(--on-primary)' }}
                >
                  Evaluate
                </button>
              </div>
            </div>
          </div>

          <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg p-3 font-mono text-xs flex flex-col justify-between" id="manual-results-panel">
            {userResult && isUserResultCurrent ? (
              <div className="space-y-2.5">
                <div className="text-[10px] text-[var(--brass)] font-bold tracking-wider uppercase border-b border-[var(--line)] pb-1">
                  Manual Cross-Check Results
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-[var(--ink-soft)]">App Computed Value:</span>
                  <span className="font-bold text-[var(--ink)]">{userResult.computed}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-[var(--ink-soft)]">Your Almanac Reference:</span>
                  <span className="font-bold text-[var(--ink)]">{userResult.official}</span>
                </div>
                <div className="flex justify-between py-1 border-t border-[var(--line)] border-dashed">
                  <span className="text-[var(--ink-soft)] font-bold">Absolute Delta (Discrepancy):</span>
                  <span className="font-bold text-[var(--accent-red)]">{userResult.delta}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-[var(--ink-soft)]">Difference band:</span>
                  <span className="font-bold text-[var(--brass)]">{userResult.rating}</span>
                </div>
                <button
                  id="btn-reset-custom"
                  onClick={() => setUserResult(null)}
                  className="w-full text-center text-[10px] text-[var(--ink-soft)] hover:text-[var(--brass)] transition-colors mt-2 flex items-center justify-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Clear analysis
                </button>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-[var(--ink-soft)] py-6">
                <Compass className="w-8 h-8 stroke-1 mb-2 text-[var(--brass)]" id="manual-pane-compass-icon" />
                Enter a reference value to compare it with the app's calculated result.
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
};

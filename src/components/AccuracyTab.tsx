import React, { useState } from 'react';
import { ObserverPosition, NAV_STARS } from '../types';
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

interface AccuracyTabProps {
  observer: ObserverPosition;
  onChangeObserver: (newObs: ObserverPosition) => void;
}

interface BenchmarkCase {
  id: string;
  title: string;
  category: 'Sun' | 'Moon' | 'Aries' | 'Star' | 'Planet' | 'Times';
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
    type: 'gha' | 'dec' | 'time' | 'sha';
    officialValue: number; // degrees or minutes from midnight
    officialStr: string;
  }[];
}

const BENCHMARK_CASES: BenchmarkCase[] = [
  {
    id: 'case-1',
    title: 'J2000.0 Standard Epoch (Sun)',
    category: 'Sun',
    description: 'Example comparison at J2000.0 (2000-01-01 12:00 UTC). Check the stored values against a traceable source before treating this as a benchmark.',
    date: '2000-01-01',
    time: '12:00:00',
    timezone: 0,
    lat: 0.0,
    lon: 0.0,
    references: [
      { label: 'Sun GHA', type: 'gha', officialValue: 359.179, officialStr: '359° 10.7′' },
      { label: 'Sun Declination', type: 'dec', officialValue: -23.033, officialStr: '23° 02.0′ S' },
      { label: 'Aries GHA', type: 'gha', officialValue: 280.457, officialStr: '280° 27.4′' }
    ]
  },
  {
    id: 'case-2',
    title: 'Summer Solstice (Greenwich)',
    category: 'Sun',
    description: 'Example solar-coordinate comparison for the June solstice near Greenwich.',
    date: '2026-06-21',
    time: '12:00:00',
    timezone: 0,
    lat: 51.48,
    lon: 0.0,
    references: [
      { label: 'Sun GHA', type: 'gha', officialValue: 359.546, officialStr: '359° 32.8′' },
      { label: 'Sun Declination', type: 'dec', officialValue: 23.438, officialStr: '23° 26.3′ N' },
      { label: 'Aries GHA', type: 'gha', officialValue: 89.701, officialStr: '89° 42.1′' }
    ]
  },
  {
    id: 'case-3',
    title: 'Navigational Star (Sirius)',
    category: 'Star',
    description: "Compares the stored Sirius coordinates with the values held in the app's star table; the table values are not epoch-propagated here.",
    date: '2026-07-20',
    time: '21:00:00',
    timezone: -7, // Pacific Daylight Time
    lat: 34.05,
    lon: -118.24,
    references: [
      { label: 'Sirius SHA', type: 'sha', officialValue: 258.5, officialStr: '258° 30.0′' },
      { label: 'Sirius Declination', type: 'dec', officialValue: -16.7, officialStr: '16° 42.0′ S' }
    ]
  },
  {
    id: 'case-4',
    title: 'Moon Position Comparison',
    category: 'Moon',
    description: 'Example lunar-coordinate comparison. Confirm the stored values and reference epoch before interpreting the difference.',
    date: '2026-07-19',
    time: '07:30:00',
    timezone: 0,
    lat: 10.07,
    lon: 76.36,
    references: [
      { label: 'Moon GHA', type: 'gha', officialValue: 229.406, officialStr: '229° 24.4′' },
      { label: 'Moon Declination', type: 'dec', officialValue: -3.033, officialStr: '3° 02.0′ S' }
    ]
  },
  {
    id: 'case-5',
    title: 'Venus Position Comparison',
    category: 'Planet',
    description: 'Example Venus-coordinate comparison. The displayed result is geocentric; this case does not validate a heliocentric orbit.',
    date: '2026-10-15',
    time: '06:00:00',
    timezone: 0,
    lat: 20.0,
    lon: 45.0,
    references: [
      { label: 'Venus GHA', type: 'gha', officialValue: 263.043, officialStr: '263° 02.6′' },
      { label: 'Venus Declination', type: 'dec', officialValue: -20.469, officialStr: '20° 28.1′ S' }
    ]
  },
  {
    id: 'case-6',
    title: 'Cochin Twilight & Sunrise',
    category: 'Times',
    description: 'Example comparison of rise, set and civil-twilight times for the selected location and UTC offset.',
    date: '2026-07-19',
    time: '13:00:00', // Reference time for the day
    timezone: 5.5,
    lat: 10.07,
    lon: 76.36,
    references: [
      { label: 'Sunrise', type: 'time', officialValue: 6 * 60 + 11, officialStr: '06:11' },
      { label: 'Sunset', type: 'time', officialValue: 18 * 60 + 49, officialStr: '18:49' },
      { label: 'Civil Twilight AM', type: 'time', officialValue: 5 * 60 + 49, officialStr: '05:49' }
    ]
  }
];

export const AccuracyTab: React.FC<AccuracyTabProps> = ({ observer, onChangeObserver }) => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(BENCHMARK_CASES[0].id);
  const [userOfficialVal, setUserOfficialVal] = useState<string>("");
  const [userParamType, setUserParamType] = useState<'gha' | 'dec'>('gha');
  const [userBody, setUserBody] = useState<'sun' | 'moon' | 'aries' | 'venus'>('sun');
  const [userResult, setUserResult] = useState<{ computed: string; official: string; delta: string; rating: string } | null>(null);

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

    const parseTimeToMin = (tStr: string): number => {
      if (!tStr || tStr === '—' || tStr.includes('Polar')) return -1;
      const parts = tStr.split(':');
      if (parts.length === 2) {
        const h = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
      }
      const clean = tStr.replace(':', '');
      const h = parseInt(clean.substring(0, 2), 10);
      const m = parseInt(clean.substring(2, 4), 10);
      if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
      return -1;
    };

    return c.references.map(ref => {
      let computedVal = 0;
      let computedStr = "";
      let delta = 0;
      let unit = "′";

      if (ref.label === 'Sun GHA') {
        computedVal = sun.gha;
        computedStr = formatNautical(sun.gha, false);
        delta = getAngleDiff(computedVal, ref.officialValue) * 60; // in arcminutes
      } else if (ref.label === 'Sun Declination') {
        computedVal = sun.dec;
        computedStr = formatNautical(sun.dec, true);
        delta = Math.abs(computedVal - ref.officialValue) * 60; // in arcminutes
      } else if (ref.label === 'Aries GHA') {
        computedVal = ghaAries;
        computedStr = formatNautical(ghaAries, false);
        delta = getAngleDiff(computedVal, ref.officialValue) * 60; // in arcminutes
      } else if (ref.label === 'Sirius SHA') {
        const starSirius = NAV_STARS.find(s => s.name === 'Sirius');
        computedVal = starSirius ? starSirius.sha : 0;
        computedStr = formatNautical(computedVal, false);
        delta = getAngleDiff(computedVal, ref.officialValue) * 60;
      } else if (ref.label === 'Sirius Declination') {
        const starSirius = NAV_STARS.find(s => s.name === 'Sirius');
        computedVal = starSirius ? starSirius.dec : 0;
        computedStr = formatNautical(computedVal, true);
        delta = Math.abs(computedVal - ref.officialValue) * 60;
      } else if (ref.label === 'Moon GHA') {
        computedVal = moon.gha;
        computedStr = formatNautical(moon.gha, false);
        delta = getAngleDiff(computedVal, ref.officialValue) * 60;
      } else if (ref.label === 'Moon Declination') {
        computedVal = moon.dec;
        computedStr = formatNautical(moon.dec, true);
        delta = Math.abs(computedVal - ref.officialValue) * 60;
      } else if (ref.label === 'Venus GHA') {
        computedVal = venus.gha;
        computedStr = formatNautical(venus.gha, false);
        delta = getAngleDiff(computedVal, ref.officialValue) * 60;
      } else if (ref.label === 'Venus Declination') {
        computedVal = venus.dec;
        computedStr = formatNautical(venus.dec, true);
        delta = Math.abs(computedVal - ref.officialValue) * 60;
      } else if (ref.label === 'Sunrise') {
        computedVal = parseTimeToMin(times.sunrise);
        computedStr = times.sunrise;
        delta = computedVal >= 0 ? Math.abs(computedVal - ref.officialValue) : 0;
        unit = " min";
      } else if (ref.label === 'Sunset') {
        computedVal = parseTimeToMin(times.sunset);
        computedStr = times.sunset;
        delta = computedVal >= 0 ? Math.abs(computedVal - ref.officialValue) : 0;
        unit = " min";
      } else if (ref.label === 'Civil Twilight AM') {
        computedVal = parseTimeToMin(times.civilTwilightAM);
        computedStr = times.civilTwilightAM;
        delta = computedVal >= 0 ? Math.abs(computedVal - ref.officialValue) : 0;
        unit = " min";
      }

      // Determine quality rating
      let status: 'excellent' | 'good' | 'fair' = 'excellent';
      if (unit === "′") {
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
  const ghaErrors = allResults.filter(r => r.unit === "′" && r.label.includes('GHA')).map(r => r.error);
  const decErrors = allResults.filter(r => r.unit === "′" && r.label.includes('Declination')).map(r => r.error);
  const timeErrors = allResults.filter(r => r.unit === " min").map(r => r.error);

  const avgGhaErr = ghaErrors.reduce((sum, e) => sum + e, 0) / (ghaErrors.length || 1);
  const avgDecErr = decErrors.reduce((sum, e) => sum + e, 0) / (decErrors.length || 1);
  const avgTimeErr = timeErrors.reduce((sum, e) => sum + e, 0) / (timeErrors.length || 1);
  const maxErr = Math.max(...allResults.filter(r => r.unit === "′").map(r => r.error));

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
    const rawVal = parseFloat(userOfficialVal);
    if (isNaN(rawVal)) {
      alert("Enter a valid decimal reference value.");
      return;
    }

    const jdLocal = getJulianDate(observer.date, observer.time);
    const jdUTC = jdLocal - observer.timezone / 24;

    let computedVal = 0;
    let computedStr = "";
    let delta = 0;

    if (userBody === 'sun') {
      const coords = getSunCoordinates(jdUTC);
      computedVal = userParamType === 'gha' ? coords.gha : coords.dec;
      computedStr = formatNautical(computedVal, userParamType === 'dec');
    } else if (userBody === 'moon') {
      const coords = getMoonCoordinates(jdUTC);
      computedVal = userParamType === 'gha' ? coords.gha : coords.dec;
      computedStr = formatNautical(computedVal, userParamType === 'dec');
    } else if (userBody === 'aries') {
      computedVal = getGHAAries(jdUTC);
      computedStr = formatNautical(computedVal, false);
    } else if (userBody === 'venus') {
      const coords = getPlanetCoordinates('venus', jdUTC);
      computedVal = userParamType === 'gha' ? coords.gha : coords.dec;
      computedStr = formatNautical(computedVal, userParamType === 'dec');
    }

    if (userParamType === 'gha') {
      delta = getAngleDiff(computedVal, rawVal) * 60;
    } else {
      delta = Math.abs(computedVal - rawVal) * 60;
    }

    let rating = "Below threshold (Under 0.5′)";
    if (delta > 0.5 && delta <= 1.5) rating = "Difference within 1.5′";
    else if (delta > 1.5) rating = "Difference exceeds the comparison threshold";

    setUserResult({
      computed: computedStr,
      official: `${rawVal.toFixed(3)}°`,
      delta: `${delta.toFixed(2)}′`,
      rating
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
              The Sun, Moon, Venus and Aries examples use rounded values checked against the <a href="https://aa.usno.navy.mil/data/celnav" target="_blank" rel="noopener noreferrer" className="underline">USNO Celestial Navigation Data service</a>; the Sirius case uses the app's stored star table. Match the date, UT1 time and observer coordinates when reproducing a comparison. These checks are diagnostic, not a certification or a navigational accuracy rating.
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg px-3 py-2 text-center">
              <span className="block text-[8px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">Avg GHA Error</span>
              <span className="text-xs font-mono font-bold text-[var(--accent-green)]">±{avgGhaErr.toFixed(2)}′</span>
            </div>
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg px-3 py-2 text-center">
              <span className="block text-[8px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">Avg Dec Error</span>
              <span className="text-xs font-mono font-bold text-[var(--accent-green)]">±{avgDecErr.toFixed(2)}′</span>
            </div>
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg px-3 py-2 text-center">
              <span className="block text-[8px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">Peak Dev</span>
              <span className="text-xs font-mono font-bold text-[var(--brass)]">{maxErr.toFixed(1)}′</span>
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
              className="text-[9px] font-mono bg-[var(--brass)] hover:opacity-90 text-white px-2.5 py-1 rounded border border-[var(--brass-line)] cursor-pointer transition-all flex items-center gap-1"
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
                <div>Latitude: <strong className="text-[var(--ink)]">{activeCase.lat.toFixed(2)}°</strong></div>
                <div>Longitude: <strong className="text-[var(--ink)]">{activeCase.lon.toFixed(2)}°</strong></div>
              </div>
            </div>

            <div className="overflow-x-auto" id="evaluation-table-wrapper">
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
                      <td className="py-2.5 text-right font-bold text-slate-700">{r.official}</td>
                      <td className="py-2.5 text-right font-bold text-[var(--brass)]">{r.computed}</td>
                      <td className="py-2.5 text-right font-semibold text-[var(--ink)]">
                        {r.error === 0 ? "0.0" : r.error.toFixed(2)}{r.unit}
                      </td>
                      <td className="py-2.5 text-right">
                        {r.status === 'excellent' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--accent-green)] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            <CheckCircle className="w-3 h-3" /> Below threshold
                          </span>
                        ) : r.status === 'good' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            <CheckCircle className="w-3 h-3" /> Within threshold
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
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
                  onChange={(e) => setUserBody(e.target.value as any)}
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
                  onChange={(e) => setUserParamType(e.target.value as any)}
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
                  onChange={(e) => setUserOfficialVal(e.target.value)}
                  className="flex-1 text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                />
                <button
                  id="btn-evaluate-custom"
                  onClick={handleUserCrossCheck}
                  className="bg-[var(--brass)] hover:opacity-90 text-white font-mono text-xs font-semibold px-4 py-2 rounded border border-[var(--brass-line)] cursor-pointer shadow-sm transition-all"
                >
                  Evaluate
                </button>
              </div>
            </div>
          </div>

          <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-lg p-3 font-mono text-xs flex flex-col justify-between" id="manual-results-panel">
            {userResult ? (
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
                  <span className="font-bold text-slate-700">{userResult.official}</span>
                </div>
                <div className="flex justify-between py-1 border-t border-[var(--line)] border-dashed">
                  <span className="text-[var(--ink-soft)] font-bold">Absolute Delta (Discrepancy):</span>
                  <span className="font-bold text-red-600">{userResult.delta}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-[var(--ink-soft)]">Difference band:</span>
                  <span className="font-bold text-[var(--accent-green)]">{userResult.rating}</span>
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
              <div className="h-full flex flex-col items-center justify-center text-center text-[var(--ink-soft)] opacity-60 py-6">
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

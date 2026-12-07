import React, { useState, useEffect } from 'react';
import { ObserverPosition, NAV_STARS } from '../types';
import {
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  getAltAz,
  norm360,
  toRad,
  toDeg,
  formatNautical
} from '../utils/astronomy';
import { Compass, Calculator, Info, Navigation, ArrowRight, Save, Check } from 'lucide-react';
import { saveCalculation } from '../utils/syncEngine';
import { parseBoundedNumber } from '../utils/inputValidation';

const readNumber = (value: string, min: number, max: number): number | null => {
  const parsed = parseBoundedNumber(value, min, max);
  return parsed;
};

interface CompassTabProps {
  observer: ObserverPosition;
  selectedStarName: string;
}

export const CompassTab: React.FC<CompassTabProps> = ({ observer, selectedStarName }) => {
  const [method, setMethod] = useState<'amplitude' | 'azimuth' | 'intercept'>('amplitude');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const handleSaveSight = (title: string, summary: Record<string, any>) => {
    saveCalculation(
      title,
      'compass',
      `${observer.date} ${observer.time}`,
      { lat: observer.lat, lon: observer.lon, timezone: observer.timezone },
      { method, date: observer.date, time: observer.time },
      summary,
      `Calculated via ${method.toUpperCase()} method`
    );
    setSavedFeedback(title);
    setTimeout(() => setSavedFeedback(null), 2500);
  };

  // Compute live ephemeris values based on observer's date & time
  const jdLocal = getJulianDate(observer.date, observer.time);
  const jdUTC = jdLocal - observer.timezone / 24;

  const sun = getSunCoordinates(jdUTC);
  const moon = getMoonCoordinates(jdUTC);
  const venus = getPlanetCoordinates('venus', jdUTC);
  const mars = getPlanetCoordinates('mars', jdUTC);
  const jupiter = getPlanetCoordinates('jupiter', jdUTC);
  const saturn = getPlanetCoordinates('saturn', jdUTC);

  // Helper to retrieve live Declination & GHA for a chosen body
  const getBodyAlmanacData = (bodyName: string) => {
    switch (bodyName.toLowerCase()) {
      case 'sun': return { dec: sun.dec, gha: sun.gha };
      case 'moon': return { dec: moon.dec, gha: moon.gha };
      case 'venus': return { dec: venus.dec, gha: venus.gha };
      case 'mars': return { dec: mars.dec, gha: mars.gha };
      case 'jupiter': return { dec: jupiter.dec, gha: jupiter.gha };
      case 'saturn': return { dec: saturn.dec, gha: saturn.gha };
      default:
        const star = NAV_STARS.find(s => s.name.toLowerCase() === bodyName.toLowerCase());
        if (star) {
          const ariesGHA = getGHAAries(jdUTC);
          const starGHA = norm360(ariesGHA + star.sha);
          return { dec: star.dec, gha: starGHA };
        }
        return { dec: 0, gha: 0 };
    }
  };

  // ==========================================
  // 1. AMPLITUDE METHOD STATE & LOGIC
  // ==========================================
  const [ampBody, setAmpBody] = useState('sun');
  const [ampDecDeg, setAmpDecDeg] = useState("20");
  const [ampDecMin, setAmpDecMin] = useState("51.2");
  const [ampDecDir, setAmpDecDir] = useState<"N" | "S">("N");
  const [ampObsBearing, setAmpObsBearing] = useState("070");
  const [ampRiseSet, setAmpRiseSet] = useState<'rising' | 'setting'>('rising');
  const [ampVariation, setAmpVariation] = useState("2.5");
  const [ampVarDir, setAmpVarDir] = useState<"E" | "W">("W");
  const [ampResult, setAmpResult] = useState<any>(null);

  // Auto pre-fill declination on body change or almanac update
  useEffect(() => {
    const data = getBodyAlmanacData(ampBody);
    const absDec = Math.abs(data.dec);
    const d = Math.floor(absDec);
    const m = ((absDec - d) * 60).toFixed(1);
    setAmpDecDeg(String(d));
    setAmpDecMin(m);
    setAmpDecDir(data.dec >= 0 ? "N" : "S");
  }, [ampBody, observer.date, observer.time]);

  const calculateAmplitude = () => {
    if (!Number.isFinite(observer.lat) || Math.abs(observer.lat) > 90 || !Number.isFinite(observer.lon) || Math.abs(observer.lon) > 180) {
      alert('Set a valid observer latitude and longitude before calculating.');
      return;
    }
    const lat = Math.abs(observer.lat);
    if (!Number.isFinite(lat) || lat >= 90 - 1e-8) {
      alert('Amplitude is undefined at the geographic poles.');
      return;
    }
    const latRad = toRad(lat);
    const decDeg = readNumber(ampDecDeg, 0, 90);
    const decMin = readNumber(ampDecMin, 0, 59.9999);
    const obsBearingInput = readNumber(ampObsBearing, 0, 360);
    const variationInput = readNumber(ampVariation, 0, 180);
    if (decDeg === null || decMin === null || obsBearingInput === null || variationInput === null || (decDeg === 90 && decMin > 0)) {
      alert('Enter valid declination, observed bearing, and variation values.');
      return;
    }
    const decVal = decDeg + decMin / 60;
    const dec = decVal * (ampDecDir === "N" ? 1 : -1);
    const decRad = toRad(dec);

    const cosLat = Math.cos(latRad);
    const sinAmp = Math.sin(decRad) / cosLat;
    if (!Number.isFinite(sinAmp) || Math.abs(sinAmp) > 1) {
      alert("Celestial body is circumpolar or never rises at this Latitude.");
      return;
    }

    const ampVal = toDeg(Math.asin(sinAmp));
    const ampAbs = Math.abs(ampVal);

    // Compute True Azimuth Zn
    // Rising is measured from East, Setting from West.
    // If Dec is North, amplitude is North of E/W. If Dec is South, amplitude is South of E/W.
    let trueZn = 0;
    const prefix = ampRiseSet === "rising" ? "E" : "W";
    const suffix = dec >= 0 ? "N" : "S";

    if (ampRiseSet === "rising") {
      // E 10 N = 90 - 10 = 80
      // E 10 S = 90 + 10 = 100
      trueZn = dec >= 0 ? 90 - ampAbs : 90 + ampAbs;
    } else {
      // W 10 N = 270 + 10 = 280
      // W 10 S = 270 - 10 = 260
      trueZn = dec >= 0 ? 270 + ampAbs : 270 - ampAbs;
    }
    trueZn = norm360(trueZn);

    // Compare with observed compass bearing to find Compass Error
    const obsBearing = obsBearingInput;
    let error = trueZn - obsBearing;
    if (error > 180) error -= 360;
    if (error < -180) error += 360;

    const errorDir = error >= 0 ? "E" : "W";
    const errorAbs = Math.abs(error);

    // Deviation = Error - Variation (using signed values: E is +, W is -)
    const varSigned = variationInput * (ampVarDir === "E" ? 1 : -1);
    const errorSigned = errorAbs * (errorDir === "E" ? 1 : -1);
    const devSigned = errorSigned - varSigned;
    const devDir = devSigned >= 0 ? "E" : "W";
    const devAbs = Math.abs(devSigned);

    setAmpResult({
      trueAmp: `${prefix} ${ampAbs.toFixed(1)}° ${suffix}`,
      trueZn: trueZn.toFixed(1),
      obsBearing: obsBearing.toFixed(1),
      error: `${errorAbs.toFixed(1)}° ${errorDir}`,
      deviation: `${devAbs.toFixed(1)}° ${devDir}`,
      checkTrue: (obsBearing + varSigned + devSigned + 360) % 360
    });
  };

  // ==========================================
  // 2. AZIMUTH METHOD STATE & LOGIC
  // ==========================================
  const [azBody, setAzBody] = useState('sun');
  const [azDecDeg, setAzDecDeg] = useState("20");
  const [azDecMin, setAzDecMin] = useState("51.2");
  const [azDecDir, setAzDecDir] = useState<"N" | "S">("N");
  const [azGHA, setAzGHA] = useState("171.3");
  const [azAlt, setAzAlt] = useState("35.4");
  const [azObsBearing, setAzObsBearing] = useState("085");
  const [azVariation, setAzVariation] = useState("2.5");
  const [azVarDir, setAzVarDir] = useState<"E" | "W">("W");
  const [azResult, setAzResult] = useState<any>(null);

  useEffect(() => {
    const data = getBodyAlmanacData(azBody);
    const absDec = Math.abs(data.dec);
    const d = Math.floor(absDec);
    const m = ((absDec - d) * 60).toFixed(1);
    setAzDecDeg(String(d));
    setAzDecMin(m);
    setAzDecDir(data.dec >= 0 ? "N" : "S");
    setAzGHA(data.gha.toFixed(1));
  }, [azBody, observer.date, observer.time]);

  const calculateAzimuth = () => {
    if (!Number.isFinite(observer.lat) || Math.abs(observer.lat) > 90 || !Number.isFinite(observer.lon) || Math.abs(observer.lon) > 180) {
      alert('Set a valid observer latitude and longitude before calculating.');
      return;
    }
    const lat = observer.lat;
    const latRad = toRad(lat);
    const decDeg = readNumber(azDecDeg, 0, 90);
    const decMin = readNumber(azDecMin, 0, 59.9999);
    const ghaVal = readNumber(azGHA, 0, 360);
    const alt = readNumber(azAlt, -90, 90);
    const obsBearing = readNumber(azObsBearing, 0, 360);
    const variation = readNumber(azVariation, 0, 180);
    if ([decDeg, decMin, ghaVal, alt, obsBearing, variation].some(value => value === null) || (decDeg === 90 && decMin! > 0)) {
      alert('Enter valid declination, GHA, altitude, bearing, and variation values.');
      return;
    }
    const decVal = decDeg! + decMin! / 60;
    const dec = decVal * (azDecDir === "N" ? 1 : -1);
    const decRad = toRad(dec);

    const lha = norm360(ghaVal + observer.lon);
    const lhaRad = toRad(lha);

    // Altitude H
    const altRad = toRad(alt);

    // cos Z = (sin Dec - sin Lat * sin Alt) / (cos Lat * cos Alt)
    const num = Math.sin(decRad) - Math.sin(latRad) * Math.sin(altRad);
    const den = Math.cos(latRad) * Math.cos(altRad);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-10) {
      alert('Azimuth is undefined for this observer latitude and altitude.');
      return;
    }
    const cosZ = num / den;

    if (!Number.isFinite(cosZ) || Math.abs(cosZ) > 1) {
      alert("Invalid math limits. Check inputs.");
      return;
    }

    const zAngle = toDeg(Math.acos(cosZ));

    // True Azimuth Zn depending on LHA
    let trueZn = 0;
    if (lha > 180) {
      trueZn = zAngle;
    } else {
      trueZn = 360 - zAngle;
    }
    if (lat < 0) {
      trueZn = 360 - trueZn;
    }
    trueZn = norm360(trueZn);

    // Compass calculations
    let error = trueZn - obsBearing;
    if (error > 180) error -= 360;
    if (error < -180) error += 360;

    const errorDir = error >= 0 ? "E" : "W";
    const errorAbs = Math.abs(error);

    const varSigned = variation! * (azVarDir === "E" ? 1 : -1);
    const errorSigned = errorAbs * (errorDir === "E" ? 1 : -1);
    const devSigned = errorSigned - varSigned;
    const devDir = devSigned >= 0 ? "E" : "W";
    const devAbs = Math.abs(devSigned);

    setAzResult({
      lha: lha.toFixed(1),
      trueZn: trueZn.toFixed(1),
      error: `${errorAbs.toFixed(1)}° ${errorDir}`,
      deviation: `${devAbs.toFixed(1)}° ${devDir}`,
    });
  };

  // ==========================================
  // 3. INTERCEPT METHOD STATE & LOGIC
  // ==========================================
  const [intBody, setIntBody] = useState('sun');
  const [intGHADeg, setIntGHADeg] = useState("171");
  const [intGHAMin, setIntGHAMin] = useState("22.4");
  const [intDecDeg, setIntDecDeg] = useState("20");
  const [intDecMin, setIntDecMin] = useState("51.2");
  const [intDecDir, setIntDecDir] = useState<"N" | "S">("N");
  const [intHo, setIntHo] = useState("35.5"); // observed corrected altitude
  const [intObsBearing, setIntObsBearing] = useState("085");
  const [intVariation, setIntVariation] = useState("2.5");
  const [intVarDir, setIntVarDir] = useState<"E" | "W">("W");
  const [intResult, setIntResult] = useState<any>(null);

  useEffect(() => {
    const data = getBodyAlmanacData(intBody);
    const absDec = Math.abs(data.dec);
    setIntDecDeg(String(Math.floor(absDec)));
    setIntDecMin(((absDec - Math.floor(absDec)) * 60).toFixed(1));
    setIntDecDir(data.dec >= 0 ? "N" : "S");

    const absGHA = data.gha;
    setIntGHADeg(String(Math.floor(absGHA)));
    setIntGHAMin(((absGHA - Math.floor(absGHA)) * 60).toFixed(1));
  }, [intBody, observer.date, observer.time]);

  const calculateIntercept = () => {
    if (!Number.isFinite(observer.lat) || Math.abs(observer.lat) > 90 || !Number.isFinite(observer.lon) || Math.abs(observer.lon) > 180) {
      alert('Set a valid observer latitude and longitude before calculating.');
      return;
    }
    const lat = observer.lat;
    const latRad = toRad(lat);

    const ghaDeg = readNumber(intGHADeg, 0, 359);
    const ghaMin = readNumber(intGHAMin, 0, 59.9999);
    const decDeg = readNumber(intDecDeg, 0, 90);
    const decMin = readNumber(intDecMin, 0, 59.9999);
    const Ho = readNumber(intHo, -90, 90);
    const obsBearing = readNumber(intObsBearing, 0, 360);
    const variation = readNumber(intVariation, 0, 180);
    if ([ghaDeg, ghaMin, decDeg, decMin, Ho, obsBearing, variation].some(value => value === null) || (decDeg === 90 && decMin! > 0)) {
      alert('Enter valid GHA, declination, observed altitude, bearing, and variation values.');
      return;
    }
    const decVal = decDeg! + decMin! / 60;
    const dec = decVal * (intDecDir === "N" ? 1 : -1);
    const decRad = toRad(dec);

    const gha = ghaDeg! + ghaMin! / 60;
    const lha = norm360(gha + observer.lon);
    const lhaRad = toRad(lha);

    // sin Hc = sin Lat * sin Dec + cos Lat * cos Dec * cos LHA
    const sinHc = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(lhaRad);
    if (!Number.isFinite(sinHc) || Math.abs(sinHc) > 1) {
      alert('Sight reduction is undefined for the supplied position and celestial coordinates.');
      return;
    }
    const HcRad = Math.asin(sinHc);
    const Hc = toDeg(HcRad);

    // cos Z = (sin Dec - sin Lat * sin Hc) / (cos Lat * cos Hc)
    const num = Math.sin(decRad) - Math.sin(latRad) * Math.sin(HcRad);
    const den = Math.cos(latRad) * Math.cos(HcRad);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-10) {
      alert('True azimuth is undefined at this assumed position.');
      return;
    }
    const cosZ = num / den;
    if (!Number.isFinite(cosZ) || Math.abs(cosZ) > 1 + 1e-10) {
      alert('True azimuth is undefined for the supplied sight.');
      return;
    }

    const zAngle = toDeg(Math.acos(Math.max(-1, Math.min(1, cosZ))));

    let Zn = 0;
    if (lha > 180) {
      Zn = zAngle;
    } else {
      Zn = 360 - zAngle;
    }
    if (lat < 0) {
      Zn = 360 - Zn;
    }
    Zn = norm360(Zn);

    // Intercept in nautical miles / arcminutes
    const interceptVal = (Ho - Hc) * 60;
    const interceptDir = interceptVal >= 0 ? "Toward" : "Away";
    const interceptAbs = Math.abs(interceptVal);

    // Compass Calculations
    let error = Zn - obsBearing;
    if (error > 180) error -= 360;
    if (error < -180) error += 360;

    const errorDir = error >= 0 ? "E" : "W";
    const errorAbs = Math.abs(error);

    const varSigned = variation! * (intVarDir === "E" ? 1 : -1);
    const errorSigned = errorAbs * (errorDir === "E" ? 1 : -1);
    const devSigned = errorSigned - varSigned;
    const devDir = devSigned >= 0 ? "E" : "W";
    const devAbs = Math.abs(devSigned);

    setIntResult({
      lha: lha.toFixed(1),
      hc: Hc.toFixed(2),
      intercept: `${interceptAbs.toFixed(1)}′ ${interceptDir}`,
      zn: Zn.toFixed(1),
      error: `${errorAbs.toFixed(1)}° ${errorDir}`,
      deviation: `${devAbs.toFixed(1)}° ${devDir}`,
    });
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Tab select methods */}
      <div className="flex border-b border-[var(--line)] pb-2 gap-1 overflow-x-auto">
        {(['amplitude', 'azimuth', 'intercept'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMethod(m)}
            className={`text-xs font-mono px-4 py-2 rounded-lg border capitalize cursor-pointer transition-all ${
              method === m
                ? "bg-[var(--brass)] text-white border-[var(--brass)]"
                : "bg-[var(--card)] border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--brass)]"
            }`}
          >
            {m} Method
          </button>
        ))}
      </div>

      {/* AMPLITUDE COMPONENT VIEW */}
      {method === 'amplitude' && (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-4 shadow-sm space-y-4">
          <div className="flex items-start gap-2.5 bg-[var(--paper-dim)] p-3 rounded-lg border border-[var(--line)]">
            <Info className="w-5 h-5 text-[var(--brass)] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[var(--ink-soft)] leading-relaxed font-sans">
              <strong>Theoretical Basis:</strong> Observed bearing of a celestial body is taken when its center is exactly on the celestial horizon (rising or setting). Comparison with calculated amplitude yields true compass error.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Celestial Body</label>
                <select
                  value={ampBody}
                  onChange={(e) => setAmpBody(e.target.value)}
                  className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                >
                  <option value="sun">Sun</option>
                  <option value="moon">Moon</option>
                  <option value="venus">Venus</option>
                  <option value="mars">Mars</option>
                  <option value="jupiter">Jupiter</option>
                  <option value="saturn">Saturn</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Declination (Dec)</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={ampDecDeg}
                    onChange={(e) => setAmpDecDeg(e.target.value)}
                    className="w-16 text-center text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                  <span className="text-xs font-mono">°</span>
                  <input
                    type="number"
                    value={ampDecMin}
                    onChange={(e) => setAmpDecMin(e.target.value)}
                    className="w-20 text-center text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                  <span className="text-xs font-mono">′</span>
                  <select
                    value={ampDecDir}
                    onChange={(e) => setAmpDecDir(e.target.value as "N" | "S")}
                    className="text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="N">N</option>
                    <option value="S">S</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Obs Bearing (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={ampObsBearing}
                    onChange={(e) => setAmpObsBearing(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Event</label>
                  <select
                    value={ampRiseSet}
                    onChange={(e) => setAmpRiseSet(e.target.value as "rising" | "setting")}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="rising">Rising (East)</option>
                    <option value="setting">Setting (West)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var (°)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={ampVariation}
                    onChange={(e) => setAmpVariation(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var Direction</label>
                  <select
                    value={ampVarDir}
                    onChange={(e) => setAmpVarDir(e.target.value as "E" | "W")}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="W">W (West)</option>
                    <option value="E">E (East)</option>
                  </select>
                </div>
              </div>

              <button
                onClick={calculateAmplitude}
                className="w-full bg-[var(--brass)] hover:opacity-90 text-white font-mono text-xs font-semibold py-2.5 rounded-lg border border-[var(--brass-line)] cursor-pointer shadow-sm transition-all flex items-center justify-center gap-1.5"
              >
                <Calculator className="w-4 h-4" /> Calculate Amplitude Sight
              </button>
            </div>

            {/* RESULTS OUTPUT */}
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-xl p-4 flex flex-col justify-between font-mono text-xs space-y-3">
              {ampResult ? (
                <>
                  <div className="space-y-2">
                    <div className="text-[10px] text-[var(--brass)] font-bold tracking-wider uppercase border-b border-[var(--line)] pb-1.5">
                      Sight Reduction Results
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">True Amplitude:</span>
                      <span className="font-semibold text-[var(--ink)]">{ampResult.trueAmp}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">True Azimuth (Zn):</span>
                      <span className="font-semibold text-[var(--brass)]">{ampResult.trueZn}° (T)</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">Observed Bearing:</span>
                      <span className="font-semibold text-[var(--ink)]">{ampResult.obsBearing}° (C)</span>
                    </div>
                    <div className="border-t border-[var(--line)] pt-1.5"></div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)] font-bold">Compass Error:</span>
                      <span className="font-bold text-red-600">{ampResult.error}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">Magnetic Variation:</span>
                      <span className="font-semibold text-[var(--ink)]">{ampVariation}° {ampVarDir}</span>
                    </div>
                    <div className="flex justify-between py-1 border-t border-[var(--line)] pt-1.5">
                      <span className="text-[var(--ink-soft)] font-bold">Compass Deviation:</span>
                      <span className="font-bold text-emerald-700">{ampResult.deviation}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)] leading-relaxed border-t border-[var(--line)] pt-2 mt-2">
                    <strong>Plotting Check:</strong><br />
                    True Zn = Compass Bearing ({ampResult.obsBearing}°) + Error ({ampResult.error}) = {ampResult.checkTrue}° ✓
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => handleSaveSight(`Amplitude Sight (${ampBody.toUpperCase()})`, {
                        Body: ampBody,
                        Amplitude: `${ampResult.amp}°`,
                        TrueZn: `${ampResult.trueZn}°`,
                        CompassError: ampResult.error,
                        Deviation: ampResult.deviation
                      })}
                      className="w-full py-1.5 px-3 bg-[var(--paper-dim)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-xs font-mono text-[var(--ink)] cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {savedFeedback?.includes('Amplitude') ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-400">Saved to My Helm</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5 text-[var(--brass)]" />
                          <span>Save Sight to My Helm</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-[var(--ink-soft)] opacity-60 py-12">
                  <Compass className="w-10 h-10 stroke-1 mb-2 text-[var(--brass)]" />
                  Enter observation parameters and compute to see results.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AZIMUTH COMPONENT VIEW */}
      {method === 'azimuth' && (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-4 shadow-sm space-y-4">
          <div className="flex items-start gap-2.5 bg-[var(--paper-dim)] p-3 rounded-lg border border-[var(--line)]">
            <Info className="w-5 h-5 text-[var(--brass)] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[var(--ink-soft)] leading-relaxed font-sans">
              <strong>Azimuth Sight Formula:</strong> Compute True Azimuth Zn using spherical trigonometry on GHA, Declination, Assumed Position, and Observed Altitude. Excellent for compass validation at sea.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Celestial Body</label>
                <select
                  value={azBody}
                  onChange={(e) => setAzBody(e.target.value)}
                  className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                >
                  <option value="sun">Sun</option>
                  <option value="moon">Moon</option>
                  <option value="venus">Venus</option>
                  <option value="mars">Mars</option>
                  <option value="jupiter">Jupiter</option>
                  <option value="saturn">Saturn</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">GHA of Body</label>
                  <input
                    type="number"
                    step="0.1"
                    value={azGHA}
                    onChange={(e) => setAzGHA(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Dec Direction</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={azDecDeg}
                      onChange={(e) => setAzDecDeg(e.target.value)}
                      className="w-12 text-center text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                    />
                    <span className="text-xs">°</span>
                    <input
                      type="number"
                      value={azDecMin}
                      onChange={(e) => setAzDecMin(e.target.value)}
                      className="w-16 text-center text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                    />
                    <span className="text-xs">′</span>
                    <select
                      value={azDecDir}
                      onChange={(e) => setAzDecDir(e.target.value as "N" | "S")}
                      className="text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                    >
                      <option value="N">N</option>
                      <option value="S">S</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Observed Altitude (Ho)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={azAlt}
                    onChange={(e) => setAzAlt(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Obs Bearing (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={azObsBearing}
                    onChange={(e) => setAzObsBearing(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var (°)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={azVariation}
                    onChange={(e) => setAzVariation(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var Direction</label>
                  <select
                    value={azVarDir}
                    onChange={(e) => setAzVarDir(e.target.value as "E" | "W")}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="W">W</option>
                    <option value="E">E</option>
                  </select>
                </div>
              </div>

              <button
                onClick={calculateAzimuth}
                className="w-full bg-[var(--brass)] hover:opacity-90 text-white font-mono text-xs font-semibold py-2.5 rounded-lg border border-[var(--brass-line)] cursor-pointer shadow-sm transition-all flex items-center justify-center gap-1.5"
              >
                <Calculator className="w-4 h-4" /> Calculate Azimuth Sight
              </button>
            </div>

            {/* RESULTS OUTPUT */}
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-xl p-4 flex flex-col justify-between font-mono text-xs space-y-3">
              {azResult ? (
                <>
                  <div className="space-y-2">
                    <div className="text-[10px] text-[var(--brass)] font-bold tracking-wider uppercase border-b border-[var(--line)] pb-1.5">
                      Azimuth Reduction
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">Local Hour Angle (LHA):</span>
                      <span className="font-semibold text-[var(--ink)]">{azResult.lha}°</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">True Azimuth (Zn):</span>
                      <span className="font-semibold text-[var(--brass)]">{azResult.trueZn}° (T)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--line)] pb-1.5">
                      <span className="text-[var(--ink-soft)]">Observed Bearing:</span>
                      <span className="font-semibold text-[var(--ink)]">{azObsBearing}° (C)</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)] font-bold">Compass Error:</span>
                      <span className="font-bold text-red-600">{azResult.error}</span>
                    </div>
                    <div className="flex justify-between py-1 border-t border-[var(--line)] pt-1.5">
                      <span className="text-[var(--ink-soft)] font-bold">Deviation:</span>
                      <span className="font-bold text-emerald-700">{azResult.deviation}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)] leading-relaxed border-t border-[var(--line)] pt-2 mt-2">
                    <strong>Check:</strong> True Azimuth Zn ({azResult.trueZn}°) is compared against observed bearing on the compass card to locate exact deviation values.
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => handleSaveSight(`Azimuth Sight (${azBody.toUpperCase()})`, {
                        Body: azBody,
                        LHA: `${azResult.lha}°`,
                        TrueZn: `${azResult.trueZn}°`,
                        CompassError: azResult.error,
                        Deviation: azResult.deviation
                      })}
                      className="w-full py-1.5 px-3 bg-[var(--paper-dim)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-xs font-mono text-[var(--ink)] cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {savedFeedback?.includes('Azimuth') ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-400">Saved to My Helm</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5 text-[var(--brass)]" />
                          <span>Save Sight to My Helm</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-[var(--ink-soft)] opacity-60 py-12">
                  <Compass className="w-10 h-10 stroke-1 mb-2 text-[var(--brass)]" />
                  Enter observation parameters and compute to see results.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INTERCEPT METHOD VIEW */}
      {method === 'intercept' && (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-4 shadow-sm space-y-4">
          <div className="flex items-start gap-2.5 bg-[var(--paper-dim)] p-3 rounded-lg border border-[var(--line)]">
            <Info className="w-5 h-5 text-[var(--brass)] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[var(--ink-soft)] leading-relaxed font-sans">
              <strong>Intercept Method (Marcq St. Hilaire):</strong> Solves the spherical triangle for the Assumed Position (AP). Computes Hc. The difference `Ho - Hc` (Intercept) tells you how many nautical miles to move Toward or Away from the GP along the Azimuth line to construct your LOP (Line of Position).
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Celestial Body</label>
                <select
                  value={intBody}
                  onChange={(e) => setIntBody(e.target.value)}
                  className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                >
                  <option value="sun">Sun</option>
                  <option value="moon">Moon</option>
                  <option value="venus">Venus</option>
                  <option value="mars">Mars</option>
                  <option value="jupiter">Jupiter</option>
                  <option value="saturn">Saturn</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">GHA Degrees</label>
                  <input
                    type="number"
                    value={intGHADeg}
                    onChange={(e) => setIntGHADeg(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">GHA Minutes</label>
                  <input
                    type="number"
                    step="0.1"
                    value={intGHAMin}
                    onChange={(e) => setIntGHAMin(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Declination (Dec)</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={intDecDeg}
                    onChange={(e) => setIntDecDeg(e.target.value)}
                    className="w-16 text-center text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                  <span className="text-xs">°</span>
                  <input
                    type="number"
                    value={intDecMin}
                    onChange={(e) => setIntDecMin(e.target.value)}
                    className="w-20 text-center text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                  <span className="text-xs">′</span>
                  <select
                    value={intDecDir}
                    onChange={(e) => setIntDecDir(e.target.value as "N" | "S")}
                    className="text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="N">N</option>
                    <option value="S">S</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Observed Alt (Ho)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={intHo}
                    onChange={(e) => setIntHo(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Compass Bearing</label>
                  <input
                    type="number"
                    step="0.1"
                    value={intObsBearing}
                    onChange={(e) => setIntObsBearing(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var (°)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={intVariation}
                    onChange={(e) => setIntVariation(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var Direction</label>
                  <select
                    value={intVarDir}
                    onChange={(e) => setIntVarDir(e.target.value as "E" | "W")}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="W">W</option>
                    <option value="E">E</option>
                  </select>
                </div>
              </div>

              <button
                onClick={calculateIntercept}
                className="w-full bg-[var(--brass)] hover:opacity-90 text-white font-mono text-xs font-semibold py-2.5 rounded-lg border border-[var(--brass-line)] cursor-pointer shadow-sm transition-all flex items-center justify-center gap-1.5"
              >
                <Calculator className="w-4 h-4" /> Reduce Sight (Intercept)
              </button>
            </div>

            {/* RESULTS OUTPUT */}
            <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-xl p-4 flex flex-col justify-between font-mono text-xs space-y-3">
              {intResult ? (
                <>
                  <div className="space-y-2">
                    <div className="text-[10px] text-[var(--brass)] font-bold tracking-wider uppercase border-b border-[var(--line)] pb-1.5">
                      Sight Reduction Calculations
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">LHA (Assumed):</span>
                      <span className="font-semibold text-[var(--ink)]">{intResult.lha}°</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">Computed Altitude (Hc):</span>
                      <span className="font-semibold text-[var(--ink)]">{intResult.hc}°</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--line)] pb-1.5">
                      <span className="text-[var(--ink-soft)]">Observed Altitude (Ho):</span>
                      <span className="font-semibold text-[var(--ink)]">{parseFloat(intHo).toFixed(1)}°</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)] font-bold text-[var(--brass)]">Intercept (a):</span>
                      <span className="font-bold text-[var(--brass)] flex items-center gap-1">
                        <ArrowRight className="w-3.5 h-3.5" /> {intResult.intercept}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--line)] pb-1.5">
                      <span className="text-[var(--ink-soft)] font-bold">True Azimuth (Zn):</span>
                      <span className="font-bold text-[var(--brass)]">{intResult.zn}° (T)</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--ink-soft)]">Compass Error:</span>
                      <span className="font-bold text-red-600">{intResult.error}</span>
                    </div>
                    <div className="flex justify-between py-1 border-t border-[var(--line)] pt-1.5">
                      <span className="text-[var(--ink-soft)] font-bold">Deviation:</span>
                      <span className="font-bold text-emerald-700">{intResult.deviation}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)] leading-relaxed border-t border-[var(--line)] pt-2 mt-2 bg-[var(--card)] p-2 rounded border border-[var(--line)]">
                    <strong>LOP Plotting Instructions:</strong><br />
                    1. Mark Assumed Position on chart.<br />
                    2. Draw Azimuth line at {intResult.zn}°.<br />
                    3. Measure {intResult.intercept} along Azimuth line.<br />
                    4. Draw perpendicular line (LOP).
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => handleSaveSight(`Sight Reduction (${intBody.toUpperCase()})`, {
                        Body: intBody,
                        Hc: `${intResult.hc}°`,
                        Ho: `${parseFloat(intHo).toFixed(1)}°`,
                        Intercept: intResult.intercept,
                        TrueZn: `${intResult.zn}°`,
                        CompassError: intResult.error
                      })}
                      className="w-full py-1.5 px-3 bg-[var(--paper-dim)] border border-[var(--line)] hover:border-[var(--brass)] rounded text-xs font-mono text-[var(--ink)] cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {savedFeedback?.includes('Reduction') ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-400">Saved to My Helm</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5 text-[var(--brass)]" />
                          <span>Save Sight to My Helm</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-[var(--ink-soft)] opacity-60 py-12">
                  <Compass className="w-10 h-10 stroke-1 mb-2 text-[var(--brass)]" />
                  Enter sight parameters and compute to see results.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { ObserverPosition, NAV_STARS, SavedCalculation } from '../types';
import {
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  norm360,
} from '../utils/astronomy';
import { Compass, Calculator, Info, Save, Check } from 'lucide-react';
import { formatAngle, formatNautical } from '../utils/formatNautical';
import { AmplitudeCalculationDetails, AzimuthCalculationDetails } from './CompassCalculationDetails';
import { saveCalculation, loadDeviationCards, saveDeviationCard, deleteDeviationCard, loadActiveDeviationCardId, saveActiveDeviationCardId, subscribeToDataChanges, SavedDeviationCard } from '../utils/localStore';
import { parseBoundedNumber, isValidObserverCoordinates } from '../utils/inputValidation';
import { calculateCompassError, calculateDeviationWithOptionalVariation, calculateRequiredCompassHeading, calculateCompassHeadingFromDeviationCard, formatOptionalVariation, interpolateDeviationCard, signedAngleDifference, normalizeHeading } from '../utils/compassError';
import { calculateTrueAmplitude, calculateAzimuthABC } from '../utils/celestialNavigation';
import { normalizeQuickCompassRestoreInputs } from '../utils/compassErrorRestoration';
import { shouldApplyCompassRestore } from '../utils/restoreRequest';
import { MagneticVariationHelper } from './MagneticVariationHelper';

interface CompassTabProps {
  observer: ObserverPosition;
  azimuthTransfer?: { body: string; azimuth: number; date: string; time: string; lat: number; lon: number } | null;
  restoreRequest?: SavedCalculation | null;
}

export const CompassTab: React.FC<CompassTabProps> = ({ observer, azimuthTransfer, restoreRequest }) => {
  const [method, setMethod] = useState<'quick' | 'amplitude' | 'azimuth'>('quick');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const restoredAmplitudeContextRef = useRef<string | null>(null);
  const restoredAzimuthContextRef = useRef<string | null>(null);

  const handleSaveSight = (title: string, summary: Record<string, any>, inputs: Record<string, any>) => {
    saveCalculation(
      title,
      'compass',
      `${observer.date} ${observer.time}`,
      { lat: observer.lat, lon: observer.lon, timezone: observer.timezone },
      {
        method,
        date: observer.date,
        time: observer.time,
        lat: observer.lat,
        lon: observer.lon,
        timezone: observer.timezone,
        activeDeviationCardId,
        ...inputs
      },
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
  // QUICK COMPASS ERROR
  // ==========================================
  const [quickTrueBearing, setQuickTrueBearing] = useState('');
  const [quickBody, setQuickBody] = useState('');
  const [quickGyroBearing, setQuickGyroBearing] = useState('');
  const [quickGyroHeading, setQuickGyroHeading] = useState('');
  const [quickCompassHeading, setQuickCompassHeading] = useState('');
  const [quickVariation, setQuickVariation] = useState('');
  const [quickVariationDirection, setQuickVariationDirection] = useState<'E' | 'W'>('W');
  const [showQuickDetails, setShowQuickDetails] = useState(false);
  const [showReverseDeviation, setShowReverseDeviation] = useState(false);
  const [targetDeviation, setTargetDeviation] = useState('0');
  const [targetDeviationDirection, setTargetDeviationDirection] = useState<'E' | 'W'>('E');
  const [deviationCardText, setDeviationCardText] = useState('000, 0.0E\n045, 0.0E\n090, 0.0E\n135, 0.0E\n180, 0.0E\n225, 0.0E\n270, 0.0E\n315, 0.0E');
  const [deviationCards, setDeviationCards] = useState<SavedDeviationCard[]>(() => loadDeviationCards());
  const [activeDeviationCardId, setActiveDeviationCardId] = useState(() => loadActiveDeviationCardId());
  const [deviationCardName, setDeviationCardName] = useState('Ship deviation card');
  const [deviationCardFeedback, setDeviationCardFeedback] = useState<string | null>(null);


  useEffect(() => {
    const syncDeviationCards = () => {
      const cards = loadDeviationCards();
      setDeviationCards(cards);
      const activeId = loadActiveDeviationCardId();
      const selected = cards.find(card => card.id === activeId);
      setActiveDeviationCardId(selected?.id || '');
      if (selected) {
        setDeviationCardName(selected.name);
        setDeviationCardText(selected.points.slice().sort((a, b) => a.heading - b.heading)
          .map(point => `${point.heading.toFixed(1).padStart(5, '0')}, ${Math.abs(point.deviation).toFixed(1)}${point.deviation >= 0 ? 'E' : 'W'}`).join(String.fromCharCode(10)));
      }
    };
    syncDeviationCards();
    return subscribeToDataChanges(syncDeviationCards);
  }, []);

  useEffect(() => {
    if (!azimuthTransfer) return;
    setQuickTrueBearing(azimuthTransfer.azimuth.toFixed(1));
    setQuickBody(azimuthTransfer.body);
  }, [azimuthTransfer]);



  const parseQuickAngle = (value: string, max = 360) => {
    if (!value.trim()) return null;
    return parseBoundedNumber(value, 0, max);
  };
  const trueBearingValue = parseQuickAngle(quickTrueBearing);
  const gyroBearingValue = parseQuickAngle(quickGyroBearing);
  const gyroHeadingValue = parseQuickAngle(quickGyroHeading);
  const compassHeadingValue = parseQuickAngle(quickCompassHeading);
  const variationValue = parseQuickAngle(quickVariation, 180);
  const quickCoreInputsValid = trueBearingValue !== null && gyroBearingValue !== null &&
    gyroHeadingValue !== null && compassHeadingValue !== null;
  const quickVariationValid = !quickVariation.trim() || variationValue !== null;
  const quickInputsValid = quickCoreInputsValid && quickVariationValid;
  const quickResult = quickCoreInputsValid ? calculateCompassError({
    trueBearing: trueBearingValue!,
    gyroBearing: gyroBearingValue!,
    gyroHeading: gyroHeadingValue!,
    compassHeading: compassHeadingValue!,
    variation: variationValue ?? 0,
    variationDirection: quickVariationDirection
  }) : null;
  const quickGyroError = quickResult?.gyroError ?? null;
  const quickTrueHeading = quickResult?.trueHeading ?? null;
  const quickCompassError = quickResult?.compassError ?? null;
  const quickDeviation = calculateDeviationWithOptionalVariation(quickCompassError, variationValue, quickVariationDirection);
  const formatError = (value: number | null) => value === null ? '—' : `${formatAngle(Math.abs(value))} ${value >= 0 ? 'E' : 'W'}`;
  const activeDeviationCard = deviationCards.find(card => card.id === activeDeviationCardId) || null;
  const targetDeviationValue = parseQuickAngle(targetDeviation, 180);
  const signedTargetDeviation = targetDeviationValue === null ? null :
    targetDeviationValue * (targetDeviationDirection === 'E' ? 1 : -1);
  const signedVariation = variationValue === null ? null :
    variationValue * (quickVariationDirection === 'E' ? 1 : -1);
  let requiredCompassHeading: number | null = null;
  if (quickTrueHeading !== null && signedVariation !== null && quickVariationValid &&
      (activeDeviationCard || signedTargetDeviation !== null)) {
    try {
      requiredCompassHeading = activeDeviationCard
        ? calculateCompassHeadingFromDeviationCard(quickTrueHeading, signedVariation, activeDeviationCard.points)
        : calculateRequiredCompassHeading(quickTrueHeading, signedVariation, signedTargetDeviation!);
    } catch { requiredCompassHeading = null; }
  }
  const deviationCardPoints = deviationCardText.split(/[\r\n;]/).map(line => {
    const match = line.trim().match(/^(\d+(?:\.\d+)?)\s*[,;\s]\s*(\d+(?:\.\d+)?)\s*([EW])$/i);
    return match ? { heading: Number(match[1]), deviation: Number(match[2]) * (match[3].toUpperCase() === 'E' ? 1 : -1) } : null;
  }).filter((point): point is { heading: number; deviation: number } => point !== null);
  const referenceDeviationPoints = activeDeviationCard?.points ?? deviationCardPoints;
  const getCardDeviation = (heading: number | null, points = referenceDeviationPoints): number | null => {
    if (heading === null || points.length < 2) return null;
    try { return interpolateDeviationCard(heading, points); } catch { return null; }
  };
  let cardDeviationAtRequiredHeading: number | null = null;
  let deviationCardError: string | null = null;
  if (requiredCompassHeading !== null && referenceDeviationPoints.length >= 2) {
    try {
      cardDeviationAtRequiredHeading = interpolateDeviationCard(requiredCompassHeading, referenceDeviationPoints);
    } catch (error) {
      deviationCardError = error instanceof Error ? error.message : 'Invalid deviation card.';
    }
  }



  const cardDeviationAtLiveHeading = activeDeviationCard ? getCardDeviation(compassHeadingValue, activeDeviationCard.points) : null;
  const deviationCardDifference = quickDeviation !== null && cardDeviationAtLiveHeading !== null
    ? signedAngleDifference(quickDeviation, cardDeviationAtLiveHeading) : null;
  const formatCardText = (points: Array<{ heading: number; deviation: number }>) =>
    points.slice().sort((a, b) => a.heading - b.heading).map(point =>
      `${point.heading.toFixed(1).padStart(5, '0')}, ${Math.abs(point.deviation).toFixed(1)}${point.deviation >= 0 ? 'E' : 'W'}`
    ).join(String.fromCharCode(10));
  const handleLoadDeviationCard = (id: string) => {
    setActiveDeviationCardId(id);
    saveActiveDeviationCardId(id);
    const card = deviationCards.find(item => item.id === id);
    if (card) { setDeviationCardName(card.name); setDeviationCardText(formatCardText(card.points)); }
  };
  const handleSaveDeviationCard = () => {
    try {
      const card = saveDeviationCard(deviationCardName, deviationCardPoints, activeDeviationCardId || undefined);
      setDeviationCards(loadDeviationCards()); setActiveDeviationCardId(card.id); saveActiveDeviationCardId(card.id);
      setDeviationCardFeedback('Deviation card saved');
    } catch (error) { setDeviationCardFeedback(error instanceof Error ? error.message : 'Could not save deviation card'); }
  };

  const handleSaveQuick = () => {
    if (!quickInputsValid || quickGyroError === null || quickTrueHeading === null || quickCompassError === null) return;
    handleSaveSight('Quick Compass Error', {
      Body: quickBody || 'Manual true bearing',
      TrueBearing: `${formatAngle(trueBearingValue!)}`,
      GyroBearing: `${formatAngle(gyroBearingValue!)}`,
      GyroHeading: `${formatAngle(gyroHeadingValue!)}`,
      CompassHeading: `${formatAngle(compassHeadingValue!)}`,
      Variation: formatOptionalVariation(variationValue, quickVariationDirection),
      GyroError: formatError(quickGyroError),
      TrueHeading: `${formatAngle(quickTrueHeading)}`,
      CompassError: formatError(quickCompassError),
      Deviation: quickDeviation === null ? 'Not calculated (variation not entered)' : formatError(quickDeviation),
      ObservationSource: azimuthTransfer ? 'Nautical Almanac' : 'Manual true bearing',
      ObservationDateTime: azimuthTransfer ? `${azimuthTransfer.date} ${azimuthTransfer.time}` : `${observer.date} ${observer.time}`
    }, {
      quickBody, quickTrueBearing, quickGyroBearing, quickGyroHeading, quickCompassHeading,
      quickVariation, quickVariationDirection
    });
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
  const ampCardDeviation = ampResult && activeDeviationCard ? getCardDeviation(Number(ampResult.obsBearing), activeDeviationCard.points) : null;
  const ampCardDifference = ampResult && ampCardDeviation !== null ? signedAngleDifference(ampResult.deviationValue, ampCardDeviation) : null;

  // Auto pre-fill declination on body change or almanac update
  useEffect(() => {
    if (restoredAmplitudeContextRef.current) {
      if (restoredAmplitudeContextRef.current === `${ampBody}|${observer.date}|${observer.time}`) restoredAmplitudeContextRef.current = null;
      return;
    }
    const data = getBodyAlmanacData(ampBody);
    const absDec = Math.abs(data.dec);
    const d = Math.floor(absDec);
    const m = ((absDec - d) * 60).toFixed(1);
    setAmpDecDeg(String(d));
    setAmpDecMin(m);
    setAmpDecDir(data.dec >= 0 ? "N" : "S");
  }, [ampBody, observer.date, observer.time]);

  const calculateAmplitude = () => {
    if (!isValidObserverCoordinates(observer.lat, observer.lon)) {
      alert('Set valid observer coordinates before calculating.');
      return;
    }
    const decDeg = parseBoundedNumber(ampDecDeg, 0, 90);
    const decMin = parseBoundedNumber(ampDecMin, 0, 59.9999);
    const obsBearing = parseBoundedNumber(ampObsBearing, 0, 360);
    const variation = parseBoundedNumber(ampVariation, 0, 180);
    if (decDeg === null || decMin === null || obsBearing === null || variation === null || (decDeg === 90 && decMin > 0)) {
      alert('Enter valid declination, observed bearing and variation values.');
      return;
    }

    const declination = (decDeg + decMin / 60) * (ampDecDir === 'N' ? 1 : -1);
    try {
      const geometry = calculateTrueAmplitude(observer.lat, declination, ampRiseSet);
      const error = signedAngleDifference(geometry.trueAzimuth, obsBearing);
      const signedVariation = variation * (ampVarDir === 'E' ? 1 : -1);
      const deviation = signedAngleDifference(error, signedVariation);
      const errorDirection = error >= 0 ? 'E' : 'W';
      const deviationDirection = deviation >= 0 ? 'E' : 'W';
      const prefix = ampRiseSet === 'rising' ? 'E' : 'W';
      const suffix = declination >= 0 ? 'N' : 'S';

      setAmpResult({
        trueAmp: `${prefix} ${formatAngle(geometry.amplitudeDegrees)} ${suffix}`,
        amplitudeDegrees: geometry.amplitudeDegrees,
        trueZn: geometry.trueAzimuth.toFixed(1),
        obsBearing: obsBearing.toFixed(1),
        error: `${formatAngle(Math.abs(error))} ${errorDirection}`,
        deviation: `${formatAngle(Math.abs(deviation))} ${deviationDirection}`,
        deviationValue: deviation,
        checkTrue: normalizeHeading(obsBearing + signedVariation + deviation)
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to calculate true amplitude for these inputs.');
    }
  };

  // ==========================================
  // 2. AZIMUTH METHOD STATE & LOGIC
  // ==========================================
  const [azBody, setAzBody] = useState('sun');
  const [azDecDeg, setAzDecDeg] = useState("20");
  const [azDecMin, setAzDecMin] = useState("51.2");
  const [azDecDir, setAzDecDir] = useState<"N" | "S">("N");
  const [azGHA, setAzGHA] = useState("171.3");
  const [azObsBearing, setAzObsBearing] = useState("085");
  const [azVariation, setAzVariation] = useState("2.5");
  const [azVarDir, setAzVarDir] = useState<"E" | "W">("W");
  const [azResult, setAzResult] = useState<any>(null);
  const azCardDeviation = azResult && activeDeviationCard ? getCardDeviation(Number(azResult.obsBearing), activeDeviationCard.points) : null;
  const azCardDifference = azResult && azCardDeviation !== null ? signedAngleDifference(azResult.deviationValue, azCardDeviation) : null;

  useEffect(() => {
    if (!shouldApplyCompassRestore(restoreRequest, Boolean(azimuthTransfer))) return;
    const inputs = restoreRequest.inputParameters || {};
    const asText = (value: unknown, fallback: string) => value === undefined || value === null ? fallback : String(value);
    restoredAmplitudeContextRef.current = `${asText(inputs.ampBody, 'sun')}|${observer.date}|${observer.time}`;
    restoredAzimuthContextRef.current = `${asText(inputs.azBody, 'sun')}|${observer.date}|${observer.time}`;
    if (typeof inputs.activeDeviationCardId === 'string') {
      const restoredCardId = loadDeviationCards().some(card => card.id === inputs.activeDeviationCardId) ? inputs.activeDeviationCardId : '';
      setActiveDeviationCardId(restoredCardId);
      saveActiveDeviationCardId(restoredCardId);
    }
    setMethod(inputs.method === 'amplitude' || inputs.method === 'azimuth' ? inputs.method : 'quick');
    // Normalize both current snapshots and older saved field names.
    const quickInputs = normalizeQuickCompassRestoreInputs(restoreRequest);
    setQuickBody(quickInputs.body);
    setQuickTrueBearing(quickInputs.trueBearing);
    setQuickGyroBearing(quickInputs.gyroBearing);
    setQuickGyroHeading(quickInputs.gyroHeading);
    setQuickCompassHeading(quickInputs.compassHeading);
    setQuickVariation(quickInputs.variation);
    setQuickVariationDirection(quickInputs.variationDirection);
    setAmpBody(asText(inputs.ampBody, 'sun'));
    setAmpDecDeg(asText(inputs.ampDecDeg, '20'));
    setAmpDecMin(asText(inputs.ampDecMin, '51.2'));
    setAmpDecDir(inputs.ampDecDir === 'S' ? 'S' : 'N');
    setAmpObsBearing(asText(inputs.ampObsBearing, '070'));
    setAmpRiseSet(inputs.ampRiseSet === 'setting' ? 'setting' : 'rising');
    setAmpVariation(asText(inputs.ampVariation, '2.5'));
    setAmpVarDir(inputs.ampVarDir === 'E' ? 'E' : 'W');
    setAzBody(asText(inputs.azBody, 'sun'));
    setAzDecDeg(asText(inputs.azDecDeg, '20'));
    setAzDecMin(asText(inputs.azDecMin, '51.2'));
    setAzDecDir(inputs.azDecDir === 'S' ? 'S' : 'N');
    setAzGHA(asText(inputs.azGHA, '171.3'));
    setAzObsBearing(asText(inputs.azObsBearing, '085'));
    setAzVariation(asText(inputs.azVariation, '2.5'));
    setAzVarDir(inputs.azVarDir === 'E' ? 'E' : 'W');
    setAmpResult(null);
    setAzResult(null);
  }, [restoreRequest?.id, azimuthTransfer]);

  useEffect(() => {
    if (restoredAzimuthContextRef.current) {
      if (restoredAzimuthContextRef.current === `${azBody}|${observer.date}|${observer.time}`) restoredAzimuthContextRef.current = null;
      return;
    }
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
    if (!isValidObserverCoordinates(observer.lat, observer.lon)) {
      alert('Set valid observer latitude and longitude before calculating.');
      return;
    }
    const decDeg = parseBoundedNumber(azDecDeg, 0, 90);
    const decMin = parseBoundedNumber(azDecMin, 0, 59.9999);
    const ghaVal = parseBoundedNumber(azGHA, 0, 360);
    const obsBearing = parseBoundedNumber(azObsBearing, 0, 360);
    const variation = parseBoundedNumber(azVariation, 0, 180);
    if (decDeg === null || decMin === null || ghaVal === null || obsBearing === null || variation === null || (decDeg === 90 && decMin > 0)) {
      alert('Enter valid declination, GHA, observed bearing and variation values.');
      return;
    }

    const declination = (decDeg + decMin / 60) * (azDecDir === 'N' ? 1 : -1);
    try {
      const geometry = calculateAzimuthABC(observer.lat, observer.lon, ghaVal, declination);
      const error = signedAngleDifference(geometry.trueAzimuth, obsBearing);
      const signedVariation = variation * (azVarDir === 'E' ? 1 : -1);
      const deviation = signedAngleDifference(error, signedVariation);
      const errorDirection = error >= 0 ? 'E' : 'W';
      const deviationDirection = deviation >= 0 ? 'E' : 'W';

      setAzResult({
        lha: geometry.lha.toFixed(1),
        trueZn: geometry.trueAzimuth.toFixed(1),
        obsBearing: obsBearing.toFixed(1),
        error: `${formatAngle(Math.abs(error))} ${errorDirection}`,
        deviation: `${formatAngle(Math.abs(deviation))} ${deviationDirection}`,
        deviationValue: deviation
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to calculate azimuth for these inputs.');
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Tab select methods */}
      <nav aria-label="Compass error calculation method" className="flex border-b border-[var(--line)] pb-2 gap-1 overflow-x-auto">
        {(['quick', 'amplitude', 'azimuth'] as const).map((m) => (
          <button
            key={m}
            aria-pressed={method === m}
            onClick={() => setMethod(m)}
            className={`min-h-11 text-xs font-mono px-4 py-2.5 rounded-lg border capitalize cursor-pointer transition-all ${
              method === m
                ? "bg-[var(--accent-green)] text-white border-[var(--accent-green)]"
                : "bg-[var(--card)] border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--brass)]"
            }`}
          >
            {m === 'quick' ? 'Quick' : m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
      </nav>
      <section className="rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] p-3 flex flex-wrap items-center gap-3" aria-label="Active ship deviation card">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-wider text-[var(--ink-soft)] font-mono">Deviation reference</p>
          <p className="text-xs text-[var(--ink)] font-semibold">{activeDeviationCard ? activeDeviationCard.name : 'No saved card selected'}</p>
        </div>
        <select aria-label="Select active ship deviation card" value={activeDeviationCardId} onChange={event => handleLoadDeviationCard(event.target.value)} className="min-h-10 max-w-full sm:max-w-64 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-xs p-2">
          <option value="">No card — show observed deviation only</option>
          {deviationCards.map(card => <option key={card.id} value={card.id}>{card.name}</option>)}
        </select>
      </section>

      {method === 'quick' && (
        <section className="instrument-panel p-4 sm:p-5 shadow-none space-y-4" aria-labelledby="quick-compass-heading">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="quick-compass-heading" className="text-sm font-semibold text-[var(--ink)]">Quick Compass Error</h2>
              <p className="text-[11px] text-[var(--ink-soft)] mt-1">Enter the true bearing and instrument readings. Results update automatically; variation is only needed for deviation.</p>
            </div>
            {quickBody && <span className="text-[10px] font-mono px-2 py-1 rounded bg-[var(--paper-dim)] text-[var(--brass)]">{quickBody}</span>}
          </div>

          {azimuthTransfer && quickBody && (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] px-3 py-2 text-[10px] font-mono text-[var(--ink-soft)]">
              Almanac observation: {azimuthTransfer.date} {azimuthTransfer.time} · {formatNautical(azimuthTransfer.lat, true)}, {formatNautical(azimuthTransfer.lon, false)}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">True bearing / azimuth (°T)</label>
              <input type="number" min="0" max="360" step="0.1" inputMode="decimal" value={quickTrueBearing} onChange={e => setQuickTrueBearing(e.target.value)} placeholder="e.g. 193.1" className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none" />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Gyro bearing (°G)</label>
              <input type="number" min="0" max="360" step="0.1" inputMode="decimal" value={quickGyroBearing} onChange={e => setQuickGyroBearing(e.target.value)} placeholder="Observed gyro bearing" className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none" />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Gyro heading (°G)</label>
              <input type="number" min="0" max="360" step="0.1" inputMode="decimal" value={quickGyroHeading} onChange={e => setQuickGyroHeading(e.target.value)} placeholder="Ship gyro heading" className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none" />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Compass heading (°C)</label>
              <input type="number" min="0" max="360" step="0.1" inputMode="decimal" value={quickCompassHeading} onChange={e => setQuickCompassHeading(e.target.value)} placeholder="Ship compass heading" className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none" />
            </div>
            <div>
              <label htmlFor="quick-magnetic-variation" className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Magnetic variation (°)</label>
              <input id="quick-magnetic-variation" type="number" min="0" max="180" step="0.1" inputMode="decimal" value={quickVariation} onChange={e => setQuickVariation(e.target.value)} placeholder="Variation magnitude" className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none" />
            </div>
            <div>
              <label htmlFor="quick-magnetic-variation-direction" className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Variation direction</label>
              <select id="quick-magnetic-variation-direction" value={quickVariationDirection} onChange={e => setQuickVariationDirection(e.target.value as 'E' | 'W')} className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none">
                <option value="E">East</option>
                <option value="W">West</option>
              </select>
            </div>
          </div>
          <MagneticVariationHelper
            variation={quickVariation}
            direction={quickVariationDirection}
            onApply={(value, direction) => {
              setQuickVariation(value);
              setQuickVariationDirection(direction);
            }}
          />

          <div className="bg-[var(--paper-dim)] border border-[var(--line)] rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-soft)]">Calculated results</h3>
              <span className="text-[10px] text-[var(--ink-soft)]">East positive · West negative</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><span className="block text-[10px] text-[var(--ink-soft)]">Gyro error</span><strong className="text-lg font-mono text-[var(--ink)]">{formatError(quickGyroError)}</strong></div>
              <div><span className="block text-[10px] text-[var(--ink-soft)]">True heading</span><strong className="text-lg font-mono text-[var(--ink)]">{quickTrueHeading === null ? '—' : `${formatAngle(quickTrueHeading)}`}</strong></div>
              <div><span className="block text-[10px] text-[var(--ink-soft)]">Compass error</span><strong className="text-lg font-mono text-[var(--ink)]">{formatError(quickCompassError)}</strong></div>
              <div><span className="block text-[10px] text-[var(--ink-soft)]">Magnetic deviation</span><strong className="text-lg font-mono text-[var(--ink)]">{formatError(quickDeviation)}</strong></div>
            </div>
            {activeDeviationCard && (
              <div className="border-t border-[var(--line)] pt-3 space-y-1.5" data-testid="deviation-card-comparison">
                <div className="flex justify-between gap-2 text-xs"><span className="text-[var(--ink-soft)]">Ship card deviation at {compassHeadingValue === null ? '—' : formatAngle(compassHeadingValue) + ' C'}</span><strong className="font-mono">{formatError(cardDeviationAtLiveHeading)}</strong></div>
                <div className="flex justify-between gap-2 text-xs"><span className="text-[var(--ink-soft)]">Present deviation</span><strong className="font-mono">{formatError(quickDeviation)}</strong></div>
                <div className="flex justify-between gap-2 text-xs"><span className="text-[var(--ink-soft)]">Difference from ship card</span><strong className="font-mono">{formatError(deviationCardDifference)}</strong></div>
                <p className="text-[10px] text-[var(--ink-soft)]">Positive means more easterly than the saved card; negative means more westerly.</p>
              </div>
            )}
            {!quickCoreInputsValid && <p className="text-[10px] text-[var(--ink-soft)]">Enter the true bearing, gyro bearing, gyro heading and compass heading to calculate compass error. Use 000–360° for bearings and headings.</p>}
            {quickCoreInputsValid && variationValue === null && <p className="text-[10px] text-[var(--ink-soft)]">Compass error is available. Enter magnetic variation to calculate deviation.</p>}
            {!quickVariationValid && <p role="alert" className="text-[10px] text-rose-600">Enter a valid variation between 0° and 180°.</p>}
            <button type="button" onClick={() => setShowQuickDetails(value => !value)} className="text-[11px] text-[var(--brass)] underline underline-offset-2 cursor-pointer">
              {showQuickDetails ? 'Hide' : 'Show'} calculation details
            </button>
            {showQuickDetails && (
              <div className="border-t border-[var(--line)] pt-3 space-y-1.5 text-[11px] font-mono text-[var(--ink-soft)]">
                <p>Gyro error = True bearing − Gyro bearing = {formatError(quickGyroError)}</p>
                <p>True heading = Gyro heading + Gyro error = {quickTrueHeading === null ? '—' : `${formatAngle(quickTrueHeading)}`}</p>
                <p>Compass error = True heading − Compass heading = {formatError(quickCompassError)}</p>
                <p>Deviation = Compass error − signed variation = {formatError(quickDeviation)}</p>
              </div>
            )}
          </div>

          <section className="rounded-xl border border-[var(--line)] p-3 sm:p-4 space-y-3" aria-labelledby="reverse-deviation-heading">
            <button type="button" onClick={() => setShowReverseDeviation(value => !value)} aria-expanded={showReverseDeviation} className="w-full flex items-center justify-between text-left cursor-pointer">
              <span>
                <strong id="reverse-deviation-heading" className="block text-xs font-semibold text-[var(--ink)]">Reverse Deviation</strong>
                <span className="block text-[10px] text-[var(--ink-soft)] mt-1">Find the compass heading corresponding to a target deviation-card value.</span>
              </span>
              <span className="text-xs text-[var(--brass)]">{showReverseDeviation ? 'Hide' : 'Open'}</span>
            </button>
            {showReverseDeviation && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase mb-1">Target deviation (°)</label>
                    <input type="number" min="0" max="180" step="0.1" inputMode="decimal" value={targetDeviation} onChange={e => setTargetDeviation(e.target.value)} className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)]" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase mb-1">Direction</label>
                    <select value={targetDeviationDirection} onChange={e => setTargetDeviationDirection(e.target.value as 'E' | 'W')} className="w-full text-sm font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)]">
                      <option value="E">East</option><option value="W">West</option>
                    </select>
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--paper-dim)] p-3 space-y-1">
                  <span className="text-[10px] text-[var(--ink-soft)]">Required compass heading</span>
                  <strong className="block text-2xl font-mono text-[var(--accent-green)]">{requiredCompassHeading === null ? '—' : `${formatAngle(requiredCompassHeading)} C`}</strong>
                  {requiredCompassHeading === null && <p className="text-[10px] text-[var(--ink-soft)]">Enter a valid true heading and magnetic variation above, then set the target deviation.</p>}
                </div>
                <div className="space-y-1">
                  <div className="space-y-2 rounded-lg border border-[var(--line)] p-3">
                    <h4 className="text-xs font-semibold text-[var(--ink)]">My Ship Deviation Card</h4>
                    <p className="text-[10px] text-[var(--ink-soft)]">Enter eight quadrant headings (000, 045, 090 … 315), or paste additional headings from the vessel's card.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input aria-label="Deviation card name" value={deviationCardName} onChange={e => setDeviationCardName(e.target.value)} placeholder="Vessel / card name" className="w-full text-xs p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)]" />
                      <select aria-label="Load saved deviation card" value={activeDeviationCardId} onChange={e => handleLoadDeviationCard(e.target.value)} className="w-full text-xs p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)]">
                        <option value="">Select saved card…</option>
                        {deviationCards.map(card => <option key={card.id} value={card.id}>{card.name}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={handleSaveDeviationCard} className="rounded-lg bg-[var(--accent-green)] text-white text-[10px] px-3 py-2">Save card</button>
                      {activeDeviationCardId && <button type="button" onClick={() => { deleteDeviationCard(activeDeviationCardId); setDeviationCards(loadDeviationCards()); setActiveDeviationCardId(''); saveActiveDeviationCardId(''); setDeviationCardFeedback('Card deleted'); }} className="rounded-lg border border-[var(--line)] text-[10px] px-3 py-2">Delete card</button>}
                    </div>
                    {deviationCardFeedback && <p role="status" className="text-[10px] text-[var(--ink-soft)]">{deviationCardFeedback}</p>}
                  </div>
                  <label className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase">Deviation card (one entry per line: heading, deviation and E/W)</label>
                  <textarea rows={4} value={deviationCardText} onChange={e => setDeviationCardText(e.target.value)} placeholder={'000, 0.5E\\n090, 1.0W\\n180, 0.5E\\n270, 1.0W'} className="w-full text-xs font-mono p-2.5 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)]" />
                  <p className="text-[10px] text-[var(--ink-soft)]">Enter at least two distinct compass headings. Values between entries are interpolated, including across 000°.</p>
                </div>
                {deviationCardPoints.length >= 2 && requiredCompassHeading !== null && (
                  <div className="border-t border-[var(--line)] pt-3 space-y-1">
                    <div className="flex justify-between gap-2 text-xs"><span className="text-[var(--ink-soft)]">Card deviation at required heading</span><strong className="font-mono">{formatError(cardDeviationAtRequiredHeading)}</strong></div>
                    {cardDeviationAtRequiredHeading !== null && signedTargetDeviation !== null && (
                      <div className="flex justify-between gap-2 text-xs"><span className="text-[var(--ink-soft)]">Difference from target</span><strong className="font-mono">{formatError(cardDeviationAtRequiredHeading - signedTargetDeviation)}</strong></div>
                    )}
                    <p className="text-[10px] text-[var(--ink-soft)]">Card values are interpolated for comparison only; the reverse result is based on the target deviation entered above.</p>
                  </div>
                )}
                {deviationCardError && <p role="alert" className="text-[10px] text-rose-600">{deviationCardError}</p>}
                <p className="text-[10px] text-[var(--ink-soft)] leading-relaxed">This is a calculation aid, not a compass-adjustment instruction. Do not alter compass correctors based solely on this result. Follow approved procedures and verify with a qualified compass adjuster.</p>
              </div>
            )}
          </section>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleSaveQuick} disabled={!quickInputsValid} className="min-h-11 flex-1 min-w-40 py-2.5 px-3 rounded-lg bg-[var(--brass)] text-white text-xs font-mono font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2">
              {savedFeedback === 'Quick Compass Error' ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {savedFeedback === 'Quick Compass Error' ? 'Saved to My Helm' : 'Save observation'}
            </button>
            <button type="button" onClick={() => { setQuickTrueBearing(''); setQuickBody(''); setQuickGyroBearing(''); setQuickGyroHeading(''); setQuickCompassHeading(''); setQuickVariation(''); setQuickVariationDirection('W'); }} className="min-h-11 py-2.5 px-4 rounded-lg border border-[var(--line)] text-xs font-mono text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer">
              Clear
            </button>
          </div>
          <p className="text-[10px] text-[var(--ink-soft)] leading-relaxed">Check the observation time, position, bearing source and variation before using the result. This calculator supports independent checks and does not replace approved bridge procedures.</p>
        </section>
      )}

      {/* AMPLITUDE COMPONENT VIEW */}
      {method === 'amplitude' && (
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div className="flex items-start gap-2.5 bg-[var(--paper-dim)] p-3 rounded-lg border border-[var(--line)]">
            <Info className="w-5 h-5 text-[var(--brass)] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[var(--ink-soft)] leading-relaxed font-sans">
              <strong>Academic learning · Captain Subramaniam's Practical Navigation:</strong> Observed bearing of a celestial body is taken when its center is exactly on the celestial horizon (rising or setting). Comparison with calculated amplitude yields true compass error.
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
                  <label htmlFor="amplitude-magnetic-variation" className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var (°)</label>
                  <input
                    type="number"
                    step="0.1"
                    id="amplitude-magnetic-variation"
                    value={ampVariation}
                    onChange={(e) => setAmpVariation(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="amplitude-magnetic-variation-direction" className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var Direction</label>
                  <select
                    id="amplitude-magnetic-variation-direction"
                    value={ampVarDir}
                    onChange={(e) => setAmpVarDir(e.target.value as "E" | "W")}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="W">W (West)</option>
                    <option value="E">E (East)</option>
                  </select>
                </div>
              </div>
              <MagneticVariationHelper
                variation={ampVariation}
                direction={ampVarDir}
                onApply={(value, direction) => {
                  setAmpVariation(value);
                  setAmpVarDir(direction);
                }}
              />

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
                      <span className="text-[var(--ink-soft)] font-bold">Observed deviation:</span>
                      <span className="font-bold text-emerald-700">{ampResult.deviation}</span>
                    </div>
                    {activeDeviationCard && <>
                      <div className="flex justify-between py-1"><span className="text-[var(--ink-soft)]">Ship card expected deviation:</span><strong>{formatError(ampCardDeviation)}</strong></div>
                      <div className="flex justify-between py-1"><span className="text-[var(--ink-soft)]">Difference from card:</span><strong>{formatError(ampCardDifference)}</strong></div>
                    </>}
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)] leading-relaxed border-t border-[var(--line)] pt-2 mt-2">
                    <strong>Plotting Check:</strong><br />
                    True Zn = Compass Bearing ({ampResult.obsBearing}°) + Error ({ampResult.error}) = {ampResult.checkTrue}° ✓
                  </div>
                  {ampBody === 'sun' && (
                    <AmplitudeCalculationDetails
                      latitude={observer.lat}
                      declination={(Number(ampDecDeg) + Number(ampDecMin) / 60) * (ampDecDir === 'N' ? 1 : -1)}
                      observedBearing={Number(ampObsBearing)}
                      variation={Number(ampVariation)}
                      variationDirection={ampVarDir}
                      event={ampRiseSet}
                      trueAmplitude={ampResult.amplitudeDegrees}
                      trueAzimuth={Number(ampResult.trueZn)}
                      compassError={ampResult.error}
                      deviation={ampResult.deviation}
                    />
                  )}
                  <div className="pt-2">
                    <button
                      onClick={() => handleSaveSight(`Amplitude Sight (${ampBody.toUpperCase()})`, {
                        Body: ampBody,
                        Amplitude: `${ampResult.amp}°`,
                        TrueZn: `${ampResult.trueZn}°`,
                        CompassError: ampResult.error,
                        Deviation: ampResult.deviation
                      }, {
                        ampBody, ampDecDeg, ampDecMin, ampDecDir, ampObsBearing, ampRiseSet, ampVariation, ampVarDir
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
        <div className="instrument-panel p-4 sm:p-5 shadow-none space-y-4">
          <div className="flex items-start gap-2.5 bg-[var(--paper-dim)] p-3 rounded-lg border border-[var(--line)]">
            <Info className="w-5 h-5 text-[var(--brass)] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[var(--ink-soft)] leading-relaxed font-sans">
              <strong>Academic learning · Captain Subramaniam's Practical Navigation — Azimuth Method:</strong> Calculate true azimuth from GHA, declination, DR latitude and longitude using the book's A, B and C scientific-calculator method. Enter the Almanac values for the observation time.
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

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="azimuth-magnetic-variation" className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var (°)</label>
                  <input
                    type="number"
                    step="0.1"
                    id="azimuth-magnetic-variation"
                    value={azVariation}
                    onChange={(e) => setAzVariation(e.target.value)}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="azimuth-magnetic-variation-direction" className="block text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-wider mb-1">Var Direction</label>
                  <select
                    id="azimuth-magnetic-variation-direction"
                    value={azVarDir}
                    onChange={(e) => setAzVarDir(e.target.value as "E" | "W")}
                    className="w-full text-xs font-mono p-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
                  >
                    <option value="W">W</option>
                    <option value="E">E</option>
                  </select>
                </div>
              </div>
              <MagneticVariationHelper
                variation={azVariation}
                direction={azVarDir}
                onApply={(value, direction) => {
                  setAzVariation(value);
                  setAzVarDir(direction);
                }}
              />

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
                      <span className="text-[var(--ink-soft)] font-bold">Observed deviation:</span>
                      <span className="font-bold text-emerald-700">{azResult.deviation}</span>
                    </div>
                    {activeDeviationCard && <>
                      <div className="flex justify-between py-1"><span className="text-[var(--ink-soft)]">Ship card expected deviation:</span><strong>{formatError(azCardDeviation)}</strong></div>
                      <div className="flex justify-between py-1"><span className="text-[var(--ink-soft)]">Difference from card:</span><strong>{formatError(azCardDifference)}</strong></div>
                    </>}
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)] leading-relaxed border-t border-[var(--line)] pt-2 mt-2">
                    <strong>Check:</strong> True Azimuth Zn ({azResult.trueZn}°) is compared against observed bearing on the compass card to locate exact deviation values.
                  </div>
                  <AzimuthCalculationDetails
                    latitude={observer.lat}
                    declination={(Number(azDecDeg) + Number(azDecMin) / 60) * (azDecDir === 'N' ? 1 : -1)}
                    observedBearing={Number(azObsBearing)}
                    variation={Number(azVariation)}
                    variationDirection={azVarDir}
                    gha={Number(azGHA)}
                    longitude={observer.lon}
                    trueAzimuth={Number(azResult.trueZn)}
                    compassError={azResult.error}
                    deviation={azResult.deviation}
                  />
                  <div className="pt-2">
                    <button
                      onClick={() => handleSaveSight(`Azimuth Sight (${azBody.toUpperCase()})`, {
                        Body: azBody,
                        LHA: `${azResult.lha}°`,
                        TrueZn: `${azResult.trueZn}°`,
                        CompassError: azResult.error,
                        Deviation: azResult.deviation
                      }, {
                        azBody, azDecDeg, azDecMin, azDecDir, azGHA, azObsBearing, azVariation, azVarDir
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

    </div>
  );
};

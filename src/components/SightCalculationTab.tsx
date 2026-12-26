import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Save, Check, AlertTriangle, ArrowLeftRight, Info } from 'lucide-react';
import { ObserverPosition, NAV_STARS, SavedCalculation } from '../types';
import { getGHAAries, getSunCoordinates, getMoonCoordinates, getPlanetCoordinates, getAltAz, norm360 } from '../utils/astronomy';
import { formatAngle, formatNautical } from '../utils/formatNautical';
import { isValidDateString, isValidTimeString, isValidObserverCoordinates } from '../utils/inputValidation';
import { loadSightCalculationDefaults, saveCalculation, saveSightCalculationDefaults } from '../utils/localStore';
import { correctSextantAltitude } from '../utils/sightCalculations/altitudeCorrections';
import { calculateUkMoonSemidiameterMinutes, getAutomaticSightCorrections } from '../utils/sightCalculations/automaticCorrections';
import { calculateExMeridian } from '../utils/sightCalculations/exMeridian';
import { calculateIntercept } from '../utils/sightCalculations/interceptMethod';
import { solveLongitudeByChronometer } from '../utils/sightCalculations/longitudeByChron';
import { calculateMeridianAltitudeFromLatitude, calculateMeridianLatitude, MeridianTransit } from '../utils/sightCalculations/meridianPassage';
import {
  reverseAltitudeFromIntercept,
  reverseExpectedAltitude,
  reverseLatitudeFromMeridian,
  reverseMeridianPassageTime,
  reverseObservationTimeFromAltitude,
  reverseObservedAltitudeFromExMeridian,
  reverseLongitudeByChronometer,
  reverseSextantReading,
} from '../utils/sightCalculations/reverseCalculations';
import { CorrectSextantAltitudeInput, CorrectedSextantAltitude } from '../utils/sightCalculations/types';
import { SightPZXDiagram } from './SightPZXDiagram';
import { hasRestoredRefractionOverride, matchesRestoredCorrectionContext } from '../utils/sightCalculations/restoration';

type CelestialChoice = 'sun' | 'moon' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'star';
type ReductionMethod = 'intercept' | 'longitude' | 'meridian' | 'exmeridian';
type ReverseMethod =
  | 'expected-altitude'
  | 'meridian-hs'
  | 'longitude'
  | 'latitude'
  | 'intercept'
  | 'sextant'
  | 'exmeridian'
  | 'time'
  | 'meridian';
type MeridianSide = 'east' | 'west' | 'unknown';
type BearingSide = 'north' | 'south' | 'unknown';
type Limb = 'lower' | 'upper' | 'center' | 'not-applicable';

interface BodyData {
  gha: number;
  dec: number;
  distanceAu?: number;
  sha?: number;
  shaSource?: 'annual-catalogue' | 'nautical-almanac';
  sourceLabel: string;
}

interface ResultRow {
  label: string;
  value: string;
}

interface DiagramData {
  latitudeDegrees: number;
  declinationDegrees: number;
  lhaDegrees: number;
  altitudeDegrees: number;
  azimuthDegrees: number | null;
  interceptNm?: number;
  interceptDirection?: 'towards' | 'away' | 'on';
}

interface SightDisplayResult {
  mode: 'reduction' | 'reverse';
  title: string;
  dateTime: string;
  rows: ResultRow[];
  warnings: string[];
  correction?: CorrectedSextantAltitude;
  diagram?: DiagramData;
  raw: Record<string, unknown>;
}

const DAY_MS = 86400000;
const JULIAN_UNIX_EPOCH = 2440587.5;

function initialUtcFromObserver(observer: ObserverPosition): { date: string; time: string } {
  const localAsUtc = Date.parse(observer.date + 'T' + observer.time + 'Z');
  const base = Number.isFinite(localAsUtc)
    ? new Date(localAsUtc - observer.timezone * 3600000)
    : new Date();
  const iso = base.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

function parseNumber(label: string, value: string, minimum: number, maximum: number): number {
  if (!value.trim()) throw new RangeError(label + ' is required.');
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new RangeError(label + ' must be between ' + minimum + ' and ' + maximum + '.');
  }
  return parsed;
}

function parseOptionalNumber(label: string, value: string, minimum: number, maximum: number): number | undefined {
  if (!value.trim()) return undefined;
  return parseNumber(label, value, minimum, maximum);
}

function formatDegrees(value: number | null | undefined, decimals = 4): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? '—'
    : formatAngle(value, undefined, decimals);
}

function getBodyKind(body: CelestialChoice): 'sun' | 'moon' | 'planet' | 'star' {
  if (body === 'sun' || body === 'moon' || body === 'star') return body;
  return 'planet';
}

function getBodyLabel(body: CelestialChoice, starName: string): string {
  return body === 'star' ? starName : body.charAt(0).toUpperCase() + body.slice(1);
}

function getStarValues(starName: string, shaOverride: string, declinationOverride: string): { sha: number; dec: number; approximate: boolean } {
  const star = NAV_STARS.find(item => item.name === starName);
  if (!star) throw new RangeError('Select a valid navigational star.');
  const hasSha = shaOverride.trim().length > 0;
  const hasDeclination = declinationOverride.trim().length > 0;
  if (hasSha !== hasDeclination) throw new RangeError('Enter both SHA and declination overrides, or leave both blank.');
  if (hasSha) {
    return {
      sha: parseNumber('Star SHA', shaOverride, 0, 360),
      dec: parseNumber('Star declination', declinationOverride, -90, 90),
      approximate: false,
    };
  }
  return { sha: star.sha, dec: star.dec, approximate: true };
}

function getBodyData(body: CelestialChoice, starName: string, julianDate: number, shaOverride: string, declinationOverride: string): BodyData {
  if (body === 'sun') return { ...getSunCoordinates(julianDate), sourceLabel: 'Astronomy Engine ephemeris' };
  if (body === 'moon') return { ...getMoonCoordinates(julianDate), sourceLabel: 'Astronomy Engine geocentric ephemeris' };
  if (body === 'venus' || body === 'mars' || body === 'jupiter' || body === 'saturn') {
    return { ...getPlanetCoordinates(body, julianDate), sourceLabel: 'Astronomy Engine ephemeris' };
  }
  const star = getStarValues(starName, shaOverride, declinationOverride);
  return {
    gha: norm360(getGHAAries(julianDate) + star.sha),
    dec: star.dec,
    sha: star.sha,
    shaSource: star.approximate ? 'annual-catalogue' : 'nautical-almanac',
    sourceLabel: star.approximate ? 'USNO Air Almanac 2026 star tables' : 'User-supplied Nautical Almanac SHA and declination',
  };
}

function methodLabel(method: ReductionMethod): string {
  if (method === 'longitude') return 'Longitude by Chronometer';
  if (method === 'meridian') return 'Meridian Passage';
  if (method === 'exmeridian') return 'Ex-Meridian';
  return 'Intercept Method';
}

function reverseMethodLabel(method: ReverseMethod): string {
  const labels: Record<ReverseMethod, string> = {
    'expected-altitude': 'Calculated altitude (Hc) from DR position and time',
    'meridian-hs': 'Meridian Passage · expected sextant altitude (Hs)',
    longitude: 'Longitude from altitude',
    latitude: 'Latitude from meridian altitude',
    intercept: 'Observed altitude from intercept',
    sextant: 'Sextant reading from Ho',
    exmeridian: 'Observed altitude from ex-meridian',
    time: 'Observation time from altitude',
    meridian: 'Meridian passage time',
  };
  return labels[method];
}

export const SightCalculationTab: React.FC<{ observer: ObserverPosition; restoreRequest?: SavedCalculation | null }> = ({ observer, restoreRequest }) => {
  const [initialUtc] = useState(() => initialUtcFromObserver(observer));
  const [initialSightDefaults] = useState(() => loadSightCalculationDefaults());
  const [mode, setMode] = useState<'reduction' | 'reverse'>('reduction');
  const [reductionMethod, setReductionMethod] = useState<ReductionMethod>('intercept');
  const [reverseMethod, setReverseMethod] = useState<ReverseMethod>('meridian-hs');
  const [body, setBody] = useState<CelestialChoice>('sun');
  const [correctionConvention, setCorrectionConvention] = useState<'us' | 'uk'>('us');
  const [starName, setStarName] = useState('Sirius');
  const [starShaOverride, setStarShaOverride] = useState('');
  const [starDeclinationOverride, setStarDeclinationOverride] = useState('');
  const [utcDate, setUtcDate] = useState(initialUtc.date);
  const [utcTime, setUtcTime] = useState(initialUtc.time);
  const [chronometerErrorSeconds, setChronometerErrorSeconds] = useState('0');
  const [hsDegrees, setHsDegrees] = useState('30');
  const [indexCorrectionMinutes, setIndexCorrectionMinutes] = useState(() => String(initialSightDefaults.indexCorrectionMinutes));
  const [heightOfEyeMeters, setHeightOfEyeMeters] = useState(() => String(initialSightDefaults.heightOfEyeMeters));
  const [pressureHpa, setPressureHpa] = useState('1010');
  const [temperatureCelsius, setTemperatureCelsius] = useState('10');
  const [limb, setLimb] = useState<Limb>('lower');
  const [semidiameterMinutes, setSemidiameterMinutes] = useState('');
  const [semidiameterSource, setSemidiameterSource] = useState<'nautical-almanac' | 'manual'>('manual');
  const [horizontalParallaxMinutes, setHorizontalParallaxMinutes] = useState('');
  const [horizontalParallaxSource, setHorizontalParallaxSource] = useState<'nautical-almanac' | 'manual'>('manual');
  const [refractionMinutes, setRefractionMinutes] = useState('');
  const [refractionSource, setRefractionSource] = useState<'nautical-almanac' | 'manual'>('manual');
  const [bodyMeridianSide, setBodyMeridianSide] = useState<MeridianSide>('unknown');
  const [transit, setTransit] = useState<MeridianTransit>('upper');
  const [bodyBearing, setBodyBearing] = useState<BearingSide>('unknown');
  const [exMeridianLimitMinutes, setExMeridianLimitMinutes] = useState('');
  const [targetHoDegrees, setTargetHoDegrees] = useState('30');
  const [reverseHcDegrees, setReverseHcDegrees] = useState('30');
  const [reverseInterceptNm, setReverseInterceptNm] = useState('0');
  const [meridianAltitudeDegrees, setMeridianAltitudeDegrees] = useState('30');
  const [meridianLatitudeSource, setMeridianLatitudeSource] = useState<'dr' | 'observed'>('dr');
  const [meridianObservedLatitudeDegrees, setMeridianObservedLatitudeDegrees] = useState(() => String(observer.lat));
  const [manualCheckValue, setManualCheckValue] = useState('');
  const [timeScanStepMinutes, setTimeScanStepMinutes] = useState('2');
  const [showAdvancedCorrections, setShowAdvancedCorrections] = useState(false);
  const [showCorrectionOverrides, setShowCorrectionOverrides] = useState(false);
  const [showWorksheet, setShowWorksheet] = useState(true);
  const [result, setResult] = useState<SightDisplayResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [defaultsSaved, setDefaultsSaved] = useState(false);
  const restoredCorrectionInputsRef = useRef<Record<string, unknown> | null>(null);



  useEffect(() => {
    setResult(null);
    setError(null);
    setSavedFeedback(false);
    setDefaultsSaved(false);
  }, [
    mode, reductionMethod, reverseMethod, body, correctionConvention, starName, utcDate, utcTime,
    chronometerErrorSeconds, hsDegrees, indexCorrectionMinutes, heightOfEyeMeters,
    pressureHpa, temperatureCelsius, limb, semidiameterMinutes, semidiameterSource, horizontalParallaxMinutes, horizontalParallaxSource,
    refractionMinutes, refractionSource, bodyMeridianSide, transit, bodyBearing, exMeridianLimitMinutes,
    targetHoDegrees, reverseHcDegrees, reverseInterceptNm, meridianAltitudeDegrees,
    meridianLatitudeSource, meridianObservedLatitudeDegrees, manualCheckValue, starShaOverride, starDeclinationOverride,
    timeScanStepMinutes, observer.lat, observer.lon, observer.date, observer.time, observer.timezone,
  ]);

  const correctedUtc = useMemo(() => {
    if (!isValidDateString(utcDate)) return null;
    const timePart = utcTime.length === 5 ? utcTime + ':00' : utcTime;
    if (!isValidTimeString(timePart)) return null;
    const readingMs = Date.parse(utcDate + 'T' + timePart + 'Z');
    const errorSeconds = Number(chronometerErrorSeconds);
    if (!Number.isFinite(readingMs) || !Number.isFinite(errorSeconds) || Math.abs(errorSeconds) > 86400) return null;
    return new Date(readingMs - errorSeconds * 1000).toISOString();
  }, [utcDate, utcTime, chronometerErrorSeconds]);

  const bodyData = useMemo(() => {
    if (!correctedUtc) return null;
    const julianDate = new Date(correctedUtc).getTime() / DAY_MS + JULIAN_UNIX_EPOCH;
    try {
      return getBodyData(body, starName, julianDate, starShaOverride, starDeclinationOverride);
    } catch {
      return null;
    }
  }, [correctedUtc, body, starName, starShaOverride, starDeclinationOverride]);

  const automaticCorrections = useMemo(() => {
    if (!bodyData?.distanceAu || body === 'star') return null;
    try { return getAutomaticSightCorrections(body, bodyData.distanceAu); }
    catch { return null; }
  }, [body, bodyData]);

  useEffect(() => {
    // Restored values belong to the saved body's exact observation epoch.
    const restored = restoredCorrectionInputsRef.current;
    if (matchesRestoredCorrectionContext(restored, { body, utcDate, utcTime, chronometerErrorSeconds },
      ['body', 'utcDate', 'utcTime', 'chronometerErrorSeconds'])) return;
    setSemidiameterMinutes('');
    setHorizontalParallaxMinutes('');
    setSemidiameterSource('manual');
    setHorizontalParallaxSource('manual');
  }, [body, correctedUtc]);

  useEffect(() => {
    // Preserve a restored manual SD while its saved convention remains selected.
    if (matchesRestoredCorrectionContext(restoredCorrectionInputsRef.current, { correctionConvention }, ['correctionConvention'])) return;
    setSemidiameterMinutes('');
    setSemidiameterSource('manual');
  }, [correctionConvention]);

  useEffect(() => {
    // A restored UK Moon SD is valid only with its saved HP and convention.
    const restored = restoredCorrectionInputsRef.current;
    if (matchesRestoredCorrectionContext(restored, { body, correctionConvention, horizontalParallaxMinutes },
      ['body', 'correctionConvention', 'horizontalParallaxMinutes'])) return;
    if (correctionConvention === 'uk' && body === 'moon') {
      setSemidiameterMinutes('');
      setSemidiameterSource('manual');
    }
  }, [horizontalParallaxMinutes, correctionConvention, body]);

  useEffect(() => {
    // Keep a saved refraction override until one of its dependent sight inputs changes.
    const restored = restoredCorrectionInputsRef.current;
    if (matchesRestoredCorrectionContext(restored, {
      body, utcDate, utcTime, chronometerErrorSeconds, correctionConvention, hsDegrees,
      indexCorrectionMinutes, heightOfEyeMeters, targetHoDegrees, mode, reverseMethod,
    }, [
      'body', 'utcDate', 'utcTime', 'chronometerErrorSeconds', 'correctionConvention', 'hsDegrees',
      'indexCorrectionMinutes', 'heightOfEyeMeters', 'targetHoDegrees', 'mode', 'reverseMethod',
    ])) return;
    setRefractionMinutes('');
    setRefractionSource('manual');
  }, [body, correctedUtc, correctionConvention, hsDegrees, indexCorrectionMinutes, heightOfEyeMeters, targetHoDegrees, mode, reverseMethod]);

  useEffect(() => {
    if (restoreRequest?.type !== 'sight') return;
    const inputs = restoreRequest.inputParameters || {};
    restoredCorrectionInputsRef.current = { ...inputs };
    const asText = (value: unknown, fallback: string) => value === undefined || value === null ? fallback : String(value);
    setMode(inputs.mode === 'reverse' ? 'reverse' : 'reduction');
    setReductionMethod(['longitude', 'meridian', 'exmeridian'].includes(inputs.reductionMethod) ? inputs.reductionMethod : 'intercept');
    setReverseMethod(inputs.reverseMethod || 'meridian-hs');
    setBody(inputs.body || 'sun');
    setCorrectionConvention(inputs.correctionConvention === 'uk' ? 'uk' : 'us');
    setStarName(asText(inputs.starName, 'Sirius'));
    setStarShaOverride(asText(inputs.starShaOverride, ''));
    setStarDeclinationOverride(asText(inputs.starDeclinationOverride, ''));
    setUtcDate(asText(inputs.utcDate, utcDate));
    setUtcTime(asText(inputs.utcTime, utcTime));
    setChronometerErrorSeconds(asText(inputs.chronometerErrorSeconds, '0'));
    setHsDegrees(asText(inputs.hsDegrees, '30'));
    setIndexCorrectionMinutes(asText(inputs.indexCorrectionMinutes, String(initialSightDefaults.indexCorrectionMinutes)));
    setHeightOfEyeMeters(asText(inputs.heightOfEyeMeters, String(initialSightDefaults.heightOfEyeMeters)));
    setPressureHpa(asText(inputs.pressureHpa, '1010'));
    setTemperatureCelsius(asText(inputs.temperatureCelsius, '10'));
    setLimb(inputs.limb || 'lower');
    setSemidiameterMinutes(asText(inputs.semidiameterMinutes, ''));
    setSemidiameterSource(inputs.semidiameterSource === 'nautical-almanac' ? 'nautical-almanac' : 'manual');
    setHorizontalParallaxMinutes(asText(inputs.horizontalParallaxMinutes, ''));
    setHorizontalParallaxSource(inputs.horizontalParallaxSource === 'nautical-almanac' ? 'nautical-almanac' : 'manual');
    setRefractionMinutes(asText(inputs.refractionMinutes, ''));
    setRefractionSource(inputs.refractionSource === 'nautical-almanac' ? 'nautical-almanac' : 'manual');
    setBodyMeridianSide(inputs.bodyMeridianSide || 'unknown');
    setTransit(inputs.transit || 'upper');
    setBodyBearing(inputs.bodyBearing || 'unknown');
    setExMeridianLimitMinutes(asText(inputs.exMeridianLimitMinutes, ''));
    setTargetHoDegrees(asText(inputs.targetHoDegrees, '30'));
    setReverseHcDegrees(asText(inputs.reverseHcDegrees, '30'));
    setReverseInterceptNm(asText(inputs.reverseInterceptNm, '0'));
    setMeridianAltitudeDegrees(asText(inputs.meridianAltitudeDegrees, '30'));
    setMeridianLatitudeSource(inputs.meridianLatitudeSource === 'observed' ? 'observed' : 'dr');
    setMeridianObservedLatitudeDegrees(asText(inputs.meridianObservedLatitudeDegrees, String(observer.lat)));
    setManualCheckValue(asText(inputs.manualCheckValue, ''));
    setTimeScanStepMinutes(asText(inputs.timeScanStepMinutes, '2'));
    setShowAdvancedCorrections(hasRestoredRefractionOverride(inputs));
    setShowCorrectionOverrides(Boolean(inputs.semidiameterMinutes || inputs.horizontalParallaxMinutes));
    setResult(null);
    setError(null);
  }, [restoreRequest?.id]);

  const bodyKind = getBodyKind(body);
  const bodyLabel = getBodyLabel(body, starName);
  const parsedHpOverride = horizontalParallaxMinutes.trim() === '' ? undefined : Number(horizontalParallaxMinutes);
  const validHpOverride = parsedHpOverride !== undefined && Number.isFinite(parsedHpOverride) &&
    parsedHpOverride >= 0.0001 && parsedHpOverride <= 120;
  const horizontalParallaxToDisplay = validHpOverride
    ? parsedHpOverride
    : automaticCorrections?.horizontalParallaxMinutes;
  const parsedSdOverride = semidiameterMinutes.trim() === '' ? undefined : Number(semidiameterMinutes);
  const validSdOverride = parsedSdOverride !== undefined && Number.isFinite(parsedSdOverride) &&
    parsedSdOverride >= 0.0001 && parsedSdOverride <= 60;
  const calculatedSemidiameterMinutes = validSdOverride
    ? parsedSdOverride
    : correctionConvention === 'uk' && body === 'moon' && horizontalParallaxToDisplay !== undefined
      ? calculateUkMoonSemidiameterMinutes(horizontalParallaxToDisplay)
      : automaticCorrections?.semidiameterMinutes;
  const isSunOrMoon = body === 'sun' || body === 'moon';
  const isLimbSight = isSunOrMoon && (limb === 'lower' || limb === 'upper');
  const needsParallaxInput = body !== 'star';
  const needsUtcDate = mode === 'reduction' || (mode === 'reverse' && reverseMethod !== 'intercept');
  const needsChronometerTime = mode === 'reduction' || (mode === 'reverse' && ['expected-altitude', 'meridian-hs', 'longitude', 'latitude', 'exmeridian', 'sextant'].includes(reverseMethod));
  const manualCheckLabel =
    ['meridian-hs', 'exmeridian', 'sextant'].includes(reverseMethod) ? 'Hs (decimal degrees)' :
    reverseMethod === 'longitude' ? 'Longitude (decimal degrees; E positive)' :
    reverseMethod === 'intercept' ? 'Ho (decimal degrees)' :
    reverseMethod === 'latitude' ? 'Latitude (decimal degrees; N positive)' :
    reverseMethod === 'expected-altitude' ? 'Hc (decimal degrees)' : null;

  const buildCorrectionInput = (includeHs = true): CorrectSextantAltitudeInput | Omit<CorrectSextantAltitudeInput, 'hsDegrees'> => {
    const input: Omit<CorrectSextantAltitudeInput, 'hsDegrees'> = {
      body: bodyKind,
      correctionConvention,
      planetParallaxApplicable: body === 'venus' || body === 'mars' ? true : body === 'jupiter' || body === 'saturn' ? false : undefined,
      limb: body === 'star' ? 'not-applicable' : body === 'venus' || body === 'mars' || body === 'jupiter' || body === 'saturn' ? 'center' : limb,
      indexCorrectionMinutes: parseNumber('Index correction', indexCorrectionMinutes, -120, 120),
      heightOfEyeMeters: parseNumber('Height of eye', heightOfEyeMeters, 0, 200),
      pressureHpa: parseNumber('Pressure', pressureHpa, 800, 1100),
      temperatureCelsius: parseNumber('Temperature', temperatureCelsius, -80, 60),
    };
    const manualHp = parseOptionalNumber('Horizontal parallax override', horizontalParallaxMinutes, 0.0001, 120);
    const hp = manualHp ?? automaticCorrections?.horizontalParallaxMinutes;
    if (isLimbSight) {
      const manualSd = parseOptionalNumber('Semidiameter override', semidiameterMinutes, 0.0001, 60);
      const automaticSd = correctionConvention === 'uk' && body === 'moon' && hp !== undefined
        ? calculateUkMoonSemidiameterMinutes(hp)
        : automaticCorrections?.semidiameterMinutes;
      const sd = manualSd ?? automaticSd;
      if (sd === undefined) throw new RangeError('Automatic semidiameter is unavailable. Enter a valid manual value.');
      input.semidiameter = {
        magnitudeMinutes: sd,
        source: manualSd === undefined ? 'computed' : semidiameterSource,
        note: manualSd === undefined
          ? correctionConvention === 'uk' && body === 'moon'
            ? 'Derived from horizontal parallax using the UK geometric lunar semidiameter relation.'
            : 'Derived from geocentric ephemeris distance and the adopted nominal body radius.'
          : 'User-supplied override.',
      };
    }
    if (hp !== undefined) {
      input.horizontalParallaxMinutes = hp;
      input.horizontalParallaxSource = manualHp === undefined ? 'computed' : horizontalParallaxSource;
    } else if (body !== 'star') {
      throw new RangeError('Automatic horizontal parallax is unavailable. Enter a valid UTC date and time or a manual value.');
    }
    const refraction = parseOptionalNumber('Refraction correction', refractionMinutes, -60, 0);
    if (refraction !== undefined) {
      input.refractionCorrection = {
        valueMinutes: refraction,
        source: refractionSource,
        note: 'Entered in the sight calculation workspace.',
      };
    }
    return includeHs
      ? { ...input, hsDegrees: parseNumber('Sextant altitude', hsDegrees, 0, 90) }
      : input;
  };

  const handleSaveSightDefaults = () => {
    try {
      saveSightCalculationDefaults({
        indexCorrectionMinutes: parseNumber('Index correction', indexCorrectionMinutes, -120, 120),
        heightOfEyeMeters: parseNumber('Height of eye', heightOfEyeMeters, 0, 200),
      });
      setDefaultsSaved(true);
      setError(null);
    } catch (saveError) {
      setDefaultsSaved(false);
      setError(saveError instanceof Error ? saveError.message : 'Could not save sight-calculation defaults.');
    }
  };

  const addDiagram = (
    lhaDegrees: number,
    altitudeDegrees: number,
    azimuthDegrees: number | null,
    interceptNm?: number,
    interceptDirection?: 'towards' | 'away' | 'on',
  ): DiagramData => ({
    latitudeDegrees: observer.lat,
    declinationDegrees: bodyData?.dec ?? 0,
    lhaDegrees,
    altitudeDegrees,
    azimuthDegrees,
    interceptNm,
    interceptDirection,
  });

  const handleCalculate = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setResult(null);
    setSavedFeedback(false);

    try {
      if (!isValidObserverCoordinates(observer.lat, observer.lon)) {
        throw new RangeError('Set a valid DR latitude and longitude in the observer controls.');
      }

      const isDateSearch = mode === 'reverse' && (reverseMethod === 'time' || reverseMethod === 'meridian');
      if (body === 'star' && !isDateSearch && correctedUtc) {
        const observationJd = new Date(correctedUtc).getTime() / DAY_MS + JULIAN_UNIX_EPOCH;
        const sun = getSunCoordinates(observationJd);
        const sunAltitude = getAltAz(sun.gha, sun.dec, observer.lat, observer.lon).alt;
        if (sunAltitude >= 0 && !window.confirm(
          `The Sun is above the horizon (altitude ${formatDegrees(sunAltitude)}). Star observations are generally impractical in daylight. Continue with this star-sight calculation anyway?`
        )) return;
      }

      // Time searches and meridian-passage predictions need a UTC date, not
      // a chronometer reading. They deliberately do not depend on the time field.
      if (mode === 'reverse' && (reverseMethod === 'time' || reverseMethod === 'meridian')) {
        const selectedStar = body === 'star' ? getStarValues(starName, starShaOverride, starDeclinationOverride) : undefined;
        const dateTime = utcDate + 'T00:00:00.000Z';
        const baseRows: ResultRow[] = [
          { label: 'Celestial body', value: bodyLabel },
          { label: 'UTC date', value: utcDate },
        ];
        if (selectedStar) {
          baseRows.push(
            { label: 'SHA', value: formatDegrees(selectedStar.sha) },
            { label: 'Declination', value: formatDegrees(selectedStar.dec) },
            { label: 'Star data source', value: selectedStar.approximate ? 'Rounded built-in catalogue' : 'Nautical Almanac input' },
          );
        }
        const warnings: string[] = selectedStar?.approximate
          ? ['Star SHA and declination use the 2026 USNO Air Almanac annual reference. Enter the applicable Nautical Almanac values for another year or for date-specific work.']
          : [];
        let rows = baseRows;
        let raw: Record<string, unknown>;

        if (reverseMethod === 'time') {
          const value = reverseObservationTimeFromAltitude({
            dateUtc: utcDate,
            body,
            targetAltitudeDegrees: parseNumber('Target observed altitude (Ho)', targetHoDegrees, 0, 90),
            latitudeDegrees: observer.lat,
            longitudeDegrees: observer.lon,
            shaDegrees: selectedStar?.sha,
            declinationDegrees: selectedStar?.dec,
            shaSource: selectedStar?.approximate ? 'annual-catalogue' : 'nautical-almanac',
            scanStepMinutes: parseNumber('Time search interval', timeScanStepMinutes, 1, 15),
          });
          rows = rows.concat(value.solutions.map((solution, index) => ({
            label: 'Time solution ' + (index + 1) + ' · ' + solution.direction,
            value: solution.utc.replace('T', ' ').replace('Z', ' UTC') + ' · Ho ' + formatDegrees(solution.altitudeDegrees),
          })));
          if (value.solutions.length === 0) rows.push({ label: 'Time solutions', value: 'No solution on this UTC date' });
          warnings.push(...value.warnings.map(item => item.message));
          raw = { result: value };
        } else {
          const value = reverseMeridianPassageTime(body === 'star'
            ? {
                kind: 'star',
                dateUtc: utcDate,
                longitudeDegrees: observer.lon,
                shaDegrees: selectedStar!.sha,
                shaSource: selectedStar!.approximate ? 'annual-catalogue' : 'nautical-almanac',
              }
            : {
                kind: 'body',
                body,
                dateUtc: utcDate,
                latitudeDegrees: observer.lat,
                longitudeDegrees: observer.lon,
              });
          rows = rows.concat([
            { label: 'Meridian passage UTC', value: value.transitUtc.replace('T', ' ').replace('Z', ' UTC') },
            { label: 'On requested UTC date', value: value.fallsOnRequestedUtcDate ? 'Yes' : 'No — adjacent date' },
            { label: 'Precision', value: value.precision },
          ]);
          warnings.push(...value.warnings.map(item => item.message));
          raw = { result: value };
        }

        setResult({
          mode: 'reverse',
          title: reverseMethodLabel(reverseMethod),
          dateTime,
          rows,
          warnings,
          raw,
        });
        return;
      }

      if (mode === 'reverse' && (reverseMethod === 'intercept' || reverseMethod === 'sextant')) {
        const dateTime = correctedUtc ?? new Date().toISOString();
        const warnings: string[] = [];
        let rows: ResultRow[];
        let correction: CorrectedSextantAltitude | undefined;
        let raw: Record<string, unknown>;

        if (reverseMethod === 'intercept') {
          const value = reverseAltitudeFromIntercept({
            computedAltitudeDegrees: parseNumber('Computed altitude (Hc)', reverseHcDegrees, -90, 90),
            interceptNm: parseNumber('Signed intercept', reverseInterceptNm, -10800, 10800),
          });
          rows = [
            { label: 'Computed altitude (Hc)', value: formatDegrees(parseNumber('Computed altitude (Hc)', reverseHcDegrees, -90, 90)) },
            { label: 'Signed intercept', value: parseNumber('Signed intercept', reverseInterceptNm, -10800, 10800).toFixed(2) + ' NM' },
            { label: 'Observed altitude (Ho)', value: formatDegrees(value.observedAltitudeDegrees) },
          ];
          if (manualCheckValue.trim()) {
            const manualHo = parseNumber('Your calculated Ho', manualCheckValue, 0, 90);
            rows.push({ label: 'Difference from your Ho', value: ((manualHo - value.observedAltitudeDegrees) * 60).toFixed(2) + '′' });
          }
          raw = { result: value };
        } else {
          const reverseInput = buildCorrectionInput(false) as Omit<CorrectSextantAltitudeInput, 'hsDegrees'>;
          const value = reverseSextantReading({
            ...reverseInput,
            targetHoDegrees: parseNumber('Target observed altitude (Ho)', targetHoDegrees, 0, 90),
          });
          correction = value.corrected;
          rows = [
            { label: 'Celestial body', value: bodyLabel },
            { label: 'Target observed altitude (Ho)', value: formatDegrees(parseNumber('Target observed altitude (Ho)', targetHoDegrees, 0, 90)) },
            { label: 'Calculated sextant altitude (Hs)', value: formatDegrees(value.hsDegrees) },
            { label: 'Apparent altitude (Ha)', value: formatDegrees(value.corrected.haDegrees) },
            ...(manualCheckValue.trim() ? [{ label: 'Difference from your Hs', value: ((parseNumber('Your calculated Hs', manualCheckValue, 0, 90) - value.hsDegrees) * 60).toFixed(2) + '′' }] : []),
            ...(correctionConvention === 'uk' ? [{ label: 'UK Total Correction (Ha → Ho)', value: (value.corrected.mainCorrectionMinutes >= 0 ? '+' : '') + value.corrected.mainCorrectionMinutes.toFixed(3) + '′' }] : []),
          ];
          warnings.push(...value.corrected.warnings.map(item => item.message),
            ...(correctionConvention === 'uk' ? ['UK correction components are calculated directly; printed total-correction table lookups are not embedded. Verify any required tabular adjustment before relying on the sight.'] : []),
            ...(body === 'venus' || body === 'mars' ? [bodyLabel + ' phase / centre-of-light correction is not applied automatically.'] : []));
          raw = { result: value };
        }

        setResult({
          mode: 'reverse',
          title: reverseMethodLabel(reverseMethod),
          dateTime,
          rows,
          warnings,
          correction,
          raw,
        });
        return;
      }

      if (body === 'star') getStarValues(starName, starShaOverride, starDeclinationOverride);
      if (!bodyData || !correctedUtc) {
        throw new RangeError('Enter a valid UTC date, time and chronometer error.');
      }
      const data = bodyData;
      const altAz = getAltAz(data.gha, data.dec, observer.lat, observer.lon);
      const baseDateTime = correctedUtc;
      const commonRows: ResultRow[] = [
        { label: 'Celestial body', value: bodyLabel },
        { label: 'Corrected UTC', value: baseDateTime.replace('T', ' ').replace('Z', ' UTC') },
        { label: 'GHA', value: formatDegrees(data.gha) },
        { label: 'Declination', value: formatDegrees(data.dec) },
      ];
      if (data.sha !== undefined) commonRows.push({ label: 'SHA', value: formatDegrees(data.sha) });
      const starWarnings = data.shaSource === 'annual-catalogue'
        ? ['Star SHA and declination use rounded static catalogue values. Use date-specific Nautical Almanac data for precise work.']
        : [];
      const planetPhaseWarnings = body === 'venus' || body === 'mars'
        ? [bodyLabel + ' phase / centre-of-light correction is not applied automatically; verify the applicable correction before relying on the sight.']
        : [];
      const ukConventionWarnings = correctionConvention === 'uk'
        ? ['UK correction components are calculated directly; printed total-correction table lookups are not embedded. Verify any required tabular adjustment before relying on the sight.']
        : [];

      if (mode === 'reduction') {
        const corrected = correctSextantAltitude(buildCorrectionInput(true) as CorrectSextantAltitudeInput);
        const ho = corrected.hoDegrees;
        let rows: ResultRow[] = commonRows.concat([
          { label: 'Sextant altitude (Hs)', value: formatDegrees(corrected.hsDegrees) },
          { label: 'Apparent altitude (Ha)', value: formatDegrees(corrected.haDegrees) },
          { label: 'Observed altitude (Ho)', value: formatDegrees(ho) },
          ...(correctionConvention === 'uk' ? [{ label: 'UK Total Correction (Ha → Ho)', value: (corrected.mainCorrectionMinutes >= 0 ? '+' : '') + corrected.mainCorrectionMinutes.toFixed(3) + '′' }] : []),
        ]);
        let warnings = corrected.warnings.map(item => item.message).concat(starWarnings, planetPhaseWarnings, ukConventionWarnings);
        let diagram: DiagramData | undefined;
        let raw: Record<string, unknown>;
        let title = methodLabel(reductionMethod);

        if (reductionMethod === 'longitude') {
          const side = bodyMeridianSide === 'unknown' ? undefined : bodyMeridianSide;
          const value = solveLongitudeByChronometer({
            observedAltitudeDegrees: ho,
            latitudeDegrees: observer.lat,
            ghaDegrees: data.gha,
            declinationDegrees: data.dec,
            bodyMeridianSide: side,
          });
          rows = rows.concat([
            { label: 'Polar angle (P)', value: formatDegrees(value.polarAngleDegrees) },
            { label: 'Branch solutions', value: String(value.solutions.length) },
            ...value.solutions.map((solution, index) => ({
              label: 'Longitude solution ' + (index + 1),
              value: formatNautical(solution.longitudeDegrees, false) + ' · LHA ' + formatDegrees(solution.lhaDegrees, 3) + ' · ' + solution.branchLabel,
            })),
          ]);
          warnings = warnings.concat(value.warnings.map(item => item.message));
          const selected = value.solutions[0];
          if (selected) {
            const selectedAltAz = getAltAz(data.gha, data.dec, observer.lat, selected.longitudeDegrees);
            diagram = addDiagram(selected.lhaDegrees, selectedAltAz.alt, selected.azimuthDegrees);
          }
          raw = { corrected, bodyData: data, result: value };
        } else if (reductionMethod === 'meridian') {
          const bearing = bodyBearing === 'unknown' ? undefined : bodyBearing;
          const value = calculateMeridianLatitude({
            transit,
            observedAltitudeDegrees: ho,
            declinationDegrees: data.dec,
            bodyBearing: bearing,
            estimatedLatitudeDegrees: observer.lat,
          });
          const meridianDistance = transit === 'upper'
            ? Math.min(altAz.lha, 360 - altAz.lha)
            : Math.abs(180 - altAz.lha);
          if (meridianDistance > 1) {
            warnings.push('Observation is ' + formatDegrees(meridianDistance, 2) + ' from the selected meridian. Consider Ex-Meridian or Intercept reduction.');
          }
          rows = rows.concat([
            { label: 'Transit', value: transit === 'upper' ? 'Upper meridian' : 'Lower meridian' },
            { label: 'LHA from DR', value: formatDegrees(altAz.lha, 3) },
            { label: 'Zenith distance', value: formatDegrees(value.zenithDistanceDegrees) },
            { label: 'Latitude solutions', value: value.solutions.map(item => formatNautical(item.latitudeDegrees, true)).join(' / ') || '—' },
            { label: 'Selected latitude', value: value.selectedLatitudeDegrees === null ? 'Ambiguous' : formatNautical(value.selectedLatitudeDegrees, true) },
          ]);
          warnings = warnings.concat(value.warnings.map(item => item.message));
          diagram = addDiagram(altAz.lha, altAz.alt, altAz.az);
          raw = { corrected, bodyData: data, result: value };
        } else if (reductionMethod === 'exmeridian') {
          const bearing = bodyBearing === 'unknown' ? undefined : bodyBearing;
          const limit = parseOptionalNumber('Ex-meridian limit', exMeridianLimitMinutes, 0, 180);
          const value = calculateExMeridian({
            observedAltitudeDegrees: ho,
            estimatedLatitudeDegrees: observer.lat,
            longitudeDegrees: observer.lon,
            ghaDegrees: data.gha,
            declinationDegrees: data.dec,
            transit,
            bodyBearing: bearing,
            exMeridianLimitMinutes: limit,
          });
          rows = rows.concat([
            { label: 'Transit', value: transit === 'upper' ? 'Upper' : 'Lower' },
            { label: 'LHA', value: formatDegrees(value.lhaDegrees, 3) },
            { label: 'Polar angle', value: formatDegrees(value.polarAngleDegrees, 3) },
            { label: 'True zenith distance', value: formatDegrees(value.trueZenithDistanceDegrees) },
            { label: 'Meridian zenith distance', value: formatDegrees(value.meridianZenithDistanceDegrees) },
            { label: 'Reduction to meridian', value: value.reductionToMeridianMinutes.toFixed(2) + '′' },
            { label: 'Meridian altitude', value: formatDegrees(value.meridianAltitudeDegrees) },
            { label: 'Calculated latitude', value: value.selectedLatitudeDegrees === null ? 'Ambiguous' : formatNautical(value.selectedLatitudeDegrees, true) },
            { label: 'EML', value: value.limitMinutes === null ? 'Not configured' : value.limitMinutes.toFixed(0) + ' min (' + value.limitSource + ')' },
            { label: 'Within EML', value: value.withinLimit === null ? 'Unverified' : value.withinLimit ? 'Yes' : 'No' },
          ]);
          warnings = warnings.concat(value.warnings.map(item => item.message));
          diagram = addDiagram(value.lhaDegrees, altAz.alt, value.azimuthDegrees);
          raw = { corrected, bodyData: data, result: value };
        } else {
          const value = calculateIntercept({
            observedAltitudeDegrees: ho,
            ghaDegrees: data.gha,
            declinationDegrees: data.dec,
            estimatedLatitudeDegrees: observer.lat,
            estimatedLongitudeDegrees: observer.lon,
          });
          rows = rows.concat([
            { label: 'Computed altitude (Hc)', value: formatDegrees(value.computedAltitudeDegrees) },
            { label: 'LHA', value: formatDegrees(value.lhaDegrees, 3) },
            { label: 'True azimuth (Zn)', value: formatDegrees(value.azimuthDegrees) },
            { label: 'Intercept', value: value.interceptNm.toFixed(2) + ' NM' },
            { label: 'Direction', value: value.interceptDirection.toUpperCase() },
            { label: 'Position-line bearing', value: formatDegrees(value.positionLineBearingDegrees) },
            { label: 'Intercept point', value: value.interceptPoint
              ? formatNautical(value.interceptPoint.latitudeDegrees, true) + ' · ' + formatNautical(value.interceptPoint.longitudeDegrees, false)
              : 'Unavailable' },
          ]);
          warnings = warnings.concat(value.warnings.map(item => item.message));
          diagram = addDiagram(value.lhaDegrees, value.computedAltitudeDegrees, value.azimuthDegrees, value.interceptNm, value.interceptDirection);
          raw = { corrected, bodyData: data, result: value };
        }

        setResult({
          mode: 'reduction',
          title,
          dateTime: baseDateTime,
          rows,
          warnings,
          correction: corrected,
          diagram,
          raw,
        });
        return;
      }

      const getTargetHo = () => parseNumber('Target observed altitude (Ho)', targetHoDegrees, 0, 90);
      let title = reverseMethodLabel(reverseMethod);
      let rows: ResultRow[] = commonRows;
      let warnings: string[] = starWarnings;
      let correction: CorrectedSextantAltitude | undefined;
      let diagram: DiagramData | undefined;
      let raw: Record<string, unknown>;

      if (reverseMethod === 'meridian-hs') {
        const latitudeDegrees = meridianLatitudeSource === 'observed'
          ? parseNumber('Observed latitude', meridianObservedLatitudeDegrees, -90, 90)
          : observer.lat;
        const meridianAltitude = calculateMeridianAltitudeFromLatitude({
          latitudeDegrees,
          declinationDegrees: data.dec,
          transit,
        });
        const meridianLha = norm360(data.gha + observer.lon);
        const transitOffsetDegrees = transit === 'upper'
          ? Math.min(meridianLha, 360 - meridianLha)
          : Math.abs(180 - meridianLha);
        const correctionInput = buildCorrectionInput(false) as Omit<CorrectSextantAltitudeInput, 'hsDegrees'>;
        const value = reverseSextantReading({ ...correctionInput, targetHoDegrees: meridianAltitude.altitudeDegrees });
        correction = value.corrected;
        rows = rows.concat([
          { label: 'Latitude used', value: formatNautical(latitudeDegrees, true) },
          { label: 'Latitude source', value: meridianLatitudeSource === 'observed' ? 'Known observed latitude' : 'DR latitude' },
          { label: 'Transit', value: transit === 'upper' ? 'Upper meridian' : 'Lower meridian' },
          { label: 'Declination', value: formatDegrees(data.dec) },
          { label: 'LHA at entered UTC', value: formatDegrees(meridianLha, 3) },
          { label: 'Distance from selected meridian', value: formatDegrees(transitOffsetDegrees, 3) },
          { label: 'Meridian altitude / expected Ho', value: formatDegrees(meridianAltitude.altitudeDegrees) },
          { label: 'Apparent altitude (Ha)', value: formatDegrees(value.corrected.haDegrees) },
          { label: 'Expected sextant altitude (Hs)', value: formatDegrees(value.hsDegrees) },
        ]);
        if (manualCheckValue.trim()) {
          const manualHs = parseNumber('Your calculated Hs', manualCheckValue, 0, 90);
          rows.push({ label: 'Difference from your Hs', value: ((manualHs - value.hsDegrees) * 60).toFixed(2) + '′' });
        }
        warnings = warnings.concat(
          value.corrected.warnings.map(item => item.message),
          ...(transitOffsetDegrees > 0.25 ? ['Entered UTC is more than one minute of time from the selected meridian. Check the meridian-passage time before relying on this result.'] : []),
          ...(correctionConvention === 'uk' ? ['UK correction components are calculated directly; printed total-correction table lookups are not embedded. Verify any required tabular adjustment before relying on the sight.'] : []),
          ...(body === 'venus' || body === 'mars' ? [bodyLabel + ' phase / centre-of-light correction is not applied automatically.'] : []),
        );
        raw = { bodyData: data, latitudeDegrees, meridianAltitude, result: value };
      } else if (reverseMethod === 'expected-altitude') {
        const value = reverseExpectedAltitude({
          ghaDegrees: data.gha,
          declinationDegrees: data.dec,
          latitudeDegrees: observer.lat,
          longitudeDegrees: observer.lon,
        });
        rows = rows.concat([
          { label: 'Computed altitude (Hc)', value: formatDegrees(value.altitudeDegrees) },
          { label: 'LHA', value: formatDegrees(value.lhaDegrees, 3) },
          { label: 'True azimuth', value: formatDegrees(value.azimuthDegrees) },
        ]);
        if (manualCheckValue.trim()) {
          const manualHc = parseNumber('Your calculated Hc', manualCheckValue, 0, 90);
          rows.push({ label: 'Difference from your Hc', value: ((manualHc - value.altitudeDegrees) * 60).toFixed(2) + '′' });
        }
        diagram = addDiagram(value.lhaDegrees, value.altitudeDegrees, value.azimuthDegrees);
        raw = { bodyData: data, result: value };
      } else if (reverseMethod === 'longitude') {
        const value = reverseLongitudeByChronometer({
          observedAltitudeDegrees: getTargetHo(),
          latitudeDegrees: observer.lat,
          ghaDegrees: data.gha,
          declinationDegrees: data.dec,
          bodyMeridianSide: bodyMeridianSide === 'unknown' ? undefined : bodyMeridianSide,
        });
        rows = rows.concat([
          { label: 'Target Ho', value: formatDegrees(getTargetHo()) },
          { label: 'Polar angle', value: formatDegrees(value.polarAngleDegrees) },
          ...value.solutions.map((solution, index) => ({
            label: 'Longitude solution ' + (index + 1),
            value: formatNautical(solution.longitudeDegrees, false) + ' · LHA ' + formatDegrees(solution.lhaDegrees, 3),
          })),
        ]);
        if (manualCheckValue.trim()) {
          const manualLongitude = parseNumber('Your calculated longitude', manualCheckValue, -180, 180);
          value.solutions.forEach((solution, index) => rows.push({
            label: 'Longitude difference · solution ' + (index + 1),
            value: formatDegrees(((manualLongitude - solution.longitudeDegrees + 540) % 360) - 180, 4),
          }));
        }
        warnings = warnings.concat(value.warnings.map(item => item.message));
        const selected = value.solutions[0];
        if (selected) {
          const selectedAltAz = getAltAz(data.gha, data.dec, observer.lat, selected.longitudeDegrees);
          diagram = addDiagram(selected.lhaDegrees, selectedAltAz.alt, selected.azimuthDegrees);
        }
        raw = { bodyData: data, result: value };
      } else if (reverseMethod === 'latitude') {
        const value = reverseLatitudeFromMeridian({
          transit,
          observedAltitudeDegrees: getTargetHo(),
          declinationDegrees: data.dec,
          bodyBearing: bodyBearing === 'unknown' ? undefined : bodyBearing,
          estimatedLatitudeDegrees: observer.lat,
        });
        rows = rows.concat([
          { label: 'Target Ho', value: formatDegrees(getTargetHo()) },
          { label: 'Transit', value: transit },
          { label: 'Latitude solutions', value: value.solutions.map(item => formatNautical(item.latitudeDegrees, true)).join(' / ') || '—' },
          { label: 'Selected latitude', value: value.selectedLatitudeDegrees === null ? 'Ambiguous' : formatNautical(value.selectedLatitudeDegrees, true) },
        ]);
        if (manualCheckValue.trim()) {
          const manualLatitude = parseNumber('Your calculated latitude', manualCheckValue, -90, 90);
          value.solutions.forEach((solution, index) => rows.push({
            label: 'Latitude difference · solution ' + (index + 1),
            value: formatDegrees(manualLatitude - solution.latitudeDegrees, 4),
          }));
        }
        warnings = warnings.concat(value.warnings.map(item => item.message));
        raw = { bodyData: data, result: value };
      } else if (reverseMethod === 'exmeridian') {
        const value = reverseObservedAltitudeFromExMeridian({
          meridianAltitudeDegrees: parseNumber('Meridian altitude', meridianAltitudeDegrees, -90, 90),
          estimatedLatitudeDegrees: observer.lat,
          longitudeDegrees: observer.lon,
          ghaDegrees: data.gha,
          declinationDegrees: data.dec,
          transit,
        });
        const correctionInput = buildCorrectionInput(false) as Omit<CorrectSextantAltitudeInput, 'hsDegrees'>;
        const sextantValue = reverseSextantReading({ ...correctionInput, targetHoDegrees: value.observedAltitudeDegrees });
        correction = sextantValue.corrected;
        rows = rows.concat([
          { label: 'Meridian altitude', value: formatDegrees(parseNumber('Meridian altitude', meridianAltitudeDegrees, -90, 90)) },
          { label: 'LHA', value: formatDegrees(value.lhaDegrees, 3) },
          { label: 'Polar angle', value: formatDegrees(value.polarAngleDegrees, 3) },
          { label: 'Expected observed altitude (Ho)', value: formatDegrees(value.observedAltitudeDegrees) },
          { label: 'Apparent altitude (Ha)', value: formatDegrees(sextantValue.corrected.haDegrees) },
          { label: 'Expected sextant altitude (Hs)', value: formatDegrees(sextantValue.hsDegrees) },
        ]);
        if (manualCheckValue.trim()) {
          const manualHs = parseNumber('Your calculated Hs', manualCheckValue, 0, 90);
          rows.push({ label: 'Difference from your Hs', value: ((manualHs - sextantValue.hsDegrees) * 60).toFixed(2) + '′' });
        }
        warnings = warnings.concat(
          sextantValue.corrected.warnings.map(item => item.message),
          ...(correctionConvention === 'uk' ? ['UK correction components are calculated directly; printed total-correction table lookups are not embedded. Verify any required tabular adjustment before relying on the sight.'] : []),
        );
        raw = { result: value, sextantResult: sextantValue };
      } else {
        throw new RangeError('Unsupported reverse calculation.');
      }

      setResult({
        mode: 'reverse',
        title,
        dateTime: correctedUtc,
        rows,
        warnings,
        correction,
        diagram,
        raw,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Calculation could not be completed.');
    }
  };

  const handleSave = () => {
    if (!result) return;
    try {
      saveCalculation(
        'Sight · ' + result.title,
        'sight',
        result.dateTime,
        { lat: observer.lat, lon: observer.lon, timezone: observer.timezone },
      {
        mode: result.mode,
        body,
        correctionConvention: result.correction ? correctionConvention : undefined,
        starName: body === 'star' ? starName : undefined,
        utcDate,
        utcTime,
        chronometerErrorSeconds,
        hsDegrees,
        indexCorrectionMinutes,
        heightOfEyeMeters,
        pressureHpa,
        temperatureCelsius,
        limb,
        semidiameterMinutes,
        semidiameterSource,
        horizontalParallaxMinutes,
        horizontalParallaxSource,
        refractionMinutes,
        refractionSource,
        starShaOverride,
        starDeclinationOverride,
        bodyMeridianSide,
        transit,
        bodyBearing,
        exMeridianLimitMinutes,
        targetHoDegrees,
        reverseHcDegrees,
        reverseInterceptNm,
        meridianAltitudeDegrees,
        meridianLatitudeSource,
        meridianObservedLatitudeDegrees,
        manualCheckValue,
        timeScanStepMinutes,
        reductionMethod,
        reverseMethod,
      },
        { correctionConvention: result.correction ? correctionConvention : undefined, rows: result.rows, warnings: result.warnings, raw: result.raw, correction: result.correction },
        'Calculated locally in Helm Almanac. Verify against the applicable Nautical Almanac and vessel procedures.',
      );
      setSavedFeedback(true);
      setError(null);
    } catch (saveError) {
      setSavedFeedback(false);
      setError(saveError instanceof Error ? saveError.message : 'Could not save the calculation locally.');
    }
  };

  const updateBody = (value: CelestialChoice) => {
    setBody(value);
    setLimb(value === 'star' ? 'not-applicable' : value === 'venus' || value === 'mars' || value === 'jupiter' || value === 'saturn' ? 'center' : 'lower');
  };

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="sight-calculation-workspace">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[var(--primary-soft)] p-2.5 text-[var(--primary)]"><Calculator className="w-5 h-5"/></div>
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[var(--ink)]" data-testid="sight-calculation-heading">Sight Calculation</h2>
            <p className="text-xs text-[var(--ink-soft)] mt-1">Celestial sight reduction and reverse calculations · local processing</p>
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-mono text-[var(--ink-soft)]">
          DR {formatNautical(observer.lat, true)} · {formatNautical(observer.lon, false)}
        </div>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Calculation mode">
        <button type="button" data-testid="sight-mode-reduction" aria-pressed={mode === 'reduction'} onClick={() => { setMode('reduction'); setResult(null); setError(null); }}
          className={'rounded-lg border px-3 py-2 text-xs font-semibold ' + (mode === 'reduction' ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--ink-soft)]')}>
          Sight reduction
        </button>
        <button type="button" data-testid="sight-mode-reverse" aria-pressed={mode === 'reverse'} onClick={() => { setMode('reverse'); setResult(null); setError(null); }}
          className={'rounded-lg border px-3 py-2 text-xs font-semibold ' + (mode === 'reverse' ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--ink-soft)]')}>
          <ArrowLeftRight className="inline w-3.5 h-3.5 mr-1"/> Reverse calculation
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.08fr)_minmax(300px,0.92fr)] gap-4 items-start">
        <form onSubmit={handleCalculate} className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4 space-y-4">
          {(mode === 'reduction' || ['sextant', 'meridian-hs', 'exmeridian'].includes(reverseMethod)) && (
          <section className="space-y-2 border-b border-[var(--line)] pb-3">
            <h3 className="text-sm font-semibold">Correction convention</h3>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Correction convention">
              <button type="button" data-testid="sight-convention-us" aria-pressed={correctionConvention === 'us'} onClick={() => setCorrectionConvention('us')} className={'rounded-lg border px-3 py-2 text-xs font-semibold ' + (correctionConvention === 'us' ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--ink-soft)]')}>US corrections</button>
              <button type="button" data-testid="sight-convention-uk" aria-pressed={correctionConvention === 'uk'} onClick={() => setCorrectionConvention('uk')} className={'rounded-lg border px-3 py-2 text-xs font-semibold ' + (correctionConvention === 'uk' ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--ink-soft)]')}>UK Total Correction</button>
            </div>
            <p className="text-[10px] leading-relaxed text-[var(--ink-soft)]">{correctionConvention === 'uk' ? 'UK body-specific correction sequence. Main correction is separate from index error and dip; no correction-table data is embedded.' : 'Existing US correction sequence and signs are preserved.'}</p>
          </section>
          )}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Celestial body and time</h3>
              <span className="text-[10px] font-mono text-[var(--ink-soft)]">UTC</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-[var(--ink-soft)]">Body
                <select data-testid="sight-body-select" value={body} onChange={event => updateBody(event.target.value as CelestialChoice)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                  <option value="sun">Sun</option><option value="moon">Moon</option><option value="venus">Venus</option><option value="mars">Mars</option><option value="jupiter">Jupiter</option><option value="saturn">Saturn</option><option value="star">Star</option>
                </select>
              </label>
              {body === 'star' ? (
                <label className="text-xs text-[var(--ink-soft)]">Navigational star
                  <select value={starName} onChange={event => setStarName(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                    {NAV_STARS.map(star => <option key={star.name} value={star.name}>{star.name}</option>)}
                  </select>
                </label>
              ) : (
                <div className="rounded-lg bg-[var(--paper-dim)] px-3 py-2.5">
                  <span className="block text-[10px] text-[var(--ink-soft)]">Position source</span>
                  <span className="text-xs font-medium">{bodyData?.sourceLabel ?? 'Waiting for valid time'}</span>
                </div>
              )}
              {body === 'star' && (
                <div className="col-span-2 grid grid-cols-2 gap-3 rounded-lg bg-[var(--paper-dim)] p-3">
                  <label className="text-xs text-[var(--ink-soft)]">SHA override (°)
                    <input type="number" data-testid="sight-star-sha" min="0" max="360" step="0.0001" value={starShaOverride} onChange={event => setStarShaOverride(event.target.value)} placeholder="Optional Almanac SHA" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Declination override (°)
                    <input type="number" data-testid="sight-star-dec" min="-90" max="90" step="0.0001" value={starDeclinationOverride} onChange={event => setStarDeclinationOverride(event.target.value)} placeholder="Optional Almanac Dec" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <p className="col-span-2 text-[10px] leading-relaxed text-[var(--ink-soft)]">Enter both date-specific SHA and declination from the Nautical Almanac. Leave both blank to use the rounded built-in star catalogue.</p>
                  <p className="col-span-2 text-[10px] font-medium text-[var(--ink-soft)]" aria-live="polite">Data source: {bodyData?.sourceLabel ?? 'Waiting for valid UTC date and time'}</p>
                </div>
              )}
              {needsUtcDate && (
                <label className="text-xs text-[var(--ink-soft)]">Observation date (UTC)
                  <input type="date" value={utcDate} onChange={event => setUtcDate(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                </label>
              )}
              {needsChronometerTime && (
                <>
                  <label className="text-xs text-[var(--ink-soft)]">{mode === 'reverse' && reverseMethod === 'meridian-hs' ? 'Meridian passage time (UTC)' : 'Chronometer time (UTC)'}
                    <input type="time" step="1" value={utcTime} onChange={event => setUtcTime(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)] col-span-2">Chronometer error (seconds)
                    <input type="number" step="0.1" value={chronometerErrorSeconds} onChange={event => setChronometerErrorSeconds(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    <span className="block mt-1 text-[10px]">Positive = fast; the error is subtracted from the chronometer reading.</span>
                  </label>
                  {!(mode === 'reverse' && reverseMethod === 'meridian-hs') && (
                    <button type="button" onClick={() => {
                      const observerUtc = initialUtcFromObserver(observer);
                      setUtcDate(observerUtc.date);
                      setUtcTime(observerUtc.time);
                      setChronometerErrorSeconds('0');
                    }} className="col-span-2 justify-self-start text-xs text-[var(--primary)] underline underline-offset-2">
                      Use observer clock converted to UTC
                    </button>
                  )}
                </>
              )}
            </div>
            {bodyData && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg bg-[var(--paper-dim)] p-3 text-xs">
                <div><span className="block text-[10px] text-[var(--ink-soft)]">GHA</span><strong className="font-mono">{formatDegrees(bodyData.gha, 3)}</strong></div>
                <div><span className="block text-[10px] text-[var(--ink-soft)]">Declination</span><strong className="font-mono">{formatDegrees(bodyData.dec, 3)}</strong></div>
                <div><span className="block text-[10px] text-[var(--ink-soft)]">Corrected UTC</span><strong className="font-mono">{correctedUtc?.slice(11, 19) ?? '—'}</strong></div>
                {bodyData.distanceAu !== undefined && <div><span className="block text-[10px] text-[var(--ink-soft)]">Geocentric distance</span><strong className="font-mono">{bodyData.distanceAu.toFixed(6)} AU</strong></div>}
                {isLimbSight && calculatedSemidiameterMinutes !== undefined && <div><span className="block text-[10px] text-[var(--ink-soft)]">{validSdOverride ? 'SD override' : 'Calculated SD'}</span><strong className="font-mono">{calculatedSemidiameterMinutes.toFixed(2)}′</strong></div>}
                {horizontalParallaxToDisplay !== undefined && <div><span className="block text-[10px] text-[var(--ink-soft)]">{validHpOverride ? 'HP override' : 'Calculated HP'}</span><strong className="font-mono">{horizontalParallaxToDisplay.toFixed(3)}′</strong></div>}
              </div>
            )}
          </section>

          {mode === 'reduction' ? (
            <>
              <section className="space-y-3 border-t border-[var(--line)] pt-3">
                <h3 className="text-sm font-semibold">Reduction method</h3>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['intercept', 'Intercept'],
                    ['longitude', 'Longitude by Chron'],
                    ['meridian', 'Meridian Passage'],
                    ['exmeridian', 'Ex-Meridian'],
                  ] as Array<[ReductionMethod, string]>).map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={reductionMethod === value} onClick={() => setReductionMethod(value)}
                      className={'rounded-lg border px-2.5 py-2.5 text-xs font-medium text-left ' + (reductionMethod === value ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--ink-soft)]')}>
                      {label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-3 border-t border-[var(--line)] pt-3">
                <h3 className="text-sm font-semibold">Sextant observation</h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-[var(--ink-soft)]">Sextant altitude (Hs) °
                    <input type="number" step="0.0001" value={hsDegrees} onChange={event => setHsDegrees(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Index correction (′)
                    <input type="number" step="0.1" value={indexCorrectionMinutes} onChange={event => { setIndexCorrectionMinutes(event.target.value); setDefaultsSaved(false); }} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Height of eye (m)
                    <input type="number" step="0.1" value={heightOfEyeMeters} onChange={event => { setHeightOfEyeMeters(event.target.value); setDefaultsSaved(false); }} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Limb
                    <select value={limb} disabled={body === 'star' || body === 'venus' || body === 'mars' || body === 'jupiter' || body === 'saturn'} onChange={event => setLimb(event.target.value as Limb)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)] disabled:opacity-50">
                      {body === 'star' ? <option value="not-applicable">Not applicable</option> : body === 'venus' || body === 'mars' || body === 'jupiter' || body === 'saturn' ? <option value="center">Centre</option> : <><option value="lower">Lower limb</option><option value="upper">Upper limb</option><option value="center">Centre</option></>}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button type="button" onClick={handleSaveSightDefaults} className="rounded-lg border border-[var(--line)] px-3 py-2 text-[var(--primary)] hover:bg-[var(--paper-dim)]">Save height of eye and index correction as defaults</button>
                  {defaultsSaved && <span role="status" className="text-[var(--ink-soft)]">Saved on this device.</span>}
                </div>
                {(isLimbSight || needsParallaxInput) && (
                  <>
                    <button type="button" data-testid="sight-overrides-toggle" onClick={() => setShowCorrectionOverrides(value => !value)} aria-expanded={showCorrectionOverrides}
                      className="text-xs text-[var(--primary)] underline underline-offset-2">
                      {showCorrectionOverrides ? 'Hide' : 'Show'} SD/HP overrides
                    </button>
                    {showCorrectionOverrides && (
                      <div className="grid grid-cols-2 gap-3 rounded-lg bg-[var(--paper-dim)] p-3">
                        {isLimbSight && (
                          <>
                            <label className="text-xs text-[var(--ink-soft)]">Semidiameter override (′)
                              <input type="number" step="0.01" value={semidiameterMinutes} onChange={event => setSemidiameterMinutes(event.target.value)} placeholder="Automatic value used; enter override" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                            </label>
                            <label className="text-xs text-[var(--ink-soft)]">SD override source
                              <select value={semidiameterSource} onChange={event => setSemidiameterSource(event.target.value as 'nautical-almanac' | 'manual')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                                <option value="manual">Manual</option><option value="nautical-almanac">Nautical Almanac</option>
                              </select>
                            </label>
                          </>
                        )}
                        {needsParallaxInput && (
                          <>
                            <label className="text-xs text-[var(--ink-soft)]">Horizontal parallax override (′)
                              <input type="number" step="0.01" value={horizontalParallaxMinutes} onChange={event => setHorizontalParallaxMinutes(event.target.value)} placeholder="Automatic value used; enter override" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                            </label>
                            <label className="text-xs text-[var(--ink-soft)]">HP override source
                              <select value={horizontalParallaxSource} onChange={event => setHorizontalParallaxSource(event.target.value as 'nautical-almanac' | 'manual')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                                <option value="manual">Manual</option><option value="nautical-almanac">Nautical Almanac</option>
                              </select>
                            </label>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
                <button type="button" data-testid="sight-advanced-toggle" onClick={() => setShowAdvancedCorrections(value => !value)} aria-expanded={showAdvancedCorrections}
                  className="text-xs text-[var(--primary)] underline underline-offset-2">
                  {showAdvancedCorrections ? 'Hide' : 'Show'} atmospheric and tabular corrections
                </button>
                {showAdvancedCorrections && (
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-[var(--paper-dim)] p-3">
                    <label className="text-xs text-[var(--ink-soft)]">Pressure (hPa)
                      <input type="number" step="1" value={pressureHpa} onChange={event => setPressureHpa(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                    <label className="text-xs text-[var(--ink-soft)]">Temperature (°C)
                      <input type="number" step="1" value={temperatureCelsius} onChange={event => setTemperatureCelsius(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                    <label className="text-xs text-[var(--ink-soft)]">Tabular refraction (′)
                      <input type="number" step="0.01" value={refractionMinutes} onChange={event => setRefractionMinutes(event.target.value)} placeholder="Optional negative value" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                    <label className="text-xs text-[var(--ink-soft)]">Refraction source
                      <select value={refractionSource} onChange={event => setRefractionSource(event.target.value as 'nautical-almanac' | 'manual')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                        <option value="nautical-almanac">Nautical Almanac</option><option value="manual">Manual</option>
                      </select>
                    </label>
                  </div>
                )}
              </section>

              {(reductionMethod === 'meridian' || reductionMethod === 'exmeridian') && (
                <section className="grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-3">
                  <label className="text-xs text-[var(--ink-soft)]">Transit
                    <select value={transit} onChange={event => setTransit(event.target.value as MeridianTransit)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="upper">Upper transit</option><option value="lower">Lower transit</option>
                    </select>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Body bearing from zenith
                    <select value={bodyBearing} onChange={event => setBodyBearing(event.target.value as BearingSide)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="unknown">Use DR to resolve</option><option value="north">North</option><option value="south">South</option>
                    </select>
                  </label>
                  {reductionMethod === 'exmeridian' && (
                    <label className="text-xs text-[var(--ink-soft)] col-span-2">Exact EML from Nautical Tables (minutes of time)
                      <input type="number" min="0" max="180" step="1" value={exMeridianLimitMinutes} onChange={event => setExMeridianLimitMinutes(event.target.value)} placeholder="Leave blank for advisory upper-transit rule" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                  )}
                </section>
              )}

              {reductionMethod === 'longitude' && (
                <section className="border-t border-[var(--line)] pt-3">
                  <label className="text-xs text-[var(--ink-soft)]">Body position relative to meridian
                    <select value={bodyMeridianSide} onChange={event => setBodyMeridianSide(event.target.value as MeridianSide)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="unknown">Unknown — show both solutions</option><option value="east">East of meridian</option><option value="west">West of meridian</option>
                    </select>
                  </label>
                </section>
              )}
            </>
          ) : (
            <>
              <section className="space-y-3 border-t border-[var(--line)] pt-3">
                <h3 className="text-sm font-semibold">Select reverse calculation</h3>
                <p className="text-xs text-[var(--ink-soft)]">Choose the sight method or calculation you want to check. Only the required inputs are shown.</p>
                <select data-testid="sight-reverse-method" value={reverseMethod} onChange={event => { setReverseMethod(event.target.value as ReverseMethod); setManualCheckValue(''); }} className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                  <optgroup label="Sight method checks">
                    <option value="meridian-hs">Meridian Passage — expected sextant altitude (Hs) from latitude</option>
                    <option value="longitude">Longitude by Chronometer — find longitude from known Ho</option>
                    <option value="exmeridian">Ex-Meridian — expected Ho from meridian altitude</option>
                    <option value="intercept">Intercept — find Ho from Hc and intercept</option>
                  </optgroup>
                  <optgroup label="Other reverse calculations">
                    <option value="expected-altitude">Calculate Hc from DR position and time</option>
                    <option value="latitude">Find latitude from meridian altitude (Ho)</option>
                    <option value="sextant">Find Hs from known Ho</option>
                    <option value="time">Find observation time from known Ho</option>
                    <option value="meridian">Find meridian passage time</option>
                  </optgroup>
                </select>
              </section>

              {(reverseMethod === 'longitude' || reverseMethod === 'latitude' || reverseMethod === 'time' || reverseMethod === 'sextant') && (
                <label className="block text-xs text-[var(--ink-soft)]">Known corrected observed altitude (Ho) °
                  <input type="number" step="0.0001" value={targetHoDegrees} onChange={event => setTargetHoDegrees(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                </label>
              )}
              {manualCheckLabel && (
                <label className="block text-xs text-[var(--ink-soft)]">My calculated value · optional
                  <input type="number" step="0.0001" value={manualCheckValue} onChange={event => setManualCheckValue(event.target.value)} placeholder={manualCheckLabel} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  <span className="mt-1 block text-[10px]">The result will show the difference from your calculation.</span>
                </label>
              )}
              {reverseMethod === 'intercept' && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-[var(--ink-soft)]">Computed altitude (Hc) °
                    <input type="number" step="0.0001" value={reverseHcDegrees} onChange={event => setReverseHcDegrees(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Signed intercept (NM)
                    <input type="number" step="0.01" value={reverseInterceptNm} onChange={event => setReverseInterceptNm(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                  </label>
                </div>
              )}
              {reverseMethod === 'meridian-hs' && (
                <section className="space-y-3 rounded-lg bg-[var(--paper-dim)] p-3">
                  <h4 className="text-xs font-semibold">Latitude used for the check</h4>
                  <label className="block text-xs text-[var(--ink-soft)]">Latitude source
                    <select data-testid="sight-meridian-latitude-source" value={meridianLatitudeSource} onChange={event => setMeridianLatitudeSource(event.target.value as 'dr' | 'observed')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="dr">Use DR latitude ({formatNautical(observer.lat, true)})</option>
                      <option value="observed">Enter known observed latitude</option>
                    </select>
                  </label>
                  {meridianLatitudeSource === 'observed' && (
                    <label className="block text-xs text-[var(--ink-soft)]">Observed latitude (decimal degrees; N positive, S negative)
                      <input type="number" data-testid="sight-meridian-observed-latitude" min="-90" max="90" step="0.0001" value={meridianObservedLatitudeDegrees} onChange={event => setMeridianObservedLatitudeDegrees(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                  )}
                  <label className="block text-xs text-[var(--ink-soft)]">Transit
                    <select value={transit} onChange={event => setTransit(event.target.value as MeridianTransit)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="upper">Upper meridian</option><option value="lower">Lower meridian</option>
                    </select>
                  </label>
                  <p className="text-[10px] leading-relaxed text-[var(--ink-soft)]">Enter the UTC at meridian passage. The selected latitude and ephemeris declination determine the meridian altitude; the correction convention is then reversed to obtain Hs.</p>
                </section>
              )}
              {reverseMethod === 'exmeridian' && (
                <label className="block text-xs text-[var(--ink-soft)]">Meridian altitude °
                  <input type="number" step="0.0001" value={meridianAltitudeDegrees} onChange={event => setMeridianAltitudeDegrees(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                </label>
              )}
              {(reverseMethod === 'latitude' || reverseMethod === 'exmeridian') && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-[var(--ink-soft)]">Transit
                    <select value={transit} onChange={event => setTransit(event.target.value as MeridianTransit)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="upper">Upper</option><option value="lower">Lower</option>
                    </select>
                  </label>
                  <label className="text-xs text-[var(--ink-soft)]">Body bearing
                    <select value={bodyBearing} onChange={event => setBodyBearing(event.target.value as BearingSide)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                      <option value="unknown">Use DR</option><option value="north">North</option><option value="south">South</option>
                    </select>
                  </label>
                </div>
              )}
              {reverseMethod === 'longitude' && (
                <label className="block text-xs text-[var(--ink-soft)]">Body position relative to meridian
                  <select value={bodyMeridianSide} onChange={event => setBodyMeridianSide(event.target.value as MeridianSide)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                    <option value="unknown">Unknown — show both solutions</option><option value="east">East of meridian</option><option value="west">West of meridian</option>
                  </select>
                </label>
              )}
              {reverseMethod === 'time' && (
                <label className="block text-xs text-[var(--ink-soft)]">Time search interval (minutes)
                  <input type="number" min="1" max="15" step="1" value={timeScanStepMinutes} onChange={event => setTimeScanStepMinutes(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                </label>
              )}
              {['sextant', 'meridian-hs', 'exmeridian'].includes(reverseMethod) && (
                <section className="space-y-3 rounded-lg bg-[var(--paper-dim)] p-3">
                  <p className="text-xs text-[var(--ink-soft)]">{reverseMethod === 'sextant' ? 'Enter the same corrections used in a forward sight. Hs is solved backwards from the Ho you enter.' : 'Enter the same corrections used in a forward sight. The calculated Ho is passed through the correction engine in reverse to derive Hs.'}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs text-[var(--ink-soft)]">Index correction (′)
                      <input type="number" step="0.1" value={indexCorrectionMinutes} onChange={event => setIndexCorrectionMinutes(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                    <label className="text-xs text-[var(--ink-soft)]">Height of eye (m)
                      <input type="number" step="0.1" value={heightOfEyeMeters} onChange={event => setHeightOfEyeMeters(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                    </label>
                    {isSunOrMoon && (
                      <label className="text-xs text-[var(--ink-soft)]">Limb
                        <select value={limb} onChange={event => setLimb(event.target.value as Limb)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                          <option value="lower">Lower limb</option><option value="upper">Upper limb</option><option value="center">Centre</option>
                        </select>
                      </label>
                    )}
                    {(isLimbSight || needsParallaxInput) && (
                      <>
                        <button type="button" data-testid="sight-overrides-toggle" onClick={() => setShowCorrectionOverrides(value => !value)} aria-expanded={showCorrectionOverrides}
                          className="col-span-2 justify-self-start text-xs text-[var(--primary)] underline underline-offset-2">
                          {showCorrectionOverrides ? 'Hide' : 'Show'} SD/HP overrides
                        </button>
                        {showCorrectionOverrides && (
                          <div className="col-span-2 grid grid-cols-2 gap-3">
                            {isLimbSight && (
                              <>
                                <label className="text-xs text-[var(--ink-soft)]">Semidiameter override (′)
                                  <input type="number" step="0.01" value={semidiameterMinutes} onChange={event => setSemidiameterMinutes(event.target.value)} placeholder="Automatic value used; enter override" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                                </label>
                                <label className="text-xs text-[var(--ink-soft)]">SD override source
                                  <select value={semidiameterSource} onChange={event => setSemidiameterSource(event.target.value as 'nautical-almanac' | 'manual')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                                    <option value="manual">Manual</option><option value="nautical-almanac">Nautical Almanac</option>
                                  </select>
                                </label>
                              </>
                            )}
                            {needsParallaxInput && (
                              <>
                                <label className="text-xs text-[var(--ink-soft)]">Horizontal parallax override (′)
                                  <input type="number" step="0.01" value={horizontalParallaxMinutes} onChange={event => setHorizontalParallaxMinutes(event.target.value)} placeholder="Automatic value used; enter override" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                                </label>
                                <label className="text-xs text-[var(--ink-soft)]">HP override source
                                  <select value={horizontalParallaxSource} onChange={event => setHorizontalParallaxSource(event.target.value as 'nautical-almanac' | 'manual')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                                    <option value="manual">Manual</option><option value="nautical-almanac">Nautical Almanac</option>
                                  </select>
                                </label>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                    <button type="button" data-testid="sight-advanced-toggle" onClick={() => setShowAdvancedCorrections(value => !value)} aria-expanded={showAdvancedCorrections}
                      className="col-span-2 justify-self-start text-xs text-[var(--primary)] underline underline-offset-2">
                      {showAdvancedCorrections ? 'Hide' : 'Show'} atmospheric and tabular corrections
                    </button>
                    {showAdvancedCorrections && (
                      <>
                        <label className="text-xs text-[var(--ink-soft)]">Pressure (hPa)
                          <input type="number" step="1" value={pressureHpa} onChange={event => setPressureHpa(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                        </label>
                        <label className="text-xs text-[var(--ink-soft)]">Temperature (°C)
                          <input type="number" step="1" value={temperatureCelsius} onChange={event => setTemperatureCelsius(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                        </label>
                        <label className="text-xs text-[var(--ink-soft)]">Tabular refraction (′)
                          <input type="number" step="0.01" value={refractionMinutes} onChange={event => setRefractionMinutes(event.target.value)} placeholder="Optional negative value" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]"/>
                        </label>
                        <label className="text-xs text-[var(--ink-soft)]">Refraction source
                          <select value={refractionSource} onChange={event => setRefractionSource(event.target.value as 'nautical-almanac' | 'manual')} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2.5 text-sm text-[var(--ink)]">
                            <option value="manual">Manual</option><option value="nautical-almanac">Nautical Almanac</option>
                          </select>
                        </label>
                      </>
                    )}
                  </div>
                </section>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
            <button type="submit" data-testid="sight-calculate" className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white hover:opacity-90">
              <Calculator className="w-4 h-4"/> Calculate {mode === 'reduction' ? 'sight' : 'reverse'}
            </button>
            <button type="button" onClick={() => { setResult(null); setError(null); }} className="rounded-lg border border-[var(--line)] px-3 py-3 text-xs text-[var(--ink-soft)] hover:text-[var(--ink)]">Clear result</button>
          </div>
          {error && <div role="alert" className="rounded-lg border border-[var(--brass)] bg-[var(--paper-dim)] p-3 text-xs text-[var(--ink)]">{error}</div>}
        </form>

        <aside className="space-y-3">
          <section className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2"><Info className="w-4 h-4 text-[var(--primary)]"/><h3 className="text-sm font-semibold">Before calculating</h3></div>
            <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-soft)]">
              <li>Enter chronometer time in UTC. Positive chronometer error means fast and is subtracted.</li>
              <li>Use the vessel DR position shown above. The sight calculator does not obtain a GPS fix.</li>
              <li>Sun semidiameter and solar-system body horizontal parallax are calculated from geocentric distance. Moon HP is calculated from distance; Moon SD uses the selected correction convention. You may enter an almanac or manual override.</li>
              <li>{correctionConvention === 'uk' ? 'UK Moon limb SD is derived from 0.2724 × HP; no separate US lunar augmentation is added.' : 'US Moon limb sights apply geometric semidiameter augmentation from HP. Do not add a separate augmentation a second time.'}</li>
              <li>Automatic refraction uses an approximation at 1010 hPa and 10°C unless you adjust the atmosphere or enter the applicable tabular correction.</li>
              <li>Venus/Mars phase and centre-of-light corrections are not automatic; the result includes a warning for either body.</li>
              <li>Static star SHA and declination are rounded catalogue values, not a date-specific Nautical Almanac.</li>
            </ul>
          </section>
          <section className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4">
            <h3 className="text-sm font-semibold mb-2">Calculation conventions</h3>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div><dt className="text-[var(--ink-soft)]">Latitude</dt><dd className="font-mono">N + / S −</dd></div>
              <div><dt className="text-[var(--ink-soft)]">Longitude</dt><dd className="font-mono">E + / W −</dd></div>
              <div><dt className="text-[var(--ink-soft)]">Intercept</dt><dd className="font-mono">Ho − Hc</dd></div>
              <div><dt className="text-[var(--ink-soft)]">1′ altitude</dt><dd className="font-mono">1 NM</dd></div>
            </dl>
          </section>
        </aside>
      </div>

      {result && (
        <section className="space-y-3" aria-live="polite" data-testid="sight-calculation-result">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[var(--ink-soft)]">{result.mode === 'reduction' ? 'Sight reduction result' : 'Reverse calculation result'}</p>
                <h3 className="text-base font-semibold">{result.title}</h3>
              </div>
              <button type="button" onClick={handleSave} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-2 text-xs text-[var(--ink-soft)] hover:text-[var(--ink)]">
                {savedFeedback ? <Check className="w-3.5 h-3.5 text-[var(--primary)]"/> : <Save className="w-3.5 h-3.5"/>}
                {savedFeedback ? 'Saved locally' : 'Save calculation'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {result.rows.map((row, index) => (
                <div key={row.label + index} className="flex flex-col gap-1 rounded-lg bg-[var(--paper-dim)] px-3 py-2.5">
                  <span className="text-[10px] text-[var(--ink-soft)]">{row.label}</span>
                  <strong className="text-sm font-mono break-words">{row.value}</strong>
                </div>
              ))}
            </div>
            {result.warnings.length > 0 && (
              <div className="mt-3 space-y-2">
                {result.warnings.map((warning, index) => (
                  <div key={warning + index} className="flex items-start gap-2 rounded-lg border border-[var(--brass)] bg-[var(--paper-dim)] p-2.5 text-xs leading-relaxed">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--brass)] mt-0.5"/>
                    <span>{warning}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {result.correction && (
            <section className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4">
              <button type="button" onClick={() => setShowWorksheet(value => !value)} aria-expanded={showWorksheet} className="flex w-full items-center justify-between gap-2 text-left">
                <span className="text-sm font-semibold">Altitude correction worksheet</span>
                <span className="text-xs text-[var(--primary)]">{showWorksheet ? 'Hide' : 'Show'} working</span>
              </button>
              {showWorksheet && (
                <>
                  <div className="grid grid-cols-3 gap-2 mt-3 mb-3 text-xs">
                    <div className="rounded-lg bg-[var(--paper-dim)] p-2"><span className="block text-[10px] text-[var(--ink-soft)]">Hs</span><strong className="font-mono">{formatDegrees(result.correction.hsDegrees)}</strong></div>
                    <div className="rounded-lg bg-[var(--paper-dim)] p-2"><span className="block text-[10px] text-[var(--ink-soft)]">Ha</span><strong className="font-mono">{formatDegrees(result.correction.haDegrees)}</strong></div>
                    <div className="rounded-lg bg-[var(--paper-dim)] p-2"><span className="block text-[10px] text-[var(--ink-soft)]">Ho</span><strong className="font-mono">{formatDegrees(result.correction.hoDegrees)}</strong></div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead><tr className="border-b border-[var(--line)] text-left text-[var(--ink-soft)]"><th className="py-2 pr-2">Correction</th><th className="py-2 pr-2 text-right">Minutes</th><th className="py-2 text-right">Source</th></tr></thead>
                      <tbody>
                        {result.correction.corrections.map((entry, index) => (
                          <tr key={entry.kind + index} className="border-b border-[var(--line)]/70">
                            <td className="py-2 pr-2">{entry.label}</td>
                            <td className="py-2 pr-2 text-right font-mono">{entry.valueMinutes >= 0 ? '+' : ''}{entry.valueMinutes.toFixed(3)}′</td>
                            <td className="py-2 text-right text-[var(--ink-soft)]">{entry.source}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>{correctionConvention === 'uk' && <tr><th className="py-2 text-left">UK Total Correction (Ha → Ho)</th><th className="py-2 text-right font-mono">{result.correction.mainCorrectionMinutes.toFixed(3)}′</th><th/></tr>}<tr><th className="py-2 text-left">Net correction (Hs → Ho)</th><th className="py-2 text-right font-mono">{result.correction.totalCorrectionMinutes.toFixed(3)}′</th><th/></tr></tfoot>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {result.diagram && (
            <SightPZXDiagram {...result.diagram}/>
          )}
        </section>
      )}
    </div>
  );
};

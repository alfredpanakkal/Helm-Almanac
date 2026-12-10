import React, { useState } from 'react';

type Direction = 'N' | 'S' | 'E' | 'W';

interface SharedProps {
  latitude: number;
  declination: number;
  observedBearing: number;
  variation: number;
  variationDirection: 'E' | 'W';
  compassError: string;
  deviation: string;
}

interface AmplitudeDetailsProps extends SharedProps {
  event: 'rising' | 'setting';
  trueAmplitude: number;
  trueAzimuth: number;
}

interface AzimuthDetailsProps extends SharedProps {
  gha: number;
  longitude: number;
  lha: number;
  trueAzimuth: number;
}

const fmt = (value: number, places = 7) => Number.isFinite(value) ? value.toFixed(places) : '—';
const signed = (value: number, places = 1) => `${Math.abs(value).toFixed(places)}° ${value >= 0 ? 'E' : 'W'}`;
const dms = (value: number) => {
  const abs = Math.abs(value);
  return `${Math.floor(abs)}° ${((abs - Math.floor(abs)) * 60).toFixed(1)}′ ${value >= 0 ? 'N' : 'S'}`;
};
const bearingName = (prefix: 'N' | 'S', angle: number, suffix: 'E' | 'W') => {
  if (prefix === 'N' && suffix === 'E') return angle;
  if (prefix === 'S' && suffix === 'E') return 180 - angle;
  if (prefix === 'S' && suffix === 'W') return 180 + angle;
  return 360 - angle;
};

const DetailStep: React.FC<{ title: string; formula?: string; substitution?: string; result?: string }> = ({ title, formula, substitution, result }) => (
  <div className="border-b border-[var(--line)] py-2.5 last:border-0 space-y-1">
    <div className="font-semibold text-[var(--ink)]">{title}</div>
    {formula && <div className="text-[var(--ink-soft)]">{formula}</div>}
    {substitution && <div className="text-[var(--ink-soft)] break-words">{substitution}</div>}
    {result && <div className="font-semibold text-[var(--ink)] break-words">{result}</div>}
  </div>
);

const DetailToggle: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-t border-[var(--line)] pt-3 mt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="text-[11px] font-semibold text-[var(--brass)] underline underline-offset-2 cursor-pointer">
        {open ? 'Hide detailed calculations' : 'Show detailed calculations'}
      </button>
      {open && <div className="mt-3 rounded-lg border border-[var(--line)] bg-[var(--card)] p-3 text-[11px] leading-relaxed font-mono space-y-1">{children}</div>}
    </section>
  );
};

export const AmplitudeCalculationDetails: React.FC<AmplitudeDetailsProps> = (props) => {
  const { latitude, declination, observedBearing, variation, variationDirection, compassError, deviation, event, trueAmplitude, trueAzimuth } = props;
  const sinDec = Math.sin(declination * Math.PI / 180);
  const cosLat = Math.cos(latitude * Math.PI / 180);
  const sinAmp = sinDec / cosLat;
  const calcAmp = Math.asin(Math.max(-1, Math.min(1, sinAmp))) * 180 / Math.PI;
  const ampDirection = event === 'rising' ? 'E' : 'W';
  const ampName = `${ampDirection} ${Math.abs(trueAmplitude).toFixed(1)}° ${declination >= 0 ? 'N' : 'S'}`;
  const signedVar = variation * (variationDirection === 'E' ? 1 : -1);
  const errorValue = Number.parseFloat(compassError);
  const deviationValue = Number.parseFloat(deviation);
  return (
    <DetailToggle>
      <div className="font-sans text-[var(--ink-soft)] mb-2">Scientific-calculator working based on the book's amplitude formula. This calculator starts with declination and the observed bearing; it does not calculate sunrise/sunset time or chronometer corrections.</div>
      <DetailStep title="1. Record the DR latitude and declination" substitution={`DR latitude = ${dms(latitude)} · Declination = ${dms(declination)}`} />
      <DetailStep title="2. Calculate the sine of amplitude" formula="Sin Amp = Sin dec × Sec lat = Sin dec / Cos lat" substitution={`Sin Amp = Sin(${Math.abs(declination).toFixed(4)}°) / Cos(${Math.abs(latitude).toFixed(4)}°)`} result={`Sin Amp = ${fmt(Math.abs(sinAmp))}`} />
      <DetailStep title="3. Obtain the amplitude" formula="Amp = Sin⁻¹(Sin Amp)" substitution={`Amp = Sin⁻¹(${fmt(Math.abs(sinAmp))})`} result={`True amplitude = ${Math.abs(calcAmp).toFixed(1)}°`} />
      <DetailStep title="4. Name the amplitude" substitution={`Prefix: ${event === 'rising' ? 'E (rising)' : 'W (setting)'} · Suffix: ${declination >= 0 ? 'N (declination)' : 'S (declination)'}`} result={`True amplitude = ${ampName}`} />
      <DetailStep title="5. Convert amplitude to true azimuth" substitution={`True azimuth = ${trueAzimuth.toFixed(1)}° (T)`} />
      <DetailStep title="6. Calculate compass error" formula="Compass error = True azimuth − Compass azimuth (shortest signed difference)" substitution={`True azimuth = ${trueAzimuth.toFixed(1)}° · Compass azimuth = ${observedBearing.toFixed(1)}°`} result={`Compass error = ${compassError}`} />
      <DetailStep title="7. Calculate deviation" formula="Deviation = Compass error − signed variation" substitution={`Variation = ${Math.abs(signedVar).toFixed(1)}° ${variationDirection} · Compass error = ${compassError}`} result={`Deviation = ${deviation}`} />
      <div className="font-sans text-[10px] text-[var(--ink-soft)] pt-2">At latitude 00°00′, amplitude equals declination in magnitude. Name it using the same rising/setting prefix and declination suffix. The book's worked amplitude example uses Nautical Tables; the calculator steps here expand its stated formula.</div>
    </DetailToggle>
  );
};

export const AzimuthCalculationDetails: React.FC<AzimuthDetailsProps> = (props) => {
  const { latitude, declination, observedBearing, variation, variationDirection, compassError, deviation, gha, longitude, lha, trueAzimuth } = props;
  const p = lha > 180 ? 360 - lha : lha;
  const latRad = latitude * Math.PI / 180;
  const decRad = declination * Math.PI / 180;
  const pRad = p * Math.PI / 180;
  const tanLat = Math.tan(latRad);
  const tanP = Math.tan(pRad);
  const sinP = Math.sin(pRad);
  const tanDec = Math.tan(decRad);
  const rawA = tanLat / tanP;
  const rawB = tanDec / sinP;
  const aMagnitude = Math.abs(rawA);
  const bMagnitude = Math.abs(rawB);
  const aName: Direction = (lha < 90 || lha > 270) ? (latitude >= 0 ? 'S' : 'N') : (latitude >= 0 ? 'N' : 'S');
  const bName: Direction = declination >= 0 ? 'N' : 'S';
  const cName: Direction = aName === bName ? aName : (aMagnitude >= bMagnitude ? aName : bName);
  const cMagnitude = aName === bName ? aMagnitude + bMagnitude : Math.abs(aMagnitude - bMagnitude);
  const signedC = cName === 'N' ? cMagnitude : -cMagnitude;
  const tanAz = 1 / (signedC * Math.cos(latRad));
  const azAngle = Math.atan(Math.abs(tanAz)) * 180 / Math.PI;
  const azSuffix: 'E' | 'W' = lha > 180 ? 'E' : 'W';
  const calculatedBearing = bearingName(cName as 'N' | 'S', azAngle, azSuffix);
  const signedVar = variation * (variationDirection === 'E' ? 1 : -1);
  return (
    <DetailToggle>
      <div className="font-sans text-[var(--ink-soft)] mb-2">Scientific-calculator working from the book's Azimuth formula. GHA and declination are treated as the supplied Almanac values; chronometer and Almanac interpolation are not part of this form.</div>
      <DetailStep title="1. Calculate local hour angle" formula="LHA = GHA + longitude East / GHA − longitude West; reduce to 000°–360°" substitution={`GHA = ${gha.toFixed(1)}° · Longitude = ${Math.abs(longitude).toFixed(4)}° ${longitude >= 0 ? 'E' : 'W'}`} result={`LHA = ${lha.toFixed(1)}°`} />
      <DetailStep title="2. Obtain P" formula="If LHA is 000°–180°, P = LHA. If LHA is 180°–360°, P = 360° − LHA." substitution={`P = ${lha > 180 ? `360° − ${lha.toFixed(4)}°` : lha.toFixed(4) + '°'}`} result={`P = ${p.toFixed(4)}°`} />
      <DetailStep title="3. Calculate A" formula="A = Tan lat / Tan P" substitution={`A = Tan(${Math.abs(latitude).toFixed(4)}°) / Tan(${p.toFixed(4)}°)`} result={`A = ${fmt(aMagnitude)} ${aName}`} />
      <DetailStep title="4. Calculate B" formula="B = Tan dec / Sin P" substitution={`B = Tan(${Math.abs(declination).toFixed(4)}°) / Sin(${p.toFixed(4)}°)`} result={`B = ${fmt(bMagnitude)} ${bName}`} />
      <DetailStep title="5. Calculate C" formula="If A and B have the same name, add. If contrary, subtract and retain the name of the larger." substitution={`C = ${aName === bName ? fmt(aMagnitude) + ' + ' + fmt(bMagnitude) : fmt(Math.max(aMagnitude, bMagnitude)) + ' − ' + fmt(Math.min(aMagnitude, bMagnitude))}`} result={`C = ${fmt(cMagnitude)} ${cName}`} />
      <DetailStep title="6. Calculate azimuth" formula="Tan Az = 1 / (C × Cos lat)" substitution={`Tan Az = 1 / (${fmt(cMagnitude)} × Cos(${Math.abs(latitude).toFixed(4)}°))`} result={`Tan Az = ${fmt(Math.abs(tanAz))} · Az = ${azAngle.toFixed(1)}°`} />
      <DetailStep title="7. Name and convert the azimuth" substitution={`Prefix follows C (${cName}); suffix follows LHA (${azSuffix}).`} result={`True azimuth = ${calculatedBearing.toFixed(1)}° (T) · Existing calculator result = ${trueAzimuth.toFixed(1)}° (T)`} />
      <DetailStep title="8. Calculate compass error" formula="Compass error = True azimuth − Compass azimuth (shortest signed difference)" substitution={`True azimuth = ${trueAzimuth.toFixed(1)}° · Compass azimuth = ${observedBearing.toFixed(1)}°`} result={`Compass error = ${compassError}`} />
      <DetailStep title="9. Calculate deviation" formula="Deviation = Compass error − signed variation" substitution={`Variation = ${variation.toFixed(1)}° ${variationDirection} · Signed variation = ${signedVar.toFixed(1)}°`} result={`Deviation = ${deviation}`} />
      <div className="font-sans text-[10px] text-[var(--ink-soft)] pt-2">A's naming follows the LHA ranges in the book. When P exceeds 90°, the negative sign in A is ignored and its name is changed. Verify the named quadrant against the Nautical Tables convention before relying on the result.</div>
    </DetailToggle>
  );
};

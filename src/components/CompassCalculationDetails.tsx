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


const PZXDiagram: React.FC<{ latitude: number; declination: number; zenithDistance: number; pAngle: number; azimuth: number; mode: 'azimuth' | 'amplitude' }> = ({ latitude, declination, zenithDistance, pAngle, azimuth, mode }) => (
  <div className="my-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 font-sans">
    <div className="text-[10px] font-semibold tracking-wide text-[var(--ink-soft)] mb-2">PZX SPHERICAL TRIANGLE · {mode === 'amplitude' ? 'SUN AT THE HORIZON' : 'AZIMUTH OBSERVATION'}</div>
    <svg viewBox="0 0 320 224" role="img" aria-label={`Schematic PZX triangle: polar distance ${(90 - declination).toFixed(1)} degrees, co-latitude ${(90 - Math.abs(latitude)).toFixed(1)} degrees, zenith distance ${zenithDistance.toFixed(1)} degrees`} className="w-full h-auto">
      <path d="M160 24 L48 190 L272 190 Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M160 24 L160 190" stroke="currentColor" strokeDasharray="3 4" opacity=".25" />
      <path d="M160 24 Q176 43 177 58" fill="none" stroke="var(--brass)" strokeWidth="2"/>
      <path d="M48 190 Q68 169 85 173" fill="none" stroke="var(--brass)" strokeWidth="2"/>
      <path d="M272 190 Q252 169 235 173" fill="none" stroke="var(--brass)" strokeWidth="2"/>
      <circle cx="160" cy="24" r="3.5" fill="var(--brass)"/>
      <circle cx="48" cy="190" r="3.5" fill="var(--brass)"/>
      <circle cx="272" cy="190" r="3.5" fill="var(--brass)"/>
      <g fill="currentColor" fontSize="11" fontWeight="700">
        <text x="160" y="13" textAnchor="middle">P · Elevated pole</text>
        <text x="36" y="207" textAnchor="middle">Z · Zenith</text>
        <text x="284" y="207" textAnchor="middle">X · Sun</text>
      </g>
      <g fill="var(--ink-soft)" fontSize="9">
        <text x="82" y="92" textAnchor="middle">PZ · {(90 - Math.abs(latitude)).toFixed(1)}°</text>
        <text x="238" y="92" textAnchor="middle">PX · {(90 - declination * (latitude >= 0 ? 1 : -1)).toFixed(1)}°</text>
        <text x="160" y="207" textAnchor="middle">ZX · {zenithDistance.toFixed(1)}°</text>
        <text x="184" y="48">P = {pAngle.toFixed(1)}°</text>
        <text x="63" y="166">Z angle</text>
        <text x="258" y="166">X angle</text>
      </g>
    </svg>
    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-[var(--ink-soft)]">
      <span>Latitude: <strong className="text-[var(--ink)]">{Math.abs(latitude).toFixed(1)}° {latitude >= 0 ? 'N' : 'S'}</strong></span>
      <span>Declination: <strong className="text-[var(--ink)]">{Math.abs(declination).toFixed(1)}° {declination >= 0 ? 'N' : 'S'}</strong></span>
      <span>Polar distance: <strong className="text-[var(--ink)]">{(90 - declination * (latitude >= 0 ? 1 : -1)).toFixed(1)}°</strong></span>
      <span>Co-latitude: <strong className="text-[var(--ink)]">{(90 - Math.abs(latitude)).toFixed(1)}°</strong></span>
      <span>Zenith distance: <strong className="text-[var(--ink)]">{zenithDistance.toFixed(1)}°</strong></span>
      <span>True azimuth: <strong className="text-[var(--ink)]">{azimuth.toFixed(1)}° T</strong></span>
    </div>
    <p className="mt-2 text-[9px] text-[var(--ink-soft)]">Schematic, not to scale. Side values are calculated from the entered position and observation; the drawing is a teaching aid, not a plotting chart.</p>
  </div>
);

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
  return (
    <DetailToggle>
      <div className="font-sans text-[var(--ink-soft)] mb-2">Scientific-calculator working based on the book's amplitude formula. This calculator starts with declination and the observed bearing; it does not calculate sunrise/sunset time or chronometer corrections.</div>
      <DetailStep title="1. Record the DR latitude and declination" substitution={`DR latitude = ${dms(latitude)} · Declination = ${dms(declination)}`} />
      <PZXDiagram latitude={latitude} declination={declination} zenithDistance={90} pAngle={Math.acos(Math.max(-1, Math.min(1, -Math.tan(latitude * Math.PI / 180) * Math.tan(declination * Math.PI / 180)))) * 180 / Math.PI} azimuth={trueAzimuth} mode="amplitude" />
      <DetailStep title="2. Calculate the sine of amplitude" formula="Sin Amp = Sin dec × Sec lat = Sin dec / Cos lat" substitution={`Sin Amp = Sin(${Math.abs(declination).toFixed(4)}°) / Cos(${Math.abs(latitude).toFixed(4)}°)`} result={`Sin Amp = ${fmt(Math.abs(sinAmp))}`} />
      <DetailStep title="3. Obtain the amplitude" formula="Amp = Sin⁻¹(Sin Amp)" substitution={`Amp = Sin⁻¹(${fmt(Math.abs(sinAmp))})`} result={`True amplitude = ${Math.abs(calcAmp).toFixed(1)}°`} />
      <DetailStep title="4. Name the amplitude" substitution={`Prefix: ${event === 'rising' ? 'E (rising)' : 'W (setting)'} · Suffix: ${declination >= 0 ? 'N (declination)' : 'S (declination)'}`} result={`True amplitude = ${ampName}`} />
      <DetailStep title="5. Convert amplitude to true azimuth" substitution={`True azimuth = ${trueAzimuth.toFixed(1)}° (T)`} />
      <DetailStep title="6. Calculate compass error" formula="Compass error = True azimuth − Compass azimuth (shortest signed difference)" substitution={`True azimuth = ${trueAzimuth.toFixed(1)}° · Compass azimuth = ${observedBearing.toFixed(1)}°`} result={`Compass error = ${compassError}`} />
      <DetailStep title="7. Calculate deviation" formula="Deviation = Compass error − signed variation" substitution={`Variation = ${Math.abs(signedVar).toFixed(1)}° ${variationDirection} · Compass error = ${compassError}`} result={`Deviation = ${deviation}`} />
      <div className="font-sans text-[10px] text-[var(--ink-soft)] pt-3 space-y-2">
        <strong>Remarks (Practical Navigation, Chapter 14)</strong>
        <p>(1) LMT of sunrise or sunset from the Almanac needs only be interpolated and taken in whole minutes of time.</p>
        <p>(2) When entering Nautical Tables for true amplitude, great care must be taken during interpolation to ensure accurate results.</p>
        <p>(3) The prefix of true amplitude is E if the body is rising and W if the body is setting. Its suffix is the same as that of declination.</p>
        <p>(4) Amp E20°N means: Sun's bearing is 20° to N of E — 070°(T). Similarly, true amplitude E10°S = true bearing 100°; W15°N = true bearing 285°; W9.5°S = true bearing 260.5°.</p>
        <p>(5) Sometimes the time of observation of the amplitude is given in the problem. Then the given time should be used for calculation. It is, however, necessary to remove any ambiguity of chron time as explained in Chapter 12.</p>
        <p>(6) If the latitude is 00°00′, the value of the amplitude is equal to the value of the declination. Naming of the amplitude is done as usual.</p>
        <p>(7) Amplitude can also be worked out by the formula: Sin amp = Sin dec × Sec lat.</p>
        <p className="pt-1">This panel expands the scientific-calculator formula. The book's worked amplitude example uses Nautical Tables. This form does not collect sunrise/sunset Almanac time or chronometer correction, so those time-reduction steps are not calculated here.</p>
      </div>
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
      <PZXDiagram latitude={latitude} declination={declination} zenithDistance={Math.acos(Math.max(-1, Math.min(1, Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(pRad)))) * 180 / Math.PI} pAngle={p} azimuth={trueAzimuth} mode="azimuth" />
      <DetailStep title="2. Obtain P" formula="If LHA is 000°–180°, P = LHA. If LHA is 180°–360°, P = 360° − LHA." substitution={`P = ${lha > 180 ? `360° − ${lha.toFixed(4)}°` : lha.toFixed(4) + '°'}`} result={`P = ${p.toFixed(4)}°`} />
      <DetailStep title="3. Calculate A" formula="A = Tan lat / Tan P" substitution={`A = Tan(${Math.abs(latitude).toFixed(4)}°) / Tan(${p.toFixed(4)}°)`} result={`A = ${fmt(aMagnitude)} ${aName}`} />
      <DetailStep title="4. Calculate B" formula="B = Tan dec / Sin P" substitution={`B = Tan(${Math.abs(declination).toFixed(4)}°) / Sin(${p.toFixed(4)}°)`} result={`B = ${fmt(bMagnitude)} ${bName}`} />
      <DetailStep title="5. Calculate C" formula="If A and B have the same name, add. If contrary, subtract and retain the name of the larger." substitution={`C = ${aName === bName ? fmt(aMagnitude) + ' + ' + fmt(bMagnitude) : fmt(Math.max(aMagnitude, bMagnitude)) + ' − ' + fmt(Math.min(aMagnitude, bMagnitude))}`} result={`C = ${fmt(cMagnitude)} ${cName}`} />
      <DetailStep title="6. Calculate azimuth" formula="Tan Az = 1 / (C × Cos lat)" substitution={`Tan Az = 1 / (${fmt(cMagnitude)} × Cos(${Math.abs(latitude).toFixed(4)}°))`} result={`Tan Az = ${fmt(Math.abs(tanAz))} · Az = ${azAngle.toFixed(1)}°`} />
      <DetailStep title="7. Name and convert the azimuth" substitution={`Prefix follows C (${cName}); suffix follows LHA (${azSuffix}).`} result={`True azimuth = ${calculatedBearing.toFixed(1)}° (T) · Existing calculator result = ${trueAzimuth.toFixed(1)}° (T)`} />
      <DetailStep title="8. Calculate compass error" formula="Compass error = True azimuth − Compass azimuth (shortest signed difference)" substitution={`True azimuth = ${trueAzimuth.toFixed(1)}° · Compass azimuth = ${observedBearing.toFixed(1)}°`} result={`Compass error = ${compassError}`} />
      <DetailStep title="9. Calculate deviation" formula="Deviation = Compass error − signed variation" substitution={`Variation = ${variation.toFixed(1)}° ${variationDirection} · Signed variation = ${signedVar.toFixed(1)}°`} result={`Deviation = ${deviation}`} />
      <div className="font-sans text-[10px] text-[var(--ink-soft)] pt-3 space-y-2">
        <strong>Remarks (Practical Navigation, Chapter 14)</strong>
        <p>(1) The actual procedure of entering ABC Tables is not explained here as this is done in the Nautical Tables themselves.</p>
        <p>(2) Whilst using Norie's Tables: A is normally named opposite to latitude (i.e. when LHA is between 270° and 090°) and the same as latitude in unusual cases (i.e. when LHA is between 090° and 270°). B is named the same as declination. For naming C: if A and B are of the same name, add and retain name; if of contrary names, subtract and retain name of larger one. The azimuth prefix N or S is the name of C, whereas the suffix E or W depends on the value of LHA. If LHA is between 0° and 180°, the body lies to the West; if it is between 180° and 360°, the body lies to the East.</p>
        <p>(3) When the latitude is 00°00′, it may be named N or S.</p>
        <p>(4) The calculation of deviation is a matter of elementary chart-work. Variation is added or subtracted to compass error according to its direction; use the signed relationship shown in the result.</p>
        <p>When P is greater than 90°, the minus sign obtained for A is to be ignored as it is taken care of by changing the name of A.</p>
        <p>This form uses the GHA and declination entered above. It does not calculate chronometer correction or Almanac interpolation.</p>
      </div>
    </DetailToggle>
  );
};

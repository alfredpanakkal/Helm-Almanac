import { Star, AlmanacResults } from '../types';

// Standard conversion constants
export const PI = Math.PI;
export const RAD = PI / 180;
export const DEG = 180 / PI;

export function toRad(d: number): number { return d * RAD; }
export function toDeg(r: number): number { return r * DEG; }
export function norm360(d: number): number { return ((d % 360) + 360) % 360; }

// Convert decimal hour to HH:MM format
export function formatTime(decimalHour: number): string {
  if (isNaN(decimalHour) || decimalHour < 0 || decimalHour >= 24) return "—";
  const h = Math.floor(decimalHour);
  const m = Math.floor((decimalHour - h) * 60);
  return `${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}`;
}

// Convert DMS values to Decimal Degrees
export function dmsToDeg(d: number, m: number, s: number, sign: number): number {
  return sign * (Math.abs(d) + Math.abs(m) / 60 + Math.abs(s) / 3600);
}

// Convert Decimal Degrees to DMS structure
export function degToDMS(v: number): { d: number; m: number; s: number; sign: number } {
  const sign = v < 0 ? -1 : 1;
  const av = Math.abs(v);
  const d = Math.floor(av);
  const m = Math.floor((av - d) * 60);
  const s = ((av - d) * 60 - m) * 60;
  return { d, m, s, sign };
}

// Format Decimal Degrees as standard nautical notation (e.g. 10° 04.2′ N)
export function formatNautical(v: number, isLat: boolean): string {
  const { d, m, s, sign } = degToDMS(v);
  const decimalMinutes = m + s / 60;
  let direction = "";
  if (isLat) {
    direction = sign >= 0 ? "N" : "S";
  } else {
    direction = sign >= 0 ? "E" : "W";
  }
  return `${d}° ${decimalMinutes.toFixed(1)}′ ${direction}`;
}

// Standard Julian Date calculation from Calendar UTC
export function getJulianDate(dateStr: string, timeStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, min, sec] = timeStr.split(':').map(Number);

  let Y = year;
  let M = month;
  if (M <= 2) {
    Y -= 1;
    M += 12;
  }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const JD = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + day + B - 1524.5 + (hour + min / 60 + (sec || 0) / 3600) / 24;
  return JD;
}

// GHA of Aries (Sidereal Time)
export function getGHAAries(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  // GMST in degrees
  let gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + T * T * (0.000387933 - T / 38710000);
  return norm360(gmst);
}

// High Fidelity Solar Coordinates
export function getSunCoordinates(jd: number): { gha: number; dec: number; eqOfTime: number } {
  const T = (jd - 2451545.0) / 36525.0;
  let L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  let M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  L0 = norm360(L0);
  M = norm360(M);

  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(toRad(M))
    + (0.019993 - 0.000101 * T) * Math.sin(toRad(2 * M))
    + 0.002893 * Math.sin(toRad(3 * M));

  const sunTrueLong = L0 + C;
  const eps = 23.439291 - 0.013004167 * T;

  const lambda = toRad(sunTrueLong);
  const obliquity = toRad(eps);

  const dec = toDeg(Math.asin(Math.sin(obliquity) * Math.sin(lambda)));
  let ra = toDeg(Math.atan2(Math.cos(obliquity) * Math.sin(lambda), Math.cos(lambda)));
  ra = norm360(ra);

  const gmst = getGHAAries(jd);
  const gha = norm360(gmst - ra);

  // Equation of Time in minutes (difference between mean and apparent solar times)
  let eqOfTime = 4 * (L0 - C - ra);
  if (eqOfTime > 20) eqOfTime -= 1440;
  if (eqOfTime < -20) eqOfTime += 1440;

  return { gha, dec, eqOfTime };
}

// Lunar Perturbation and Phase Coordinates
export function getMoonCoordinates(jd: number): { gha: number; dec: number; phase: string; phasePct: number; mag: number } {
  const T = (jd - 2451545.0) / 36525.0;
  let L_prime = 218.3164477 + 481267.88123421 * T;
  let D = 297.8501921 + 445267.1114034 * T;
  let M_prime = 134.9633964 + 477198.8675055 * T;
  let M = 357.5291092 + 35999.0502909 * T;
  let F = 93.272095 + 483202.0175384 * T;

  L_prime = norm360(L_prime);
  D = norm360(D);
  M_prime = norm360(M_prime);
  M = norm360(M);
  F = norm360(F);

  const longTerm = L_prime
    + 6.289 * Math.sin(toRad(M_prime))
    - 1.274 * Math.sin(toRad(M_prime - 2 * D))
    + 0.658 * Math.sin(toRad(2 * D))
    + 0.214 * Math.sin(toRad(2 * M_prime))
    - 0.186 * Math.sin(toRad(M))
    - 0.114 * Math.sin(toRad(2 * F));

  const latTerm = 5.128 * Math.sin(toRad(F))
    + 0.280 * Math.sin(toRad(M_prime + F))
    + 0.277 * Math.sin(toRad(M_prime - F))
    - 0.173 * Math.sin(toRad(F - 2 * D));

  const eps = 23.439291 - 0.013 * T;
  const lambda = toRad(longTerm);
  const beta = toRad(latTerm);
  const obliquity = toRad(eps);

  const sinDec = Math.sin(beta) * Math.cos(obliquity) + Math.cos(beta) * Math.sin(obliquity) * Math.sin(lambda);
  const dec = toDeg(Math.asin(sinDec));

  const y = Math.sin(lambda) * Math.cos(obliquity) - Math.tan(beta) * Math.sin(obliquity);
  const x = Math.cos(lambda);
  let ra = toDeg(Math.atan2(y, x));
  ra = norm360(ra);

  const gmst = getGHAAries(jd);
  const gha = norm360(gmst - ra);

  const phasePct = (1 - Math.cos(toRad(D))) / 2 * 100;

  let phase = "New Moon";
  if (D >= 0 && D < 22.5) phase = "New Moon";
  else if (D >= 22.5 && D < 90) phase = "Waxing Crescent";
  else if (D >= 90 && D < 112.5) phase = "First Quarter";
  else if (D >= 112.5 && D < 180) phase = "Waxing Gibbous";
  else if (D >= 180 && D < 202.5) phase = "Full Moon";
  else if (D >= 202.5 && D < 270) phase = "Waning Gibbous";
  else if (D >= 270 && D < 292.5) phase = "Third Quarter";
  else phase = "Waning Crescent";

  // Magnitude based on phase
  const mag = -12.7 + 2.5 * Math.log10(100 / Math.max(1, phasePct));

  return { gha, dec, phase, phasePct, mag };
}

// Keplerian Element structures for heliocentric propagation
interface OrbitalElements {
  a: number; // Semi-major axis (AU)
  e: number; // Eccentricity
  i: number; // Inclination (deg)
  L: number; // Mean Longitude (deg)
  longPeri: number; // Longitude of perihelion (deg)
  longNode: number; // Longitude of ascending node (deg)
}

const ORBIT_PARAMS: Record<string, (T: number) => OrbitalElements> = {
  earth: (T) => ({
    a: 1.00000261,
    e: 0.01671123 - 0.00003804 * T,
    i: -0.00001531,
    L: 100.46457166 + 35999.37244981 * T,
    longPeri: 102.93768193 + 0.32327364 * T,
    longNode: 0.0
  }),
  venus: (T) => ({
    a: 0.72333199,
    e: 0.00677323 - 0.00004776 * T,
    i: 3.39467605 + 0.0007889 * T,
    L: 181.9790995 + 58517.81538729 * T,
    longPeri: 131.532988 + 0.00213 * T,
    longNode: 76.68069 - 0.27769 * T
  }),
  mars: (T) => ({
    a: 1.52371034,
    e: 0.09340220 + 0.00009117 * T,
    i: 1.84969142 - 0.0008131 * T,
    L: 355.44656795 + 19140.30268499 * T,
    longPeri: 336.04084 + 0.44388 * T,
    longNode: 49.57854 - 0.29257 * T
  }),
  jupiter: (T) => ({
    a: 5.202887 + 0.00000013 * T,
    e: 0.04838624 - 0.00013253 * T,
    i: 1.30439695 - 0.0015377 * T,
    L: 34.40438 + 3034.74612 * T,
    longPeri: 14.75385 + 0.19152 * T,
    longNode: 100.55615 + 0.20405 * T
  }),
  saturn: (T) => ({
    a: 9.53667594 - 0.00000125 * T,
    e: 0.05415060 - 0.00036762 * T,
    i: 2.48599187 + 0.001936 * T,
    L: 49.94432 + 1222.11379 * T,
    longPeri: 92.43194 - 0.41897 * T,
    longNode: 113.71504 - 0.28867 * T
  })
};

// Solve Kepler's equation E - e sin(E) = M
function solveKepler(M: number, e: number): number {
  let E = M;
  const tol = 1e-6;
  for (let iter = 0; iter < 100; iter++) {
    const dE = (M - (E - e * Math.sin(E))) / (1 - e * Math.cos(E));
    E += dE;
    if (Math.abs(dE) < tol) break;
  }
  return E;
}

// Heliocentric position calculations (x,y,z in AU)
function getHeliocentricPos(body: string, jd: number): { x: number; y: number; z: number } {
  const T = (jd - 2451545.0) / 36525.0;
  const p = ORBIT_PARAMS[body](T);

  const L = norm360(p.L);
  const varpi = norm360(p.longPeri);
  const omega = norm360(p.longNode);

  // Mean Anomaly
  const M = toRad(norm360(L - varpi));
  const E = solveKepler(M, p.e);

  // Heliocentric coords in orbital plane
  const xPrime = p.a * (Math.cos(E) - p.e);
  const yPrime = p.a * Math.sqrt(1 - p.e * p.e) * Math.sin(E);

  // Ascending node and inclination
  const omegaRad = toRad(omega);
  const periRad = toRad(norm360(varpi - omega));
  const incRad = toRad(p.i);

  // Heliocentric Ecliptic coordinates
  const cosO = Math.cos(omegaRad);
  const sinO = Math.sin(omegaRad);
  const cosP = Math.cos(periRad);
  const sinP = Math.sin(periRad);
  const cosI = Math.cos(incRad);
  const sinI = Math.sin(incRad);

  const x = xPrime * (cosO * cosP - sinO * sinP * cosI) - yPrime * (cosO * sinP + sinO * cosP * cosI);
  const y = xPrime * (sinO * cosP + cosO * sinP * cosI) - yPrime * (sinO * sinP - cosO * cosP * cosI);
  const z = xPrime * (sinP * sinI) + yPrime * (cosP * sinI);

  return { x, y, z };
}

// Compute GHA and Declination of planets (Venus, Mars, Jupiter, Saturn)
export function getPlanetCoordinates(planet: 'venus' | 'mars' | 'jupiter' | 'saturn', jd: number): { gha: number; dec: number; mag: number } {
  const earthPos = getHeliocentricPos('earth', jd);
  const pPos = getHeliocentricPos(planet, jd);

  // Geocentric ecliptic coords
  const Xg = pPos.x - earthPos.x;
  const Yg = pPos.y - earthPos.y;
  const Zg = pPos.z - earthPos.z;

  // Ecliptic to Equatorial coordinates
  const T = (jd - 2451545.0) / 36525.0;
  const eps = toRad(23.43929111 - 0.013004167 * T); // obliquity

  const xEq = Xg;
  const yEq = Yg * Math.cos(eps) - Zg * Math.sin(eps);
  const zEq = Yg * Math.sin(eps) + Zg * Math.cos(eps);

  const dist = Math.sqrt(xEq * xEq + yEq * yEq + zEq * zEq);
  const dec = toDeg(Math.asin(zEq / dist));
  let ra = toDeg(Math.atan2(yEq, xEq));
  ra = norm360(ra);

  const gmst = getGHAAries(jd);
  const gha = norm360(gmst - ra);

  // Magnitude calculations
  const rPlan = Math.sqrt(pPos.x * pPos.x + pPos.y * pPos.y + pPos.z * pPos.z); // Sun-Planet distance
  const rEarth = Math.sqrt(earthPos.x * earthPos.x + earthPos.y * earthPos.y + earthPos.z * earthPos.z); // Sun-Earth
  const phaseAngle = toDeg(Math.acos((rPlan * rPlan + dist * dist - rEarth * rEarth) / (2 * rPlan * dist))) || 0;

  let v0 = 0; // Absolute magnitude
  if (planet === 'venus') v0 = -4.4;
  else if (planet === 'mars') v0 = -1.5;
  else if (planet === 'jupiter') v0 = -9.4;
  else if (planet === 'saturn') v0 = -8.9;

  let mag = v0 + 5 * Math.log10(rPlan * dist) + 0.005 * phaseAngle;
  if (planet === 'jupiter') mag = v0 + 5 * Math.log10(rPlan * dist); // simpler model

  return { gha, dec, mag };
}

// Compute altitude (Alt) and azimuth (Az) for any given coordinate set
export function getAltAz(gha: number, dec: number, lat: number, lon: number): { alt: number; az: number; lha: number } {
  let lha = norm360(gha + lon); // Lon: East positive, West negative
  const latR = toRad(lat);
  const decR = toRad(dec);
  const lhaR = toRad(lha);

  const sinAlt = Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(lhaR);
  const alt = toDeg(Math.asin(Math.max(-1, Math.min(1, sinAlt))));

  const cosAz = (Math.sin(decR) - Math.sin(latR) * sinAlt) / (Math.cos(latR) * Math.cos(toRad(alt)));
  let az = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));

  if (Math.sin(lhaR) > 0) {
    az = 360 - az;
  }

  return { alt, az, lha };
}

// Calculate Sunrise, Sunset, and Twilight Times using iteration
export function calculateRiseSetTwilight(lat: number, lon: number, dateStr: string, timezone: number): AlmanacResults {
  // We can calculate using the coordinates of the Sun at 12:00 UTC on the chosen day
  const jd12UTC = getJulianDate(dateStr, "12:00:00");
  const sun = getSunCoordinates(jd12UTC);

  // Meridian passage in UTC
  // Sun GHA = 360 - lon (local noon)
  // Approximate Merpass time = (360 - lon - GHA_at_00) / 15
  const jd00UTC = getJulianDate(dateStr, "00:00:00");
  const sun00 = getSunCoordinates(jd00UTC);
  const targetGHA = norm360(360 - lon);
  let ghaDiff = targetGHA - sun00.gha;
  if (ghaDiff < 0) ghaDiff += 360;
  const merpassUTC = ghaDiff / 15; // approximate hours since 00:00 UTC

  const localMerpass = norm360(merpassUTC + timezone);

  // Helper for computing hour angles
  const solveHourAngle = (altitudeDeg: number): number | "circumpolar" | "never" => {
    const cosH = (Math.sin(toRad(altitudeDeg)) - Math.sin(toRad(lat)) * Math.sin(toRad(sun.dec))) /
                 (Math.cos(toRad(lat)) * Math.cos(toRad(sun.dec)));
    if (cosH > 1) return "never"; // Always below horizon
    if (cosH < -1) return "circumpolar"; // Always above horizon
    return toDeg(Math.acos(cosH)) / 15; // in hours
  };

  const getFmtTime = (hAngle: number | "circumpolar" | "never", isRise: boolean): string => {
    if (hAngle === "circumpolar") return isRise ? "Polar Day" : "Polar Day";
    if (hAngle === "never") return isRise ? "Polar Night" : "Polar Night";
    const utcTime = isRise ? merpassUTC - hAngle : merpassUTC + hAngle;
    const localTime = norm360(utcTime + timezone);
    return formatTime(localTime);
  };

  const riseSetAngle = solveHourAngle(-0.833);
  const civilAngle = solveHourAngle(-6.0);
  const nauticalAngle = solveHourAngle(-12.0);

  // Approximate moonrise & moonset
  const moonJd = getJulianDate(dateStr, "12:00:00");
  const moon = getMoonCoordinates(moonJd);
  const targetMoonGHA = norm360(360 - lon);
  const moon00 = getMoonCoordinates(jd00UTC);
  let moonGhaDiff = targetMoonGHA - moon00.gha;
  if (moonGhaDiff < 0) moonGhaDiff += 360;
  const moonMerpassUTC = moonGhaDiff / 14.49; // Moon average rate is 14.49°/hr

  const moonCosH = (Math.sin(toRad(-0.56)) - Math.sin(toRad(lat)) * Math.sin(toRad(moon.dec))) /
                   (Math.cos(toRad(lat)) * Math.cos(toRad(moon.dec)));

  let moonRise = "—";
  let moonSet = "—";
  if (moonCosH >= -1 && moonCosH <= 1) {
    const moonH = toDeg(Math.acos(moonCosH)) / 14.49;
    moonRise = formatTime(norm360(moonMerpassUTC - moonH + timezone));
    moonSet = formatTime(norm360(moonMerpassUTC + moonH + timezone));
  } else if (moonCosH < -1) {
    moonRise = "Polar Day";
    moonSet = "Polar Day";
  } else {
    moonRise = "Polar Night";
    moonSet = "Polar Night";
  }

  return {
    sunrise: getFmtTime(riseSetAngle, true),
    sunset: getFmtTime(riseSetAngle, false),
    merpass: formatTime(localMerpass),
    civilTwilightAM: getFmtTime(civilAngle, true),
    civilTwilightPM: getFmtTime(civilAngle, false),
    nauticalTwilightAM: getFmtTime(nauticalAngle, true),
    nauticalTwilightPM: getFmtTime(nauticalAngle, false),
    moonrise: moonRise,
    moonset: moonSet,
    moonPhase: `${moon.phase} (${Math.round(moon.phasePct)}%)`
  };
}

// Compute Amplitude calculation parameters
export function getAmplitude(dec: number, lat: number): { amp: number; prefix: string; suffix: string } {
  const sinAmp = Math.sin(toRad(dec)) / Math.cos(toRad(lat));
  const amp = toDeg(Math.asin(Math.max(-1, Math.min(1, sinAmp))));
  const prefix = dec >= 0 ? "N" : "S";
  const suffix = ""; // Rising E, Setting W determined in UI context
  return { amp, prefix, suffix };
}

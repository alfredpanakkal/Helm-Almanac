import { Star, AlmanacResults } from '../types';
import { Body, GeoVector, MakeTime, Observer, RotateVector, Rotation_EQJ_EQD, SearchAltitude, SearchRiseSet, SiderealTime, Illumination, SearchHourAngle } from 'astronomy-engine';

export const PI = Math.PI;
export const RAD = PI / 180;
export const DEG = 180 / PI;

export function toRad(d: number): number { return d * RAD; }
export function toDeg(r: number): number { return r * DEG; }
export function norm360(d: number): number { return ((d % 360) + 360) % 360; }

export function formatTime(decimalHour: number): string {
  if (isNaN(decimalHour) || decimalHour < 0 || decimalHour >= 24) return "—";
  const h = Math.floor(decimalHour);
  const m = Math.floor((decimalHour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function dmsToDeg(d: number, m: number, s: number, sign: number): number {
  return sign * (Math.abs(d) + Math.abs(m) / 60 + Math.abs(s) / 3600);
}

export function degToDMS(v: number): { d: number; m: number; s: number; sign: number } {
  const sign = v < 0 ? -1 : 1;
  const av = Math.abs(v);
  const d = Math.floor(av);
  const m = Math.floor((av - d) * 60);
  const s = ((av - d) * 60 - m) * 60;
  return { d, m, s, sign };
}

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

const J2000_JD = 2451545.0;

export function getJulianDate(dateStr: string, timeStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, min, sec] = timeStr.split(':').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day, hour, min, sec || 0));
  return MakeTime(d).ut + J2000_JD;
}

export function getGHAAries(jd: number): number {
  const time = MakeTime(jd - J2000_JD);
  return norm360(SiderealTime(time) * 15);
}

function getGeoCoords(bodyId: Body, jd: number): { gha: number; dec: number; ra: number } {
  const time = MakeTime(jd - J2000_JD);
  const ghaAries = SiderealTime(time) * 15;
  const gc = GeoVector(bodyId, time, true);
  const rot = Rotation_EQJ_EQD(time);
  const vec = RotateVector(rot, gc);
  const dist = Math.sqrt(vec.x * vec.x + vec.y * vec.y + vec.z * vec.z);
  let ra = Math.atan2(vec.y, vec.x) * 180 / Math.PI;
  if (ra < 0) ra += 360;
  const dec = Math.asin(vec.z / dist) * 180 / Math.PI;
  let gha = ghaAries - ra;
  gha = norm360(gha);
  return { gha, dec, ra };
}

export function getSunCoordinates(jd: number): { gha: number; dec: number; eqOfTime: number } {
  const coords = getGeoCoords(Body.Sun, jd);
  return { ...coords, eqOfTime: 0 };
}

export function getMoonCoordinates(jd: number): { gha: number; dec: number; phase: string; phasePct: number; mag: number } {
  const coords = getGeoCoords(Body.Moon, jd);
  const illum = Illumination(Body.Moon, MakeTime(jd - J2000_JD));
  
  let phaseName = 'New Moon';
  const frac = illum.phase_fraction;
  if (frac > 0.95) phaseName = 'Full Moon';
  else if (frac < 0.05) phaseName = 'New Moon';
  else if (frac > 0.45 && frac < 0.55) phaseName = 'Half Moon';
  else phaseName = frac > 0.5 ? 'Gibbous' : 'Crescent';

  return { ...coords, phase: phaseName, phasePct: frac * 100, mag: illum.mag };
}

export function getPlanetCoordinates(planet: 'venus' | 'mars' | 'jupiter' | 'saturn', jd: number): { gha: number; dec: number; mag: number } {
  const bodyMap: Record<string, Body> = {
    'venus': Body.Venus,
    'mars': Body.Mars,
    'jupiter': Body.Jupiter,
    'saturn': Body.Saturn
  };
  const coords = getGeoCoords(bodyMap[planet], jd);
  const illum = Illumination(bodyMap[planet], MakeTime(jd - J2000_JD));
  return { ...coords, mag: illum.mag };
}

export function getAltAz(gha: number, dec: number, lat: number, lon: number): { alt: number; az: number; lha: number } {
  const lha = norm360(gha + lon);
  const lhaRad = toRad(lha);
  const decRad = toRad(dec);
  const latRad = toRad(lat);

  const sinAlt = Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(lhaRad);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  if (Math.abs(alt - PI / 2) < 1e-10) {
    return { alt: 90, az: 0, lha };
  }

  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(alt)) / (Math.cos(latRad) * Math.cos(alt));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));

  if (Math.sin(lhaRad) > 0) {
    az = 2 * PI - az;
  }

  return {
    alt: toDeg(alt),
    az: toDeg(az),
    lha
  };
}

function toLocalHourStr(date: Date, timezone: number): string {
  if (!date) return "—";
  const d = new Date(date.getTime() + timezone * 3600000);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateRiseSetTwilight(lat: number, lon: number, dateStr: string, timezone: number): AlmanacResults {
  const safeLat = Math.max(-89.9999, Math.min(89.9999, lat));
  const safeLon = ((lon + 180) % 360 + 360) % 360 - 180;
  const obs = new Observer(safeLat, safeLon, 0);
  const [year, month, day] = dateStr.split('-').map(Number);
  
  const startOfDayUTC = new Date(Date.UTC(year, month - 1, day) - timezone * 3600000);
  const time = MakeTime(startOfDayUTC);

  const getEvent = (body: Body, dir: number, limit: number, alt: number | null = null) => {
    try {
      const evt = alt !== null ? SearchAltitude(body, obs, dir, time, limit, alt) : SearchRiseSet(body, obs, dir, time, limit);
      if (evt && evt.date) {
        return toLocalHourStr(evt.date, timezone);
      }
    } catch(e) {}
    return "—";
  };

  const sunrise = getEvent(Body.Sun, +1, 1);
  const sunset = getEvent(Body.Sun, -1, 1);
  const civilTwilightAM = getEvent(Body.Sun, +1, 1, -6);
  const civilTwilightPM = getEvent(Body.Sun, -1, 1, -6);
  const nauticalTwilightAM = getEvent(Body.Sun, +1, 1, -12);
  const nauticalTwilightPM = getEvent(Body.Sun, -1, 1, -12);
  
  const moonrise = getEvent(Body.Moon, +1, 1);
  const moonset = getEvent(Body.Moon, -1, 1);

  let merpass = "—";
  try {
    // transit is SearchHourAngle with hour angle 0
    const transit = SearchHourAngle(Body.Sun, obs, 0, time);
    if (transit && transit.time && transit.time.date) {
      merpass = toLocalHourStr(transit.time.date, timezone);
    }
  } catch(e) {}

  const jdMid = getJulianDate(dateStr, "12:00:00");
  const moon = getMoonCoordinates(jdMid);
  const moonPhase = moon.phase;

  return {
    sunrise,
    sunset,
    civilTwilightAM,
    civilTwilightPM,
    nauticalTwilightAM,
    nauticalTwilightPM,
    merpass,
    moonrise,
    moonset,
    moonPhase
  };
}

export function getAmplitude(dec: number, lat: number): { amp: number; prefix: string; suffix: string } {
  const sinAmp = Math.sin(toRad(dec)) / Math.cos(toRad(lat));
  let amp = 0;
  let prefix = "";
  let suffix = "";
  if (Math.abs(sinAmp) <= 1) {
    amp = toDeg(Math.asin(sinAmp));
    prefix = lat >= 0 ? "E" : "W";
    suffix = dec >= 0 ? "N" : "S";
  }
  return { amp: Math.abs(amp), prefix, suffix };
}

export function getDeviceTimeAndOffset() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const timeStr = `${hours}:${minutes}:${seconds}`;

  // getTimezoneOffset() returns minutes difference: UTC - Local
  // Offset in hours = -now.getTimezoneOffset() / 60
  const offsetMinutes = -now.getTimezoneOffset();
  const offsetHours = offsetMinutes / 60;

  let timeZoneName = '';
  try {
    timeZoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch (e) {
    timeZoneName = '';
  }

  return { dateStr, timeStr, offsetHours, timeZoneName, now };
}

export function getExpectedTimezoneOffsetFromCoords(lat: number, lon: number): number {
  // Regional special cases for half-hour timezones
  if (lat >= 8 && lat <= 37 && lon >= 68 && lon <= 90) {
    // India & Sri Lanka region (UTC+5.5)
    return 5.5;
  }
  if (lat >= 25 && lat <= 40 && lon >= 44 && lon <= 63) {
    // Iran region (UTC+3.5)
    return 3.5;
  }
  if (lat >= 15 && lat <= 29 && lon >= 92 && lon <= 101) {
    // Myanmar region (UTC+6.5)
    return 6.5;
  }
  if (lat >= -40 && lat <= -10 && lon >= 129 && lon <= 142) {
    // Central/South Australia region (UTC+9.5)
    return 9.5;
  }
  if (lat >= 46 && lat <= 52 && lon >= -60 && lon <= -52) {
    // Newfoundland region (UTC-3.5)
    return -3.5;
  }

  // Standard longitude-based solar timezone estimate
  const rawOffset = lon / 15;
  // Round to nearest 0.5 hour
  const roundedHalfHour = Math.round(rawOffset * 2) / 2;
  return Math.min(14, Math.max(-12, roundedHalfHour));
}

export function formatUTCOffset(offset: number): string {
  if (offset === 0) return 'UTC+0';
  const sign = offset > 0 ? '+' : '';
  const absOffset = Math.abs(offset);
  const hours = Math.floor(absOffset);
  const mins = Math.round((absOffset - hours) * 60);
  if (mins === 0) {
    return `UTC${sign}${offset}`;
  }
  const minStr = mins < 10 ? `0${mins}` : `${mins}`;
  return `UTC${sign}${offset > 0 ? hours : -hours}:${minStr}`;
}

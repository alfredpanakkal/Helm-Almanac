import { Star, AlmanacResults } from '../types';
import { isValidDateString, isValidTimeString, isValidObserverCoordinates, isValidUtcOffset } from './inputValidation';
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

export { formatNautical } from './formatNautical';
export { getDeviceTimeAndOffset, getExpectedTimezoneOffsetFromCoords, formatUTCOffset } from './deviceTime';

const J2000_JD = 2451545.0;

/** Parse a validated UTC date/time without Date.UTC's special handling of years 0–99. */
function parseUtcDateTime(dateStr: string, timeStr: string): Date {
  if (!isValidDateString(dateStr)) {
    throw new RangeError(`Invalid calendar date: ${dateStr}`);
  }
  if (!isValidTimeString(timeStr)) {
    throw new RangeError(`Invalid UTC time: ${timeStr}`);
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute, second = 0] = timeStr.split(':').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date;
}

export function getJulianDate(dateStr: string, timeStr: string): number {
  return MakeTime(parseUtcDateTime(dateStr, timeStr)).ut + J2000_JD;
}

export function getGHAAries(jd: number): number {
  const time = MakeTime(jd - J2000_JD);
  return norm360(SiderealTime(time) * 15);
}

function getGeoCoords(bodyId: Body, jd: number): { gha: number; dec: number; distanceAu: number } {
  const time = MakeTime(jd - J2000_JD);
  const ghaAries = SiderealTime(time) * 15;
  const gc = GeoVector(bodyId, time, true);
  const rot = Rotation_EQJ_EQD(time);
  const vec = RotateVector(rot, gc);
  // Astronomy Engine GeoVector components are geocentric equatorial distances in AU.
  // Rotation into the equator-of-date frame preserves vector length.
  const dist = Math.sqrt(vec.x * vec.x + vec.y * vec.y + vec.z * vec.z);
  if (!Number.isFinite(dist) || dist <= 0) {
    throw new RangeError('Astronomical ephemeris returned an invalid geocentric distance.');
  }
  let ra = Math.atan2(vec.y, vec.x) * 180 / Math.PI;
  if (ra < 0) ra += 360;
  const dec = Math.asin(vec.z / dist) * 180 / Math.PI;
  let gha = ghaAries - ra;
  gha = norm360(gha);
  return { gha, dec, distanceAu: dist };
}

export function getSunCoordinates(jd: number): { gha: number; dec: number; distanceAu: number } {
  return getGeoCoords(Body.Sun, jd);
}

export function getMoonCoordinates(jd: number): { gha: number; dec: number; distanceAu: number; phase: string; phasePct: number; mag: number } {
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

export function getPlanetCoordinates(planet: 'venus' | 'mars' | 'jupiter' | 'saturn', jd: number): { gha: number; dec: number; distanceAu: number; mag: number } {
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

export function getAltAz(gha: number, dec: number, lat: number, lon: number): { alt: number; az: number | null; lha: number } {
  const lha = norm360(gha + lon);
  const lhaRad = toRad(lha);
  const decRad = toRad(dec);
  const latRad = toRad(lat);

  const sinAlt = Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(lhaRad);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  // At either geographic pole there is no unique local north reference for azimuth.
  if (Math.abs(lat) >= 90 - 1e-9) {
    return { alt: toDeg(alt), az: null, lha };
  }

  if (Math.abs(alt - PI / 2) < 1e-10) {
    // At the zenith, every horizontal direction is equivalent.
    return { alt: 90, az: null, lha };
  }

  // At the nadir every horizontal direction is equivalent, so azimuth is undefined.
  if (Math.abs(alt + PI / 2) < 1e-10) {
    return { alt: -90, az: null, lha };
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
  if (!isValidDateString(dateStr)) {
    throw new RangeError(`Invalid calendar date: ${dateStr}`);
  }
  if (!isValidUtcOffset(timezone)) {
    throw new RangeError(`Invalid UTC offset: ${timezone}`);
  }

  const normalizedLon = ((lon + 180) % 360 + 360) % 360 - 180;
  if (!isValidObserverCoordinates(lat, normalizedLon)) {
    throw new RangeError('Observer latitude and longitude must be finite and within navigational bounds.');
  }

  // Preserve the exact supplied latitude, including ±90°; never substitute a nearby location.
  const obs = new Observer(lat, normalizedLon, 0);
  const startOfDayUTC = parseUtcDateTime(dateStr, '00:00:00');
  startOfDayUTC.setTime(startOfDayUTC.getTime() - timezone * 3600000);
  const time = MakeTime(startOfDayUTC);

  const getEvent = (body: Body, direction: number, limit: number, alt: number | null = null) => {
    try {
      // direction selects rising (+1) or setting (-1); positive limit searches forward in time.
      const evt = alt !== null
        ? SearchAltitude(body, obs, direction, time, limit, alt)
        : SearchRiseSet(body, obs, direction, time, limit);
      if (evt?.date) {
        return toLocalHourStr(evt.date, timezone);
      }
    } catch (e) {
      // No crossing in the search window is normal at high latitudes.
    }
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


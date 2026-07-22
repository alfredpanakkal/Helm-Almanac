// HELM Nautical Calculator — Accuracy Verification Test
// Run with: node test_verify.js

import { 
  Body, GeoVector, MakeTime, Observer, RotateVector, Rotation_EQJ_EQD, 
  SearchAltitude, SearchRiseSet, SiderealTime, Illumination, SearchHourAngle 
} from 'astronomy-engine';

const PI = Math.PI;
const RAD = PI / 180;
const DEG = 180 / PI;
const J2000_JD = 2451545.0;

function toRad(d) { return d * RAD; }
function toDeg(r) { return r * DEG; }
function norm360(d) { return ((d % 360) + 360) % 360; }

function getJulianDate(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, min, sec] = timeStr.split(':').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day, hour, min, sec || 0));
  return MakeTime(d).ut + J2000_JD;
}

function getGHAAries(jd) {
  const time = MakeTime(jd - J2000_JD);
  return norm360(SiderealTime(time) * 15);
}

function getGeoCoords(bodyId, jd) {
  const time = MakeTime(jd - J2000_JD);
  const ghaAries = SiderealTime(time) * 15;
  const gc = GeoVector(bodyId, time, true);
  const rot = Rotation_EQJ_EQD(time);
  const vec = RotateVector(rot, gc);
  const dist = Math.sqrt(vec.x * vec.x + vec.y * vec.y + vec.z * vec.z);
  let ra = Math.atan2(vec.y, vec.x) * DEG;
  if (ra < 0) ra += 360;
  const dec = Math.asin(vec.z / dist) * DEG;
  let gha = ghaAries - ra;
  gha = norm360(gha);
  return { gha, dec, ra };
}

function getSunCoordinates(jd) {
  return getGeoCoords(Body.Sun, jd);
}

function getMoonCoordinates(jd) {
  const coords = getGeoCoords(Body.Moon, jd);
  const illum = Illumination(Body.Moon, MakeTime(jd - J2000_JD));
  return { ...coords, phasePct: illum.phase_fraction * 100, mag: illum.mag };
}

function getPlanetCoordinates(planet, jd) {
  const bodyMap = { 'venus': Body.Venus, 'mars': Body.Mars, 'jupiter': Body.Jupiter, 'saturn': Body.Saturn };
  const coords = getGeoCoords(bodyMap[planet], jd);
  const illum = Illumination(bodyMap[planet], MakeTime(jd - J2000_JD));
  return { ...coords, mag: illum.mag };
}

function formatDMS(v) {
  const sign = v < 0 ? -1 : 1;
  const av = Math.abs(v);
  const d = Math.floor(av);
  const m = Math.floor((av - d) * 60);
  const s = ((av - d) * 60 - m).toFixed(1);
  return `${sign >= 0 ? '' : '-'}${d}° ${m}' ${s}"`;
}

// =====================================================
// BENCHMARK CASE 1: J2000.0 Standard Epoch (Sun)
// Date: 2000-01-01 12:00 UTC, Lat: 0, Lon: 0
// =====================================================
console.log("=".repeat(70));
console.log("BENCHMARK CASE 1: J2000.0 Standard Epoch (Sun)");
console.log("Date: 2000-01-01 12:00:00 UTC, Lat: 0°, Lon: 0°");
console.log("=".repeat(70));

const jd1 = getJulianDate("2000-01-01", "12:00:00") - 0 / 24;
const sun1 = getSunCoordinates(jd1);
const aries1 = getGHAAries(jd1);

console.log(`Computed Sun GHA:  ${sun1.gha.toFixed(3)}°`);
console.log(`Expected Sun GHA:  359.179° (359° 10.7')`);
console.log(`Delta:             ${(Math.abs(sun1.gha - 359.179) * 60).toFixed(2)}'\n`);

console.log(`Computed Sun Dec:  ${sun1.dec.toFixed(3)}°`);
console.log(`Expected Sun Dec:  -23.033° (23° 02.0' S)`);
console.log(`Delta:             ${(Math.abs(sun1.dec - (-23.033)) * 60).toFixed(2)}'\n`);

console.log(`Computed Aries GHA: ${aries1.toFixed(3)}°`);
console.log(`Expected Aries GHA: 280.457° (280° 27.4')`);
console.log(`Delta:              ${(Math.abs(aries1 - 280.457) * 60).toFixed(2)}'`);

// =====================================================
// BENCHMARK CASE 4: Lunar Gravity Perturbations
// Date: 2026-07-19 07:30 UTC, Lat: 10.07°, Lon: 76.36°
// =====================================================
console.log("\n" + "=".repeat(70));
console.log("BENCHMARK CASE 4: Lunar Gravity Perturbations (Moon)");
console.log("Date: 2026-07-19 07:30:00 UTC, Lat: 10.07°, Lon: 76.36°");
console.log("=".repeat(70));

const jd4 = getJulianDate("2026-07-19", "07:30:00") - 0 / 24;
const moon4 = getMoonCoordinates(jd4);

console.log(`Computed Moon GHA:  ${moon4.gha.toFixed(3)}°`);
console.log(`Expected Moon GHA:  229.406° (229° 24.4')`);
console.log(`Delta:              ${(Math.abs(moon4.gha - 229.406) * 60).toFixed(2)}'\n`);

console.log(`Computed Moon Dec:  ${moon4.dec.toFixed(3)}°`);
console.log(`Expected Moon Dec:  -3.033° (3° 02.0' S)`);
console.log(`Delta:              ${(Math.abs(moon4.dec - (-3.033)) * 60).toFixed(2)}'`);

// =====================================================
// BENCHMARK CASE 5: Venus Heliocentric Orbit
// Date: 2026-10-15 06:00 UTC, Lat: 20°, Lon: 45°
// =====================================================
console.log("\n" + "=".repeat(70));
console.log("BENCHMARK CASE 5: Venus Heliocentric Orbit");
console.log("Date: 2026-10-15 06:00:00 UTC, Lat: 20°, Lon: 45°");
console.log("=".repeat(70));

const jd5 = getJulianDate("2026-10-15", "06:00:00") - 0 / 24;
const venus5 = getPlanetCoordinates('venus', jd5);

console.log(`Computed Venus GHA:  ${venus5.gha.toFixed(3)}°`);
console.log(`Expected Venus GHA:  263.043° (263° 02.6')`);
console.log(`Delta:               ${(Math.abs(venus5.gha - 263.043) * 60).toFixed(2)}'\n`);

console.log(`Computed Venus Dec:  ${venus5.dec.toFixed(3)}°`);
console.log(`Expected Venus Dec:  -20.469° (20° 28.1' S)`);
console.log(`Delta:               ${(Math.abs(venus5.dec - (-20.469)) * 60).toFixed(2)}'`);

// =====================================================
// CASE 2: Summer Solstice at Greenwich
// Date: 2026-06-21 12:00 UTC, Lat: 51.48°, Lon: 0°
// =====================================================
console.log("\n" + "=".repeat(70));
console.log("BENCHMARK CASE 2: Summer Solstice (Greenwich)");
console.log("Date: 2026-06-21 12:00:00 UTC, Lat: 51.48°, Lon: 0°");
console.log("=".repeat(70));

const jd2 = getJulianDate("2026-06-21", "12:00:00") - 0 / 24;
const sun2 = getSunCoordinates(jd2);
const aries2 = getGHAAries(jd2);

console.log(`Computed Sun GHA:  ${sun2.gha.toFixed(3)}°`);
console.log(`Expected Sun GHA:  359.546° (359° 32.8')`);
console.log(`Delta:             ${(Math.abs(sun2.gha - 359.546) * 60).toFixed(2)}'\n`);

console.log(`Computed Sun Dec:  ${sun2.dec.toFixed(3)}°`);
console.log(`Expected Sun Dec:  23.438° (23° 26.3' N)`);
console.log(`Delta:             ${(Math.abs(sun2.dec - 23.438) * 60).toFixed(2)}'\n`);

console.log(`Computed Aries GHA: ${aries2.toFixed(3)}°`);
console.log(`Expected Aries GHA: 89.701° (89° 42.1')`);
console.log(`Delta:              ${(Math.abs(aries2 - 89.701) * 60).toFixed(2)}'`);

// =====================================================
// GetAltAz Test — Sun Alt/Az at specific time/location
// =====================================================
console.log("\n" + "=".repeat(70));
console.log("ALT/AZ TEST: Sun at 2026-07-22, 14:00 UTC +00:00");
console.log("Observer: Lat 51.48° N, Lon 0° (Greenwich)");
console.log("=".repeat(70));

const jdAltAz = getJulianDate("2026-07-22", "14:00:00") - 0 / 24;
const sunAA = getSunCoordinates(jdAltAz);

function getAltAz(gha, dec, lat, lon) {
  const lha = norm360(gha + lon);
  const lhaRad = toRad(lha);
  const decRad = toRad(dec);
  const latRad = toRad(lat);

  const sinAlt = Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(lhaRad);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(alt)) / (Math.cos(latRad) * Math.cos(alt));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));

  if (Math.sin(lhaRad) > 0) {
    az = 2 * PI - az;
  }

  if (lat < 0) {
    az = PI - az;
    if (az < 0) az += 2 * PI;
  }

  return { alt: toDeg(alt), az: toDeg(az), lha };
}

const result = getAltAz(sunAA.gha, sunAA.dec, 51.48, 0);
console.log(`Computed Altitude:  ${result.alt.toFixed(2)}°`);
console.log(`Computed Azimuth:   ${result.az.toFixed(2)}°`);
console.log(`LHA:                ${result.lha.toFixed(2)}°`);

// =====================================================
// SUMMARY
// =====================================================
console.log("\n" + "=".repeat(70));
console.log("VERIFICATION SUMMARY");
console.log("=".repeat(70));
console.log("\nTolerances:");
console.log("  Excellent: Delta < 0.5' (30 arcseconds)");
console.log("  Good:      Delta < 1.5' (90 arcseconds)");
console.log("  Fair:      Delta >= 1.5'");
console.log("\nNote: astronomy-engine v2.1.x uses VSOP87 for planets and ELP/MPP02 for Moon.");
console.log("USNO Nautical Almanac uses slightly older ephemerides. Sub-arcminute deltas");
console.log("are expected and acceptable for navigation purposes.");

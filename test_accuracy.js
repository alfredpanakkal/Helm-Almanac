import { getJulianDate, getSunCoordinates, getGHAAries } from './src/utils/astronomy.ts';

const jd1 = getJulianDate('2000-01-01', '12:00:00');
const sun1 = getSunCoordinates(jd1);
const ghaAries1 = getGHAAries(jd1);
console.log("Case 1:");
console.log("Sun GHA (ref 179.236):", sun1.gha);
console.log("Sun Dec (ref -23.035):", sun1.dec);
console.log("Aries GHA (ref 280.461):", ghaAries1);

const jd2 = getJulianDate('2026-06-21', '12:00:00');
const sun2 = getSunCoordinates(jd2);
const ghaAries2 = getGHAAries(jd2);
console.log("Case 2:");
console.log("Sun GHA (ref 181.570):", sun2.gha);
console.log("Sun Dec (ref 23.437):", sun2.dec);
console.log("Aries GHA (ref 89.747):", ghaAries2);

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getJulianDate, getSunCoordinates, getMoonCoordinates } from '../src/utils/astronomy';
import {
  calculateGeocentricSemidiameterMinutes,
  calculateHorizontalParallaxMinutes,
  calculateUkMoonSemidiameterMinutes,
  getAutomaticSightCorrections,
} from '../src/utils/sightCalculations/automaticCorrections';

describe('automatic geocentric sight corrections', () => {
  it('matches the USNO Sun semidiameter reference for 2026-07-19 07:30 UTC', () => {
    // USNO Celestial Navigation API, sea-level lower-limb fixture in REFERENCE-CASES.md.
    // USNO SD 0.262320 degrees = 15.7392 arcminutes.
    const sun = getSunCoordinates(getJulianDate('2026-07-19', '07:30:00'));
    const sd = calculateGeocentricSemidiameterMinutes('sun', sun.distanceAu);
    assert.ok(Math.abs(sd - 15.7392) < 0.01, 'computed Sun SD was ' + sd + '′');
  });

  it('derives lunar semidiameter and horizontal parallax within physical bounds', () => {
    const moon = getMoonCoordinates(getJulianDate('2026-07-19', '07:30:00'));
    const values = getAutomaticSightCorrections('moon', moon.distanceAu);
    assert.ok(values.semidiameterMinutes! > 14 && values.semidiameterMinutes! < 17);
    assert.ok(values.horizontalParallaxMinutes > 53 && values.horizontalParallaxMinutes < 62);
  });

  it('matches an independent geocentric Moon range, HP and SD reference', () => {
    // Single-point geocentric reference check at 2026-07-19 00:00 UTC.
    // No reference tables or source-specific data are included in this fixture.
    const moon = getMoonCoordinates(getJulianDate('2026-07-19', '00:00:00'));
    const distanceKm = moon.distanceAu * 149_597_870.7;
    assert.ok(Math.abs(distanceKm - 382_219) < 30, 'Moon distance was ' + distanceKm + ' km');

    const values = getAutomaticSightCorrections('moon', moon.distanceAu);
    assert.ok(Math.abs(values.horizontalParallaxMinutes - 57.3683) < 0.01,
      'Moon HP was ' + values.horizontalParallaxMinutes + '′');
    assert.ok(Math.abs(values.semidiameterMinutes! - 15.6275) < 0.01,
      'Moon SD was ' + values.semidiameterMinutes + '′');
    assert.ok(Math.abs(calculateUkMoonSemidiameterMinutes(values.horizontalParallaxMinutes) - 15.6271) < 0.01);
  });

  it('derives UK lunar semidiameter from the selected horizontal parallax', () => {
    assert.ok(Math.abs(calculateUkMoonSemidiameterMinutes(57.5) - 15.663) < 1e-12);
    assert.ok(Math.abs(calculateUkMoonSemidiameterMinutes(58) - 0.2724 * 58) < 1e-12);
    for (const hp of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 121]) {
      assert.throws(() => calculateUkMoonSemidiameterMinutes(hp), RangeError);
    }
  });

  it('derives solar horizontal parallax and planetary parallax', () => {
    const sun = getSunCoordinates(getJulianDate('2026-07-19', '07:30:00'));
    const solarHp = calculateHorizontalParallaxMinutes(sun.distanceAu);
    assert.ok(solarHp > 0.14 && solarHp < 0.16);
    const venus = getAutomaticSightCorrections('venus', 0.3);
    assert.ok(venus.horizontalParallaxMinutes > 0.47 && venus.horizontalParallaxMinutes < 0.51);
    assert.equal(venus.semidiameterMinutes, undefined);
  });

  it('rejects invalid distances', () => {
    for (const distance of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => calculateHorizontalParallaxMinutes(distance), RangeError);
      assert.throws(() => calculateGeocentricSemidiameterMinutes('sun', distance), RangeError);
    }
  });
});

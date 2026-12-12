import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMeridianLatitude,
  findBodyMeridianPassageUtc,
  findStarMeridianPassageUtc,
} from '../src/utils/sightCalculations/meridianPassage';
import { calculateExMeridian } from '../src/utils/sightCalculations/exMeridian';
import { getGHAAries, getSunCoordinates, norm360 } from '../src/utils/astronomy';

const toRad = (degrees: number) => degrees * Math.PI / 180;
const toDeg = (radians: number) => radians * 180 / Math.PI;

function altitudeAt(latitude: number, declination: number, lha: number): number {
  const sinAltitude =
    Math.sin(toRad(latitude)) * Math.sin(toRad(declination)) +
    Math.cos(toRad(latitude)) * Math.cos(toRad(declination)) * Math.cos(toRad(lha));
  return toDeg(Math.asin(Math.max(-1, Math.min(1, sinAltitude))));
}

function julianDateFromIso(iso: string): number {
  return new Date(iso).getTime() / 86400000 + 2440587.5;
}

function angleDistanceFromZero(angle: number): number {
  const normalized = norm360(angle);
  return Math.min(normalized, 360 - normalized);
}

describe('meridian latitude calculation', () => {
  it('solves an upper transit with the body south of the zenith', () => {
    const result = calculateMeridianLatitude({
      transit: 'upper',
      observedAltitudeDegrees: 60,
      declinationDegrees: 10,
      bodyBearing: 'south',
    });
    assert.equal(result.solutions.length, 1);
    assert.ok(Math.abs(result.selectedLatitudeDegrees! - 40) < 1e-10);
  });

  it('solves an upper transit in the southern hemisphere', () => {
    const result = calculateMeridianLatitude({
      transit: 'upper',
      observedAltitudeDegrees: 60,
      declinationDegrees: -20,
      bodyBearing: 'north',
    });
    assert.ok(Math.abs(result.selectedLatitudeDegrees! + 50) < 1e-10);
  });

  it('solves a lower transit using the lower-meridian branch', () => {
    const result = calculateMeridianLatitude({
      transit: 'lower',
      observedAltitudeDegrees: 6 + 22 / 60,
      declinationDegrees: 18 + 46 / 60,
      bodyBearing: 'north',
    });
    assert.ok(Math.abs(result.selectedLatitudeDegrees! - 77.6) < 1e-8);
  });


  it('solves a lower transit in the southern hemisphere', () => {
    const result = calculateMeridianLatitude({
      transit: 'lower',
      observedAltitudeDegrees: 10,
      declinationDegrees: -20,
      bodyBearing: 'south',
    });
    assert.ok(Math.abs(result.selectedLatitudeDegrees! + 80) < 1e-10);
  });

  it('returns both valid branches when bearing and estimated latitude are absent', () => {
    const result = calculateMeridianLatitude({
      transit: 'upper',
      observedAltitudeDegrees: 60,
      declinationDegrees: 10,
    });
    assert.equal(result.solutions.length, 2);
    assert.equal(result.selectedLatitudeDegrees, null);
    assert.ok(result.warnings.some(w => w.code === 'MERIDIAN_BRANCH_AMBIGUOUS'));
  });

  it('uses the DR latitude to select the nearest branch without discarding alternatives', () => {
    const result = calculateMeridianLatitude({
      transit: 'upper',
      observedAltitudeDegrees: 60,
      declinationDegrees: 10,
      estimatedLatitudeDegrees: 39,
    });
    assert.equal(result.solutions.length, 2);
    assert.ok(Math.abs(result.selectedLatitudeDegrees! - 40) < 1e-10);
    assert.ok(result.warnings.some(w => w.code === 'MERIDIAN_BRANCH_SELECTED_BY_DR'));
  });

  it('rejects invalid altitude, declination and branch inputs', () => {
    assert.throws(() => calculateMeridianLatitude({
      transit: 'upper', observedAltitudeDegrees: 91, declinationDegrees: 10,
    }), RangeError);
    assert.throws(() => calculateMeridianLatitude({
      transit: 'upper', observedAltitudeDegrees: 60, declinationDegrees: 91,
    }), RangeError);
    assert.throws(() => calculateMeridianLatitude({
      transit: 'upper', observedAltitudeDegrees: 60, declinationDegrees: 10,
      bodyBearing: 'east' as unknown as 'north',
    }), RangeError);
  });
});

describe('meridian passage time', () => {
  it('finds the Sun transit from the local longitude', () => {
    const transit = findBodyMeridianPassageUtc('sun', '2026-06-21', 0, 0);
    const sun = getSunCoordinates(julianDateFromIso(transit.transitUtc));
    assert.ok(angleDistanceFromZero(sun.gha) < 0.01);
    assert.equal(transit.body, 'sun');
  });

  it('finds the Moon transit using its own ephemeris', () => {
    const transit = findBodyMeridianPassageUtc('moon', '2026-07-19', 40, 20);
    assert.equal(transit.latitudeDegrees, 40);
    assert.equal(transit.longitudeDegrees, 20);
    assert.ok(Number.isFinite(new Date(transit.transitUtc).getTime()));
  });

  it('finds star transit from GHA Aries and SHA', () => {
    const longitude = 20;
    const sha = 258.5;
    const transit = findStarMeridianPassageUtc({
      dateUtc: '2026-06-21',
      longitudeDegrees: longitude,
      shaDegrees: sha,
      shaSource: 'rounded-catalogue',
    });
    const ghaAries = getGHAAries(julianDateFromIso(transit.transitUtc));
    assert.ok(angleDistanceFromZero(ghaAries + sha + longitude) < 1e-4);
    assert.equal(transit.precision, 'approximate');
    assert.ok(transit.warnings.some(w => w.code === 'ROUNDED_STAR_SHA'));
  });

  it('rejects invalid dates and longitudes', () => {
    assert.throws(() => findBodyMeridianPassageUtc('sun', '2026-02-30', 0, 0), RangeError);
    assert.throws(() => findBodyMeridianPassageUtc('sun', '2026-06-21', 0, 181), RangeError);
    assert.throws(() => findStarMeridianPassageUtc({
      dateUtc: '2026-06-21', longitudeDegrees: 0, shaDegrees: 361,
      shaSource: 'nautical-almanac',
    }), RangeError);
  });
});


function assertNearArcMinutes(actualDegrees: number, expectedDegrees: number, toleranceMinutes: number, label: string): void {
  assert.ok(Math.abs(actualDegrees - expectedDegrees) * 60 <= toleranceMinutes,
    label + ': expected ' + expectedDegrees + '° ± ' + toleranceMinutes + "' , got " + actualDegrees + '°');
}

describe('ex-meridian reduction', () => {
  it('reduces an upper-transit sight to meridian altitude and latitude', () => {
    const latitude = 40;
    const declination = 20;
    const lha = 5;
    const ho = altitudeAt(latitude, declination, lha);
    const result = calculateExMeridian({
      observedAltitudeDegrees: ho,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: lha,
      declinationDegrees: declination,
      transit: 'upper',
    });

    assert.ok(Math.abs(result.meridianZenithDistanceDegrees - 20) < 1e-8);
    assert.ok(Math.abs(result.meridianAltitudeDegrees - 70) < 1e-8);
    assert.ok(result.reductionToMeridianMinutes > 0);
    assert.ok(Math.abs(result.selectedLatitudeDegrees! - latitude) < 1e-8);
    assert.equal(result.withinLimit, true);
    assert.equal(result.limitSource, 'approximate-rule');
    assert.ok(result.azimuthDegrees !== null);
    assert.ok(result.positionLineOrientationDegrees !== null);
  });

  it('reduces an upper-transit sight on the other side of meridian passage', () => {
    const latitude = 40;
    const declination = 20;
    const ho = altitudeAt(latitude, declination, 350);
    const result = calculateExMeridian({
      observedAltitudeDegrees: ho,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: 350,
      declinationDegrees: declination,
      transit: 'upper',
    });
    assert.ok(Math.abs(result.meridianAltitudeDegrees - 70) < 1e-8);
    assert.ok(result.reductionToMeridianMinutes > 0);
  });

  it('subtracts the reduction at lower transit', () => {
    const latitude = 80;
    const declination = 20;
    const lha = 170;
    const ho = altitudeAt(latitude, declination, lha);
    const result = calculateExMeridian({
      observedAltitudeDegrees: ho,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: lha,
      declinationDegrees: declination,
      transit: 'lower',
    });
    assert.ok(Math.abs(result.meridianAltitudeDegrees - 10) < 1e-8);
    assert.ok(result.reductionToMeridianMinutes < 0);
    assert.equal(result.withinLimit, null);
    assert.ok(result.warnings.some(w => w.code === 'EX_MERIDIAN_LOWER_LIMIT_UNVERIFIED'));
    assert.ok(Math.abs(result.selectedLatitudeDegrees! - latitude) < 1e-8);
  });

  it('warns when the hour-angle rule of thumb is exceeded or the sight is near zenith', () => {
    const latitude = 40;
    const declination = 20;
    const lha = 10;
    const ho = altitudeAt(latitude, declination, lha);
    const outside = calculateExMeridian({
      observedAltitudeDegrees: ho,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: lha,
      declinationDegrees: declination,
      transit: 'upper',
    });
    assert.equal(outside.withinLimit, false);
    assert.ok(outside.warnings.some(w => w.code === 'EX_MERIDIAN_LIMIT_EXCEEDED'));
    assert.ok(outside.warnings.some(w => w.code === 'EX_MERIDIAN_APPROXIMATE_LIMIT'));

    const nearZenith = calculateExMeridian({
      observedAltitudeDegrees: altitudeAt(0, 1, 1),
      estimatedLatitudeDegrees: 0,
      longitudeDegrees: 0,
      ghaDegrees: 1,
      declinationDegrees: 1,
      transit: 'upper',
    });
    assert.ok(nearZenith.warnings.some(w => w.code === 'EX_MERIDIAN_NEAR_ZENITH'));
  });


  it('uses an explicit Nautical Tables limit when supplied', () => {
    const latitude = 40;
    const declination = 20;
    const lha = 5;
    const result = calculateExMeridian({
      observedAltitudeDegrees: altitudeAt(latitude, declination, lha),
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: lha,
      declinationDegrees: declination,
      transit: 'upper',
      exMeridianLimitMinutes: 25,
    });
    assert.equal(result.limitMinutes, 25);
    assert.equal(result.limitSource, 'nautical-tables');
    assert.equal(result.withinLimit, true);
  });


  it('rejects a below-horizon ex-meridian observation', () => {
    assert.throws(() => calculateExMeridian({
      observedAltitudeDegrees: -1,
      estimatedLatitudeDegrees: 40,
      longitudeDegrees: 0,
      ghaDegrees: 5,
      declinationDegrees: 20,
      transit: 'upper',
    }), /between 0° and \+90°/);
  });

  it('rejects impossible spherical geometry', () => {
    assert.throws(() => calculateExMeridian({
      observedAltitudeDegrees: 89,
      estimatedLatitudeDegrees: 40,
      longitudeDegrees: 0,
      ghaDegrees: 180,
      declinationDegrees: 20,
      transit: 'upper',
    }), /spherical-triangle domain/);
  });

  it('matches Bowditch 2024 Chapter 20, §2012 Example 7 within published table precision', () => {
    // Published example: ZT 1224 / GMT 1424, DR 12°36.3'N,
    // 033°32.0'W, GHA 036°28.5', Dec 22°17.9'N, Ho 79°48.9'.
    // Bowditch T-24/T-25 gives +24.5' to Ho = 80°13.4' and latitude 12°31.3'N.
    // The analytic spherical reduction is compared at 1.1' tolerance because
    // the published result is a table interpolation rounded to 0.1'.
    const result = calculateExMeridian({
      observedAltitudeDegrees: 79 + 48.9 / 60,
      estimatedLatitudeDegrees: 12 + 36.3 / 60,
      longitudeDegrees: -(33 + 32 / 60),
      ghaDegrees: 36 + 28.5 / 60,
      declinationDegrees: 22 + 17.9 / 60,
      transit: 'upper',
      bodyBearing: 'north',
    });

    const bowditchMeridianAltitude = 80 + 13.4 / 60;
    const bowditchLatitude = 12 + 31.3 / 60;
    assertNearArcMinutes(result.meridianAltitudeDegrees, bowditchMeridianAltitude, 1.1, 'Bowditch meridian altitude');
    assertNearArcMinutes(result.selectedLatitudeDegrees!, bowditchLatitude, 1.1, 'Bowditch ex-meridian latitude');
  });

});

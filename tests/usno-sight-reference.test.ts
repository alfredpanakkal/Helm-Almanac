import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateAzimuthABC, calculatePzxZenithDistance } from '../src/utils/celestialNavigation';
import { calculateIntercept } from '../src/utils/sightCalculations/interceptMethod';
import { solveLongitudeByChronometer } from '../src/utils/sightCalculations/longitudeByChron';
import {
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

function assertNear(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Number.isFinite(actual), label + ' must be finite; got ' + actual);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual);
}

// Values are taken from the US Naval Observatory Celestial Navigation API,
// not from the application's own astronomy implementation. The API reports
// unrounded decimal-degree values; coordinates are 0°N, 0°E and times are UT1.
describe('USNO independent celestial-navigation API references', () => {
  it('matches the USNO Sun Hc, Zn, PZX geometry, chronometer longitude and Ho worksheet', () => {
    // 2026-07-19 07:30:00 UT1, 0°00.0'N 0°00.0'E.
    // USNO: GHA 290.915854°, Dec 20.820209°N, Hc 19.492578°, Zn 67.849100°.
    const gha = 290.915854;
    const declination = 20.820209;
    const expectedAltitude = 19.492578;
    const expectedAzimuth = 67.849100;

    const sight = calculateIntercept({
      observedAltitudeDegrees: expectedAltitude,
      ghaDegrees: gha,
      declinationDegrees: declination,
      estimatedLatitudeDegrees: 0,
      estimatedLongitudeDegrees: 0,
    });
    assertNear(sight.computedAltitudeDegrees, expectedAltitude, 0.00001, 'Sun Hc');
    assertNear(sight.azimuthDegrees!, expectedAzimuth, 0.001, 'Sun Zn');

    const azimuth = calculateAzimuthABC(0, 0, gha, declination);
    assertNear(azimuth.trueAzimuth, expectedAzimuth, 0.001, 'Sun A-B-C azimuth');

    const longitude = solveLongitudeByChronometer({
      observedAltitudeDegrees: expectedAltitude,
      latitudeDegrees: 0,
      ghaDegrees: gha,
      declinationDegrees: declination,
      bodyMeridianSide: 'east',
    });
    assert.equal(longitude.solutions.length, 1);
    assertNear(longitude.selectedLongitudeDegrees!, 0, 0.001, 'Sun longitude by chronometer');

    const zenithDistance = calculatePzxZenithDistance(0, declination, 360 - gha);
    assertNear(zenithDistance, 90 - expectedAltitude, 0.00001, 'Sun PZX zenith distance');

    // USNO corrections are decimal degrees. Its documented lower-limb
    // correction sum is added to apparent altitude: Ho = Ha + Sum.
    const ha = 19.274807; // Hc - USNO Sum (0.217771°)
    const corrected = correctSextantAltitude({
      body: 'sun',
      limb: 'lower',
      hsDegrees: ha,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      refractionCorrection: { valueMinutes: -0.046816 * 60, source: 'nautical-almanac' },
      semidiameter: { magnitudeMinutes: 0.262320 * 60, source: 'nautical-almanac' },
      parallaxCorrection: { valueMinutes: 0.002266 * 60, source: 'nautical-almanac' },
    });
    assertNear(corrected.totalCorrectionMinutes, 13.0662, 0.0001, 'Sun correction components');
    assertNear(corrected.hoDegrees, expectedAltitude, 0.000002, 'Sun corrected Ho');
  });

  it('matches the USNO Adhara southern-declination star sight and longitude branch', () => {
    // 2026-05-05 18:05:49 UT1, 0°00.0'N 0°00.0'E.
    // Current USNO API: GHA 304.702310°, Dec 29.007336°S,
    // Hc 52.900854°, Zn 143.506115°, refraction -0.012532°.
    const gha = 304.702310;
    const declination = -29.007336;
    const expectedAltitude = 52.900854;
    const expectedAzimuth = 143.506115;

    const sight = calculateIntercept({
      observedAltitudeDegrees: expectedAltitude,
      ghaDegrees: gha,
      declinationDegrees: declination,
      estimatedLatitudeDegrees: 0,
      estimatedLongitudeDegrees: 0,
    });
    assertNear(sight.computedAltitudeDegrees, expectedAltitude, 0.00001, 'Adhara Hc');
    assertNear(sight.azimuthDegrees!, expectedAzimuth, 0.001, 'Adhara Zn');

    const longitude = solveLongitudeByChronometer({
      observedAltitudeDegrees: expectedAltitude,
      latitudeDegrees: 0,
      ghaDegrees: gha,
      declinationDegrees: declination,
      bodyMeridianSide: 'east',
    });
    assert.equal(longitude.solutions.length, 1);
    assertNear(longitude.selectedLongitudeDegrees!, 0, 0.001, 'Adhara longitude by chronometer');

    const polarAngle = 360 - gha;
    const zenithDistance = calculatePzxZenithDistance(0, declination, polarAngle);
    assertNear(zenithDistance, 90 - expectedAltitude, 0.00001, 'Adhara PZX zenith distance');

    // USNO Sum equals its refraction for a star. Predicted apparent altitude
    // is Hc - Sum, because the refraction correction is negative.
    const apparentAltitude = expectedAltitude - (-0.012532);
    const refractionMagnitude = calculateRefractionMagnitudeMinutes(apparentAltitude);
    assertNear(refractionMagnitude, 0.012532 * 60, 0.1, 'Adhara Bennett refraction comparison');
  });
});

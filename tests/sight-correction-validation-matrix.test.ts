import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoonSemidiameterAugmentationMinutes,
  calculateParallaxInAltitudeMinutes,
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

function assertNear(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Number.isFinite(actual), label + ' must be finite; got ' + actual);
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual,
  );
}

/**
 * Fixed expected values in this file were calculated independently from the
 * analytic relationships documented beside each test. They are deliberately
 * stored as constants so the implementation under test cannot generate its
 * own expected result.
 */

describe('sight correction validation matrix — dip', () => {
  const cases = [
    { height: 0, expected: 0 },
    { height: 1, expected: -1.76 },
    { height: 4, expected: -3.52 },
    { height: 9, expected: -5.28 },
    { height: 25, expected: -8.8 },
    { height: 100, expected: -17.6 },
  ];

  for (const testCase of cases) {
    it('calculates dip for ' + testCase.height + ' m eye height', () => {
      const result = correctSextantAltitude({
        body: 'star',
        limb: 'not-applicable',
        hsDegrees: 30,
        indexCorrectionMinutes: 0,
        heightOfEyeMeters: testCase.height,
        refractionCorrection: { valueMinutes: 0, source: 'manual' },
      });
      assertNear(result.corrections.find(item => item.kind === 'dip')!.valueMinutes,
        testCase.expected, 1e-12, 'dip');
    });
  }
});

describe('sight correction validation matrix — atmospheric refraction', () => {
  // Standard atmosphere: 1010 hPa, 10 °C. Expected magnitudes are arcminutes.
  const cases = [
    { altitude: 0, expected: 34.4775337433 },
    { altitude: 1, expected: 24.3291225832 },
    { altitude: 2, expected: 18.2160762894 },
    { altitude: 5, expected: 9.8831442342 },
    { altitude: 10, expected: 5.3915054676 },
    { altitude: 30, expected: 1.7173101336 },
    { altitude: 45, expected: 0.9948479679 },
    { altitude: 60, expected: 0.5747118019 },
    { altitude: 85, expected: 0.0860508093 },
    { altitude: 89.9, expected: 0.0003923752 },
  ];

  for (const testCase of cases) {
    it('matches the fixed refraction value at ' + testCase.altitude + '°', () => {
      assertNear(
        calculateRefractionMagnitudeMinutes(testCase.altitude),
        testCase.expected,
        2e-9,
        'refraction at ' + testCase.altitude + '°',
      );
    });
  }

  it('applies pressure and temperature as separate multiplicative factors', () => {
    const standard = calculateRefractionMagnitudeMinutes(10, 1010, 10);
    const highPressure = calculateRefractionMagnitudeMinutes(10, 1020, 10);
    const lowPressure = calculateRefractionMagnitudeMinutes(10, 990, 10);
    const warm = calculateRefractionMagnitudeMinutes(10, 1010, 20);
    const cold = calculateRefractionMagnitudeMinutes(10, 1010, 0);

    assertNear(highPressure / standard, 1020 / 1010, 1e-12, 'high-pressure ratio');
    assertNear(lowPressure / standard, 990 / 1010, 1e-12, 'low-pressure ratio');
    assertNear(warm / standard, 283 / 293, 1e-12, 'warm-air ratio');
    assertNear(cold / standard, 283 / 273, 1e-12, 'cold-air ratio');
  });
});

describe('sight correction validation matrix — parallax in altitude', () => {
  // Expected values use sin(PA) = sin(HP) × cos(Ha), in arcminutes.
  const cases = [
    { hp: 57.5, altitude: 0, expected: 57.5 },
    { hp: 57.5, altitude: 30, expected: 49.7958802071 },
    { hp: 57.5, altitude: 60, expected: 28.7489945896 },
    { hp: 0.15, altitude: 30, expected: 0.1299038106 },
    { hp: 5, altitude: 25, expected: 4.5315386498 },
  ];

  for (const testCase of cases) {
    it('matches HP ' + testCase.hp + '′ at apparent altitude ' + testCase.altitude + '°', () => {
      assertNear(
        calculateParallaxInAltitudeMinutes(testCase.hp, testCase.altitude),
        testCase.expected,
        2e-9,
        'parallax in altitude',
      );
    });
  }
});

describe('sight correction validation matrix — lunar semidiameter augmentation', () => {
  // Expected values use spherical topocentric geometry, with all angles
  // converted to radians before evaluating the angular relationships.
  const cases = [
    { sd: 15.7, hp: 57.5, altitude: 0, expected: 0.0021963990 },
    { sd: 15.7, hp: 57.5, altitude: 30, expected: 0.1340768102 },
    { sd: 15.7, hp: 57.5, altitude: 45, expected: 0.1877136264 },
    { sd: 15.7, hp: 57.5, altitude: 60, expected: 0.2313162937 },
    { sd: 15.7, hp: 57.5, altitude: 90, expected: 0.2670555407 },
  ];

  for (const testCase of cases) {
    it('matches augmentation at ' + testCase.altitude + '° apparent altitude', () => {
      assertNear(
        calculateMoonSemidiameterAugmentationMinutes(
          testCase.sd,
          testCase.hp,
          testCase.altitude,
        ),
        testCase.expected,
        2e-9,
        'lunar augmentation',
      );
    });
  }

  it('increases augmentation with apparent altitude for the same SD and HP', () => {
    const values = [0, 30, 45, 60, 90].map(altitude =>
      calculateMoonSemidiameterAugmentationMinutes(15.7, 57.5, altitude),
    );
    for (let index = 1; index < values.length; index += 1) {
      assert.ok(values[index] > values[index - 1],
        'augmentation must increase between adjacent altitude cases');
    }
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoonSemidiameterAugmentationMinutes,
  calculateParallaxInAltitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

function assertNear(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Number.isFinite(actual), label + ' must be finite; got ' + actual);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual);
}

describe('additional sight-correction invariants', () => {
  it('keeps parallax symmetric about the horizon', () => {
    const positiveAltitude = calculateParallaxInAltitudeMinutes(57.5, 35);
    const negativeAltitude = calculateParallaxInAltitudeMinutes(57.5, -35);

    assertNear(positiveAltitude, negativeAltitude, 1e-12, 'symmetric parallax');
  });

  it('matches the independent geometric zenith limit for lunar augmentation', () => {
    const semidiameterMinutes = 15.7;
    const horizontalParallaxMinutes = 57.5;
    const hpRadians = (horizontalParallaxMinutes / 60) * Math.PI / 180;
    const sdRadians = (semidiameterMinutes / 60) * Math.PI / 180;
    const expected = (
      Math.asin(Math.sin(sdRadians) / (1 - Math.sin(hpRadians))) - sdRadians
    ) * 180 / Math.PI * 60;

    const actual = calculateMoonSemidiameterAugmentationMinutes(
      semidiameterMinutes,
      horizontalParallaxMinutes,
      90,
    );

    assertNear(actual, expected, 1e-10, 'zenith lunar augmentation');
  });

  it('changes only refraction when atmospheric conditions change', () => {
    const base = {
      body: 'planet' as const,
      limb: 'not-applicable' as const,
      hsDegrees: 20,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      parallaxCorrection: { valueMinutes: 0, source: 'manual' as const },
    };
    const standard = correctSextantAltitude({
      ...base, pressureHpa: 1010, temperatureCelsius: 10,
    });
    const highPressure = correctSextantAltitude({
      ...base, pressureHpa: 1030, temperatureCelsius: 10,
    });
    const warm = correctSextantAltitude({
      ...base, pressureHpa: 1010, temperatureCelsius: 25,
    });
    const value = (result: typeof standard, kind: 'refraction' | 'parallax' | 'dip') =>
      result.corrections.find(item => item.kind === kind)!.valueMinutes;

    assert.ok(value(highPressure, 'refraction') < value(standard, 'refraction'));
    assert.ok(value(warm, 'refraction') > value(standard, 'refraction'));
    assert.equal(value(highPressure, 'parallax'), value(standard, 'parallax'));
    assert.equal(value(warm, 'parallax'), value(standard, 'parallax'));
    assert.equal(value(highPressure, 'dip'), value(standard, 'dip'));
    assert.equal(value(warm, 'dip'), value(standard, 'dip'));
  });
});

describe('complete lunar upper-limb worked calculations', () => {
  const common = {
    body: 'moon' as const,
    limb: 'upper' as const,
    hsDegrees: 30,
    indexCorrectionMinutes: 0.4,
    heightOfEyeMeters: 10,
    horizontalParallaxMinutes: 57.5,
    horizontalParallaxSource: 'computed' as const,
    semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
  };

  it('checks the complete US upper-limb calculation', () => {
    const result = correctSextantAltitude(common);
    const semidiameter = result.corrections.find(
      item => item.label === 'Geocentric semidiameter (upper limb)',
    )!.valueMinutes;
    const augmentation = result.corrections.find(
      item => item.label === 'Lunar semidiameter augmentation',
    )!.valueMinutes;

    assert.equal(semidiameter, -15.7);
    assertNear(augmentation, -0.1337320026, 1e-9, 'US upper-limb augmentation');
    assertNear(result.mainCorrectionMinutes, 32.2820720531, 1e-9, 'US main correction');
    assertNear(result.totalCorrectionMinutes, 27.1164633712, 1e-9, 'US total correction');
    assertNear(result.hoDegrees, 30.4519410562, 1e-10, 'US Ho');
  });

  it('checks the complete UK upper-limb calculation without US augmentation', () => {
    const result = correctSextantAltitude({
      ...common,
      correctionConvention: 'uk',
      semidiameter: { magnitudeMinutes: 15.663, source: 'computed' },
    });
    const semidiameter = result.corrections.find(
      item => item.label === 'UK lunar semidiameter (upper limb)',
    )!.valueMinutes;

    assertNear(semidiameter, -15.663, 1e-12, 'UK upper-limb semidiameter');
    assert.equal(
      result.corrections.some(item => item.label === 'Lunar semidiameter augmentation'),
      false,
    );
    assertNear(result.mainCorrectionMinutes, 32.4528040557, 1e-9, 'UK main correction');
    assertNear(result.totalCorrectionMinutes, 27.2871953738, 1e-9, 'UK total correction');
    assertNear(result.hoDegrees, 30.4547865896, 1e-10, 'UK Ho');
  });
});

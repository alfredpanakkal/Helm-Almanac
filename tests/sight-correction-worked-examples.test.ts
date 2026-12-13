import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';

function assertNear(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Number.isFinite(actual), label + ' must be finite; got ' + actual);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual);
}

describe('complete worked sight corrections — fixed analytic cases', () => {
  it('reduces a lower-limb Moon sight under the US convention', () => {
    const result = correctSextantAltitude({
      correctionConvention: 'us',
      body: 'moon',
      limb: 'lower',
      hsDegrees: 35,
      indexCorrectionMinutes: 1.2,
      heightOfEyeMeters: 9,
      pressureHpa: 1010,
      temperatureCelsius: 10,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 15.7, source: 'computed' },
    });

    assertNear(result.haDegrees, 34.932, 1e-12, 'Ha');
    assertNear(result.corrections.find(item => item.kind === 'refraction')!.valueMinutes,
      -1.4219140341, 1e-9, 'refraction');
    assertNear(result.corrections.find(item => item.kind === 'parallax')!.valueMinutes,
      47.1396308592, 1e-9, 'parallax');
    assertNear(result.corrections.find(item => item.label === 'Geocentric semidiameter (lower limb)')!.valueMinutes,
      15.7, 1e-12, 'lower-limb SD');
    assertNear(result.corrections.find(item => item.label === 'Lunar semidiameter augmentation')!.valueMinutes,
      0.1533181867, 1e-9, 'lunar augmentation');
    assertNear(result.totalCorrectionMinutes, 57.4910350119, 1e-9, 'total correction');
    assertNear(result.hoDegrees, 35.9581839169, 1e-9, 'Ho');
  });

  it('reduces the same lower-limb Moon sight under the UK convention without US augmentation', () => {
    const result = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'moon',
      limb: 'lower',
      hsDegrees: 35,
      indexCorrectionMinutes: 1.2,
      heightOfEyeMeters: 9,
      pressureHpa: 1010,
      temperatureCelsius: 10,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 15.663, source: 'computed' },
    });

    assertNear(result.haDegrees, 34.932, 1e-12, 'Ha');
    assertNear(result.mainCorrectionMinutes, 61.3807168251, 1e-9, 'UK main correction');
    assert.equal(result.corrections.some(item => item.label === 'Lunar semidiameter augmentation'), false);
    assertNear(result.corrections.find(item => item.label === 'UK lunar semidiameter (lower limb)')!.valueMinutes,
      15.663, 1e-12, 'UK lunar SD');
    assertNear(result.totalCorrectionMinutes, 57.3007168251, 1e-9, 'total correction');
    assertNear(result.hoDegrees, 35.9550119471, 1e-9, 'Ho');
  });

  it('reduces a UK Venus centre sight with applicable horizontal parallax', () => {
    const result = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'planet',
      planetParallaxApplicable: true,
      limb: 'center',
      hsDegrees: 42,
      indexCorrectionMinutes: -0.8,
      heightOfEyeMeters: 8,
      pressureHpa: 1010,
      temperatureCelsius: 10,
      horizontalParallaxMinutes: 0.5,
      horizontalParallaxSource: 'computed',
    });

    assertNear(result.haDegrees, 41.9036994710, 1e-10, 'Ha');
    assertNear(result.corrections.find(item => item.kind === 'refraction')!.valueMinutes,
      -1.1082152916, 1e-9, 'refraction');
    assertNear(result.corrections.find(item => item.kind === 'parallax')!.valueMinutes,
      0.3721342115, 1e-9, 'parallax');
    assertNear(result.mainCorrectionMinutes, -0.7360810801, 1e-9, 'UK main correction');
    assertNear(result.totalCorrectionMinutes, -6.5141128196, 1e-9, 'total correction');
    assertNear(result.hoDegrees, 41.8914314530, 1e-9, 'Ho');
  });
});

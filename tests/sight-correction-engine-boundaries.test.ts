import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoonSemidiameterAugmentationMinutes,
  calculateParallaxInAltitudeMinutes,
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

describe('sight correction engine boundary contracts', () => {
  it('returns zero refraction at the documented near-zenith cutoff', () => {
    assert.equal(calculateRefractionMagnitudeMinutes(89.9), 0);
    assert.equal(calculateRefractionMagnitudeMinutes(90), 0);
    assert.ok(calculateRefractionMagnitudeMinutes(89.899) >= 0);
  });

  it('accepts the lower supported apparent-altitude boundary and rejects values below it', () => {
    const atBoundary = calculateRefractionMagnitudeMinutes(-1);
    assert.ok(Number.isFinite(atBoundary) && atBoundary > 0);
    assert.throws(() => calculateRefractionMagnitudeMinutes(-1.001), RangeError);
  });

  it('parallax tends to zero at the zenith and is symmetric about the horizon', () => {
    const hp = 57.5;
    assert.ok(Math.abs(calculateParallaxInAltitudeMinutes(hp, 90)) < 1e-12);
    const positive = calculateParallaxInAltitudeMinutes(hp, 35);
    const negative = calculateParallaxInAltitudeMinutes(hp, -35);
    assert.ok(Math.abs(positive - negative) < 1e-12);
    assert.ok(calculateParallaxInAltitudeMinutes(hp, 0) > positive);
  });

  it('matches the analytic zenith limit for lunar semidiameter augmentation', () => {
    const sdMinutes = 15.7;
    const hpMinutes = 57.5;
    const hpRadians = (hpMinutes / 60) * Math.PI / 180;
    const sdRadians = (sdMinutes / 60) * Math.PI / 180;
    const expected = (
      Math.asin(Math.sin(sdRadians) / (1 - Math.sin(hpRadians))) - sdRadians
    ) * 180 / Math.PI * 60;
    const actual = calculateMoonSemidiameterAugmentationMinutes(sdMinutes, hpMinutes, 90);
    assert.ok(Math.abs(actual - expected) < 1e-10);
  });

  it('keeps supplied refraction and parallax exclusive from their automatic paths', () => {
    const input = {
      body: 'sun' as const,
      limb: 'center' as const,
      hsDegrees: 35,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed' as const,
    };
    const automatic = correctSextantAltitude(input);
    const supplied = correctSextantAltitude({
      ...input,
      horizontalParallaxMinutes: undefined,
      horizontalParallaxSource: undefined,
      refractionCorrection: { valueMinutes: -0.5, source: 'manual' as const },
      parallaxCorrection: { valueMinutes: 0.1, source: 'manual' as const },
    });

    assert.equal(supplied.corrections.filter(item => item.kind === 'refraction').length, 1);
    assert.equal(supplied.corrections.filter(item => item.kind === 'parallax').length, 1);
    assert.equal(supplied.corrections.find(item => item.kind === 'refraction')!.valueMinutes, -0.5);
    assert.equal(supplied.corrections.find(item => item.kind === 'parallax')!.valueMinutes, 0.1);
    assert.notEqual(supplied.hoDegrees, automatic.hoDegrees);
  });

  it('keeps the correction ledger, main correction and final altitude arithmetically consistent', () => {
    const result = correctSextantAltitude({
      body: 'sun',
      limb: 'lower',
      hsDegrees: 42,
      indexCorrectionMinutes: 1.25,
      heightOfEyeMeters: 12,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 16.1, source: 'computed' },
      additionalCorrections: [
        { label: 'Additional signed correction', valueMinutes: -0.2, source: 'manual' },
      ],
    });
    const total = result.corrections.reduce((sum, item) => sum + item.valueMinutes, 0);
    const main = result.corrections
      .filter(item => item.kind !== 'index' && item.kind !== 'dip')
      .reduce((sum, item) => sum + item.valueMinutes, 0);

    assert.ok(Math.abs(result.totalCorrectionMinutes - total) < 1e-12);
    assert.ok(Math.abs(result.mainCorrectionMinutes - main) < 1e-12);
    assert.ok(Math.abs(result.hoDegrees - (result.hsDegrees + total / 60)) < 1e-12);
    assert.ok(Math.abs(result.haDegrees - (
      result.hsDegrees + (result.corrections.find(item => item.kind === 'index')!.valueMinutes +
        result.corrections.find(item => item.kind === 'dip')!.valueMinutes) / 60
    )) < 1e-12);
  });
});

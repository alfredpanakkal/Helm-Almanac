import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoonSemidiameterAugmentationMinutes,
  calculateParallaxInAltitudeMinutes,
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

describe('sight correction engine — mathematical domain boundaries', () => {
  it('accepts the documented refraction altitude and atmosphere boundaries', () => {
    for (const altitude of [-1, 0, 89.899999, 89.9, 90]) {
      const value = calculateRefractionMagnitudeMinutes(altitude, 800, -80);
      assert.ok(Number.isFinite(value) && value >= 0, 'refraction at ' + altitude + '°');
    }
    assert.equal(calculateRefractionMagnitudeMinutes(89.9), 0);
    assert.equal(calculateRefractionMagnitudeMinutes(90), 0);
    assert.throws(() => calculateRefractionMagnitudeMinutes(-1.001), RangeError);
    assert.throws(() => calculateRefractionMagnitudeMinutes(90.001), RangeError);
    assert.throws(() => calculateRefractionMagnitudeMinutes(10, 799.99, 10), RangeError);
    assert.throws(() => calculateRefractionMagnitudeMinutes(10, 1010, 60.01), RangeError);
  });

  it('keeps refraction finite and non-increasing toward the zenith', () => {
    const altitudes = [-1, 0, 1, 5, 30, 60, 85, 89.8, 89.899999, 89.9, 90];
    const values = altitudes.map(altitude => calculateRefractionMagnitudeMinutes(altitude));
    for (let index = 1; index < values.length; index += 1) {
      assert.ok(values[index] <= values[index - 1],
        'refraction should not increase from ' + altitudes[index - 1] + '° to ' + altitudes[index] + '°');
    }
  });

  it('handles parallax at horizon, zenith and the angular domain limits', () => {
    assert.equal(calculateParallaxInAltitudeMinutes(0, 0), 0);
    assert.ok(Math.abs(calculateParallaxInAltitudeMinutes(120, 90)) < 1e-12);
    assert.ok(Math.abs(calculateParallaxInAltitudeMinutes(60, 0) - 60) < 1e-10);
    assert.ok(Math.abs(calculateParallaxInAltitudeMinutes(60, -90)) < 1e-12);
    assert.throws(() => calculateParallaxInAltitudeMinutes(120.001, 0), RangeError);
    assert.throws(() => calculateParallaxInAltitudeMinutes(1, 90.001), RangeError);
  });

  it('keeps lunar augmentation finite across its altitude boundaries', () => {
    const values = [-1, 0, 30, 60, 89.999999, 90].map(altitude =>
      calculateMoonSemidiameterAugmentationMinutes(15.7, 57.5, altitude));
    for (const value of values) {
      assert.ok(Number.isFinite(value) && value >= 0);
    }
    assert.ok(values[0] < values[values.length - 1]);
    assert.throws(() => calculateMoonSemidiameterAugmentationMinutes(0, 57.5, 30), RangeError);
    assert.throws(() => calculateMoonSemidiameterAugmentationMinutes(15.7, 0, 30), RangeError);
    assert.throws(() => calculateMoonSemidiameterAugmentationMinutes(15.7, 57.5, 90.001), RangeError);
  });
});

describe('sight correction engine — supplied correction contracts', () => {
  const base = {
    body: 'sun' as const,
    limb: 'center' as const,
    hsDegrees: 30,
    indexCorrectionMinutes: 0,
    heightOfEyeMeters: 0,
  };

  it('uses a supplied refraction value exactly once and suppresses approximation warnings', () => {
    const supplied = correctSextantAltitude({
      ...base,
      refractionCorrection: { valueMinutes: -1.25, source: 'manual' },
    });
    const refraction = supplied.corrections.filter(item => item.kind === 'refraction');
    assert.equal(refraction.length, 1);
    assert.equal(refraction[0].valueMinutes, -1.25);
    assert.equal(refraction[0].source, 'manual');
    assert.equal(supplied.warnings.some(item => item.code === 'APPROXIMATE_REFRACTION'), false);
    assert.equal(supplied.warnings.some(item => item.code === 'STANDARD_ATMOSPHERE_ASSUMED'), false);
  });

  it('uses a supplied parallax correction instead of calculating a second value', () => {
    const result = correctSextantAltitude({
      ...base,
      parallaxCorrection: { valueMinutes: 0.4, source: 'manual' },
    });
    const parallax = result.corrections.filter(item => item.kind === 'parallax');
    assert.equal(parallax.length, 1);
    assert.equal(parallax[0].valueMinutes, 0.4);
    assert.equal(parallax[0].source, 'manual');
  });

  it('rejects conflicting direct parallax and horizontal-parallax inputs', () => {
    assert.throws(() => correctSextantAltitude({
      ...base,
      parallaxCorrection: { valueMinutes: 0.4, source: 'manual' },
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed',
    }), /either a direct parallax-in-altitude correction or horizontal parallax/);
  });

  it('rejects a corrected altitude outside the supported output range', () => {
    assert.throws(() => correctSextantAltitude({
      ...base,
      hsDegrees: 90,
      parallaxCorrection: { valueMinutes: 120, source: 'manual' },
    }), /Observed altitude/);
    assert.throws(() => correctSextantAltitude({
      ...base,
      hsDegrees: 0,
      heightOfEyeMeters: 9,
      refractionCorrection: { valueMinutes: -60, source: 'manual' },
    }), /Observed altitude/);
  });

  it('rejects malformed additional correction collections and values', () => {
    assert.throws(() => correctSextantAltitude({
      ...base,
      additionalCorrections: Array.from({ length: 11 }, (_, index) => ({
        label: 'Extra ' + index, valueMinutes: 0, source: 'manual' as const,
      })),
    }), /At most 10/);
    assert.throws(() => correctSextantAltitude({
      ...base,
      additionalCorrections: [{ label: '   ', valueMinutes: 0, source: 'manual' }],
    }), /label of 1 to 80/);
    assert.throws(() => correctSextantAltitude({
      ...base,
      additionalCorrections: [{ label: 'Extra', valueMinutes: Number.POSITIVE_INFINITY, source: 'manual' }],
    }), RangeError);
  });
});

describe('sight correction engine — ledger and symmetry contracts', () => {
  it('keeps parallax symmetric about the horizon and maximal at the horizon', () => {
    const hp = 57.5;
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

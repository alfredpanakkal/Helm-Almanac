import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';

describe('complete lunar limb worked calculations', () => {
  const common = {
    body: 'moon' as const,
    hsDegrees: 30,
    indexCorrectionMinutes: 0.4,
    heightOfEyeMeters: 10,
    horizontalParallaxMinutes: 57.5,
    horizontalParallaxSource: 'computed' as const,
    semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
  };

  it('checks the complete US lower-limb calculation', () => {
    const result = correctSextantAltitude({ ...common, limb: 'lower' });
    const dip = result.corrections.find(item => item.kind === 'dip')!.valueMinutes;
    const refraction = result.corrections.find(item => item.kind === 'refraction')!.valueMinutes;
    const parallax = result.corrections.find(item => item.kind === 'parallax')!.valueMinutes;
    const sd = result.corrections.find(item => item.label === 'Geocentric semidiameter (lower limb)')!.valueMinutes;
    const augmentation = result.corrections.find(item => item.label === 'Lunar semidiameter augmentation')!.valueMinutes;

    assert.ok(Math.abs(dip - (-5.5656086819)) < 1e-9);
    assert.ok(Math.abs(refraction - (-1.7232226086)) < 1e-9);
    assert.ok(Math.abs(parallax - 49.8390266643) < 1e-9);
    assert.equal(sd, 15.7);
    assert.ok(Math.abs(augmentation - 0.1337320026) < 1e-9);
    assert.ok(Math.abs(result.mainCorrectionMinutes - 63.9495360584) < 1e-9);
    assert.ok(Math.abs(result.totalCorrectionMinutes - 58.7839273765) < 1e-9);
    assert.ok(Math.abs(result.hoDegrees - 30.9797321229) < 1e-10);
  });

  it('checks the complete US upper-limb calculation with reversed limb signs', () => {
    const result = correctSextantAltitude({ ...common, limb: 'upper' });
    const sd = result.corrections.find(item => item.label === 'Geocentric semidiameter (upper limb)')!.valueMinutes;
    const augmentation = result.corrections.find(item => item.label === 'Lunar semidiameter augmentation')!.valueMinutes;

    assert.equal(sd, -15.7);
    assert.ok(Math.abs(augmentation - (-0.1337320026)) < 1e-9);
    assert.ok(Math.abs(result.mainCorrectionMinutes - 32.2820720531) < 1e-9);
    assert.ok(Math.abs(result.totalCorrectionMinutes - 27.1164633712) < 1e-9);
    assert.ok(Math.abs(result.hoDegrees - 30.4519410562) < 1e-10);
  });

  it('checks the complete UK lower-limb calculation without US augmentation', () => {
    const result = correctSextantAltitude({
      ...common,
      limb: 'lower',
      correctionConvention: 'uk',
      semidiameter: { magnitudeMinutes: 15.663, source: 'computed' },
    });
    const sd = result.corrections.find(item => item.label === 'UK lunar semidiameter (lower limb)')!.valueMinutes;

    assert.ok(Math.abs(sd - 15.663) < 1e-12);
    assert.equal(result.corrections.some(item => item.label === 'Lunar semidiameter augmentation'), false);
    assert.ok(Math.abs(result.mainCorrectionMinutes - 63.7788040557) < 1e-9);
    assert.ok(Math.abs(result.totalCorrectionMinutes - 58.6131953738) < 1e-9);
    assert.ok(Math.abs(result.hoDegrees - 30.9768865896) < 1e-10);
  });

  it('checks the complete UK upper-limb calculation and convention separation', () => {
    const result = correctSextantAltitude({
      ...common,
      limb: 'upper',
      correctionConvention: 'uk',
      semidiameter: { magnitudeMinutes: 15.663, source: 'computed' },
    });
    const sd = result.corrections.find(item => item.label === 'UK lunar semidiameter (upper limb)')!.valueMinutes;

    assert.ok(Math.abs(sd - (-15.663)) < 1e-12);
    assert.equal(result.corrections.some(item => item.label === 'Lunar semidiameter augmentation'), false);
    assert.ok(Math.abs(result.mainCorrectionMinutes - 32.4528040557) < 1e-9);
    assert.ok(Math.abs(result.totalCorrectionMinutes - 27.2871953738) < 1e-9);
    assert.ok(Math.abs(result.hoDegrees - 30.4547865896) < 1e-10);
  });
});

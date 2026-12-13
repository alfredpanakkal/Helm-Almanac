import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';

describe('US and UK correction convention cross-checks', () => {
  it('keeps the solar limb calculation identical where both conventions share the same inputs', () => {
    const common = {
      body: 'sun' as const,
      limb: 'lower' as const,
      hsDegrees: 42,
      indexCorrectionMinutes: 0.6,
      heightOfEyeMeters: 8,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed' as const,
      semidiameter: { magnitudeMinutes: 16.1, source: 'computed' as const },
    };
    const us = correctSextantAltitude({ ...common, correctionConvention: 'us' });
    const uk = correctSextantAltitude({ ...common, correctionConvention: 'uk' });

    assert.equal(us.haDegrees, uk.haDegrees);
    assert.equal(us.mainCorrectionMinutes, uk.mainCorrectionMinutes);
    assert.equal(us.totalCorrectionMinutes, uk.totalCorrectionMinutes);
    assert.equal(us.hoDegrees, uk.hoDegrees);
    assert.deepEqual(us.corrections, uk.corrections);
  });

  it('applies planetary parallax for UK Venus/Mars but not Jupiter/Saturn', () => {
    const common = {
      body: 'planet' as const,
      limb: 'center' as const,
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 5,
      horizontalParallaxSource: 'computed' as const,
      refractionCorrection: { valueMinutes: 0, source: 'manual' as const },
    };
    const applicable = correctSextantAltitude({
      ...common,
      correctionConvention: 'uk',
      planetParallaxApplicable: true,
    });
    const notApplicable = correctSextantAltitude({
      ...common,
      correctionConvention: 'uk',
      planetParallaxApplicable: false,
    });

    assert.ok(applicable.corrections.find(item => item.kind === 'parallax')!.valueMinutes > 0);
    assert.equal(notApplicable.corrections.find(item => item.kind === 'parallax')!.valueMinutes, 0);
    assert.ok(applicable.hoDegrees > notApplicable.hoDegrees);
  });

  it('does not silently treat an unspecified UK planetary applicability as either case', () => {
    assert.throws(() => correctSextantAltitude({
      body: 'planet',
      correctionConvention: 'uk',
      limb: 'center',
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 5,
      horizontalParallaxSource: 'computed',
    }), /must explicitly identify whether parallax applies/);
  });

  it('keeps lunar augmentation exclusive to the US convention', () => {
    const common = {
      body: 'moon' as const,
      limb: 'lower' as const,
      hsDegrees: 32,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 5,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed' as const,
      semidiameter: { magnitudeMinutes: 15.663, source: 'computed' as const },
      refractionCorrection: { valueMinutes: 0, source: 'manual' as const },
    };
    const us = correctSextantAltitude({ ...common, correctionConvention: 'us' });
    const uk = correctSextantAltitude({ ...common, correctionConvention: 'uk' });

    assert.ok(us.corrections.some(item => item.label === 'Lunar semidiameter augmentation'));
    assert.equal(uk.corrections.some(item => item.label === 'Lunar semidiameter augmentation'), false);
    assert.equal(uk.corrections.find(item => item.label === 'UK lunar semidiameter (lower limb)')!.valueMinutes, 15.663);
    assert.ok(us.hoDegrees > uk.hoDegrees);
  });
});

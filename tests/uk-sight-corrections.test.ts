import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';

describe('UK body-specific total correction convention', () => {
  it('reports the Sun main correction separately from index error and dip', () => {
    const result = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'sun',
      limb: 'lower',
      hsDegrees: 63 + 2 / 60,
      indexCorrectionMinutes: -2,
      heightOfEyeMeters: 9,
      pressureHpa: 1010,
      temperatureCelsius: 10,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 16, source: 'computed' },
    });

    const refraction = result.corrections.find(item => item.kind === 'refraction')!.valueMinutes;
    const parallax = result.corrections.find(item => item.kind === 'parallax')!.valueMinutes;
    const semidiameter = result.corrections.find(item => item.label.includes('semidiameter'))!.valueMinutes;
    assert.equal(semidiameter, 16);
    assert.ok(parallax > 0);
    // Independent direct-formula check: Ha 62°54.72′, refraction −0.5091′,
    // parallax +0.0683′ and lower-limb SD +16′.
    assert.ok(Math.abs(result.mainCorrectionMinutes - 15.5592) < 0.002);
    assert.ok(Math.abs(result.mainCorrectionMinutes - (refraction + parallax + semidiameter)) < 1e-12);
    assert.ok(Math.abs(result.totalCorrectionMinutes - (result.mainCorrectionMinutes - 2 - 1.76 * 3)) < 1e-10);
  });

  it('requires HP or a supplied parallax correction for UK Sun sights', () => {
    const base = {
      correctionConvention: 'uk' as const,
      body: 'sun' as const,
      limb: 'center' as const,
      hsDegrees: 40,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
    };
    assert.throws(() => correctSextantAltitude(base), /UK Sun sights require positive horizontal parallax/);
    assert.throws(() => correctSextantAltitude({
      ...base, horizontalParallaxMinutes: 0, horizontalParallaxSource: 'computed',
    }), /UK Sun sights require positive horizontal parallax/);
  });

  it('subtracts Sun upper-limb semidiameter in the UK convention', () => {
    const result = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'sun',
      limb: 'upper',
      hsDegrees: 40,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 16, source: 'computed' },
    });
    assert.equal(result.corrections.find(item => item.label.includes('semidiameter'))!.valueMinutes, -16);
  });

  it('does not apply the US lunar augmentation in the UK correction convention', () => {
    const input = {
      body: 'moon' as const,
      limb: 'lower' as const,
      hsDegrees: 30,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 5,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed' as const,
      semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
    };
    const uk = correctSextantAltitude({ ...input, correctionConvention: 'uk' });
    const ukUpper = correctSextantAltitude({ ...input, limb: 'upper', correctionConvention: 'uk' });
    const us = correctSextantAltitude({ ...input, correctionConvention: 'us' });

    assert.equal(uk.corrections.some(item => item.label === 'Lunar semidiameter augmentation'), false);
    assert.equal(uk.corrections.some(item => item.label === 'UK lunar semidiameter (lower limb)'), true);
    assert.equal(uk.corrections.find(item => item.label === 'UK lunar semidiameter (lower limb)')!.valueMinutes, 15.7);
    assert.equal(ukUpper.corrections.find(item => item.label === 'UK lunar semidiameter (upper limb)')!.valueMinutes, -15.7);
    // Independent direct-formula check: −1.7218′ refraction +49.8288′
    // parallax in altitude +15.7′ lower-limb semidiameter.
    assert.ok(Math.abs(uk.mainCorrectionMinutes - 63.80695) < 0.002);
    assert.ok(us.corrections.some(item => item.label === 'Lunar semidiameter augmentation'));
    const ukMain = uk.corrections
      .filter(item => item.kind !== 'index' && item.kind !== 'dip')
      .reduce((sum, item) => sum + item.valueMinutes, 0);
    assert.ok(Math.abs(uk.mainCorrectionMinutes - ukMain) < 1e-12);
  });

  it('uses refraction alone for stars and omits Jupiter/Saturn parallax', () => {
    const star = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'star',
      limb: 'not-applicable',
      hsDegrees: 35,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
    });
    assert.equal(star.mainCorrectionMinutes,
      star.corrections.find(item => item.kind === 'refraction')!.valueMinutes);

    const jupiter = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'planet',
      planetParallaxApplicable: false,
      limb: 'center',
      hsDegrees: 35,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 0.02,
      horizontalParallaxSource: 'computed',
    });
    assert.equal(jupiter.corrections.find(item => item.kind === 'parallax')!.valueMinutes, 0);
  });

  it('rejects a non-zero manual parallax override for UK Jupiter/Saturn sights', () => {
    assert.throws(() => correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'planet',
      planetParallaxApplicable: false,
      limb: 'center',
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      parallaxCorrection: { valueMinutes: 0.1, source: 'manual' },
    }), /does not apply parallax to Jupiter or Saturn/);
  });

  it('requires explicit planet identity applicability in the UK convention', () => {
    assert.throws(() => correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'planet',
      limb: 'center',
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 5,
      horizontalParallaxSource: 'computed',
    }), /must explicitly identify whether parallax applies/);
  });

  it('requires HP or a supplied parallax correction for UK Venus/Mars sights', () => {
    const base = {
      correctionConvention: 'uk' as const,
      body: 'planet' as const,
      planetParallaxApplicable: true,
      limb: 'center' as const,
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
    };
    assert.throws(() => correctSextantAltitude(base), /require positive horizontal parallax/);
    assert.throws(() => correctSextantAltitude({
      ...base, horizontalParallaxMinutes: 0, horizontalParallaxSource: 'computed',
    }), /require positive horizontal parallax/);
  });

  it('applies horizontal parallax to Venus and Mars in the UK convention', () => {
    const result = correctSextantAltitude({
      correctionConvention: 'uk',
      body: 'planet',
      planetParallaxApplicable: true,
      limb: 'center',
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 5,
      horizontalParallaxSource: 'computed',
    });
    assert.ok(result.corrections.find(item => item.kind === 'parallax')!.valueMinutes > 0);
  });

  it('preserves the US correction sequence when no convention is selected', () => {
    const input = {
      body: 'moon' as const,
      limb: 'lower' as const,
      hsDegrees: 30,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 5,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed' as const,
      semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
    };
    const implicitUs = correctSextantAltitude(input);
    const explicitUs = correctSextantAltitude({ ...input, correctionConvention: 'us' });
    assert.equal(implicitUs.hoDegrees, explicitUs.hoDegrees);
    assert.equal(implicitUs.totalCorrectionMinutes, explicitUs.totalCorrectionMinutes);
  });
});

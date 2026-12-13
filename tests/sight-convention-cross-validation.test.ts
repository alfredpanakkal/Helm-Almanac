import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';

function assertNear(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Number.isFinite(actual), label + ' must be finite; got ' + actual);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual);
}

const common = {
  hsDegrees: 40,
  indexCorrectionMinutes: 0.6,
  heightOfEyeMeters: 6,
  pressureHpa: 1010,
  temperatureCelsius: 10,
};

describe('US/UK correction convention cross-validation', () => {
  it('keeps Sun lower- and upper-limb correction magnitudes aligned', () => {
    for (const limb of ['lower', 'upper'] as const) {
      const input = {
        ...common,
        body: 'sun' as const,
        limb,
        horizontalParallaxMinutes: 0.15,
        horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 16.0, source: 'computed' as const },
      };
      const us = correctSextantAltitude({ ...input, correctionConvention: 'us' });
      const uk = correctSextantAltitude({ ...input, correctionConvention: 'uk' });
      assertNear(us.haDegrees, uk.haDegrees, 1e-12, 'Sun Ha');
      assertNear(us.mainCorrectionMinutes, uk.mainCorrectionMinutes, 1e-12, 'Sun main correction');
      assertNear(us.hoDegrees, uk.hoDegrees, 1e-12, 'Sun Ho');
    }
  });

  it('isolates the signed US lunar augmentation difference when SD and HP match', () => {
    for (const limb of ['lower', 'upper'] as const) {
      const input = {
        ...common,
        body: 'moon' as const,
        limb,
        horizontalParallaxMinutes: 57.5,
        horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
      };
      const us = correctSextantAltitude({ ...input, correctionConvention: 'us' });
      const uk = correctSextantAltitude({ ...input, correctionConvention: 'uk' });
      const usAugmentation = us.corrections.find(item => item.label === 'Lunar semidiameter augmentation')!.valueMinutes;
      assertNear(us.mainCorrectionMinutes - uk.mainCorrectionMinutes,
        usAugmentation, 1e-10, limb + ' lunar convention difference');
      assert.equal(uk.corrections.some(item => item.label === 'Lunar semidiameter augmentation'), false);
      assertNear(us.haDegrees, uk.haDegrees, 1e-12, 'Moon Ha');
    }
  });

  it('keeps Venus and Mars parallax aligned when applicability is true', () => {
    for (const planet of ['venus', 'mars'] as const) {
      const input = {
        ...common,
        body: 'planet' as const,
        limb: 'center' as const,
        horizontalParallaxMinutes: 0.5,
        horizontalParallaxSource: 'computed' as const,
      };
      const us = correctSextantAltitude({ ...input, correctionConvention: 'us' });
      const uk = correctSextantAltitude({
        ...input, correctionConvention: 'uk', planetParallaxApplicable: true,
      });
      assertNear(us.mainCorrectionMinutes, uk.mainCorrectionMinutes, 1e-12, planet + ' main correction');
      assertNear(us.hoDegrees, uk.hoDegrees, 1e-12, planet + ' Ho');
    }
  });

  it('makes the Jupiter/Saturn parallax convention difference explicit', () => {
    for (const planet of ['jupiter', 'saturn'] as const) {
      const input = {
        ...common,
        body: 'planet' as const,
        limb: 'center' as const,
        horizontalParallaxMinutes: 0.02,
        horizontalParallaxSource: 'computed' as const,
      };
      const us = correctSextantAltitude({ ...input, correctionConvention: 'us' });
      const uk = correctSextantAltitude({
        ...input, correctionConvention: 'uk', planetParallaxApplicable: false,
      });
      const usParallax = us.corrections.find(item => item.kind === 'parallax')!.valueMinutes;
      const ukParallax = uk.corrections.find(item => item.kind === 'parallax')!.valueMinutes;
      assert.ok(usParallax > 0, planet + ' US parallax');
      assert.equal(ukParallax, 0, planet + ' UK parallax');
      assertNear(us.mainCorrectionMinutes - uk.mainCorrectionMinutes,
        usParallax, 1e-12, planet + ' convention difference');
    }
  });

  it('keeps star correction results convention-neutral', () => {
    const input = {
      ...common,
      body: 'star' as const,
      limb: 'not-applicable' as const,
    };
    const us = correctSextantAltitude({ ...input, correctionConvention: 'us' });
    const uk = correctSextantAltitude({ ...input, correctionConvention: 'uk' });
    assertNear(us.haDegrees, uk.haDegrees, 1e-12, 'star Ha');
    assertNear(us.mainCorrectionMinutes, uk.mainCorrectionMinutes, 1e-12, 'star main correction');
    assertNear(us.hoDegrees, uk.hoDegrees, 1e-12, 'star Ho');
  });
});

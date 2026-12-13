import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';
import { reverseSextantReading } from '../src/utils/sightCalculations/reverseCalculations';

describe('forward and reverse sextant-reading consistency', () => {
  const cases = [
    {
      name: 'star with supplied tabular refraction',
      input: {
        body: 'star' as const,
        limb: 'not-applicable' as const,
        indexCorrectionMinutes: -0.7,
        heightOfEyeMeters: 12,
        refractionCorrection: { valueMinutes: -1.1, source: 'nautical-almanac' as const },
      },
      hs: 34.25,
    },
    {
      name: 'Sun lower limb with computed HP and SD',
      input: {
        body: 'sun' as const,
        limb: 'lower' as const,
        indexCorrectionMinutes: 0.8,
        heightOfEyeMeters: 8,
        horizontalParallaxMinutes: 0.15,
        horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 16.1, source: 'computed' as const },
      },
      hs: 42.5,
    },
    {
      name: 'Moon lower limb under the US convention',
      input: {
        body: 'moon' as const,
        correctionConvention: 'us' as const,
        limb: 'lower' as const,
        indexCorrectionMinutes: 0.3,
        heightOfEyeMeters: 10,
        horizontalParallaxMinutes: 57.5,
        horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
      },
      hs: 28.75,
    },
    {
      name: 'Moon lower limb under the UK convention',
      input: {
        body: 'moon' as const,
        correctionConvention: 'uk' as const,
        limb: 'lower' as const,
        indexCorrectionMinutes: 0.3,
        heightOfEyeMeters: 10,
        horizontalParallaxMinutes: 57.5,
        horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 15.663, source: 'computed' as const },
      },
      hs: 28.75,
    },
  ];

  for (const testCase of cases) {
    it('recovers Hs from Ho for ' + testCase.name, () => {
      const forward = correctSextantAltitude({
        ...testCase.input,
        hsDegrees: testCase.hs,
      });
      const reverse = reverseSextantReading({
        ...testCase.input,
        targetHoDegrees: forward.hoDegrees,
      });

      assert.ok(Math.abs(reverse.hsDegrees - testCase.hs) < 1e-7,
        'reverse Hs was ' + reverse.hsDegrees + '°');
      assert.ok(Math.abs(reverse.corrected.hoDegrees - forward.hoDegrees) < 1e-8);
      assert.ok(Math.abs(
        reverse.corrected.totalCorrectionMinutes - forward.totalCorrectionMinutes,
      ) < 1e-7);
    });
  }

  it('rejects a target altitude that cannot be produced within the valid Hs domain', () => {
    assert.throws(() => reverseSextantReading({
      body: 'star',
      limb: 'not-applicable',
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      refractionCorrection: { valueMinutes: -60, source: 'manual' },
      targetHoDegrees: 90,
    }), RangeError);
  });
});

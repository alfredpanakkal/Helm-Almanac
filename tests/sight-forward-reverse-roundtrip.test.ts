import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';
import { reverseSextantReading } from '../src/utils/sightCalculations/reverseCalculations';
import { CorrectSextantAltitudeInput } from '../src/utils/sightCalculations/types';

const cases: Array<{ name: string; input: CorrectSextantAltitudeInput }> = [
  {
    name: 'Sun lower limb, US',
    input: {
      correctionConvention: 'us', body: 'sun', limb: 'lower', hsDegrees: 42.125,
      indexCorrectionMinutes: 1.1, heightOfEyeMeters: 8,
      pressureHpa: 1005, temperatureCelsius: 14,
      horizontalParallaxMinutes: 0.15, horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 16.05, source: 'computed' },
    },
  },
  {
    name: 'Sun upper limb, UK',
    input: {
      correctionConvention: 'uk', body: 'sun', limb: 'upper', hsDegrees: 38.75,
      indexCorrectionMinutes: -0.7, heightOfEyeMeters: 12,
      pressureHpa: 1020, temperatureCelsius: 5,
      horizontalParallaxMinutes: 0.15, horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 16.1, source: 'computed' },
    },
  },
  {
    name: 'Moon lower limb, US',
    input: {
      correctionConvention: 'us', body: 'moon', limb: 'lower', hsDegrees: 35.25,
      indexCorrectionMinutes: 1.2, heightOfEyeMeters: 9,
      pressureHpa: 1010, temperatureCelsius: 10,
      horizontalParallaxMinutes: 57.5, horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 15.7, source: 'computed' },
    },
  },
  {
    name: 'Moon upper limb, UK',
    input: {
      correctionConvention: 'uk', body: 'moon', limb: 'upper', hsDegrees: 28.5,
      indexCorrectionMinutes: -0.4, heightOfEyeMeters: 5,
      pressureHpa: 990, temperatureCelsius: 18,
      horizontalParallaxMinutes: 58.1, horizontalParallaxSource: 'computed',
      semidiameter: { magnitudeMinutes: 15.83, source: 'computed' },
    },
  },
  {
    name: 'Venus centre, UK',
    input: {
      correctionConvention: 'uk', body: 'planet', planetParallaxApplicable: true,
      limb: 'center', hsDegrees: 42.4, indexCorrectionMinutes: -0.8,
      heightOfEyeMeters: 8, pressureHpa: 1010, temperatureCelsius: 10,
      horizontalParallaxMinutes: 0.5, horizontalParallaxSource: 'computed',
    },
  },
];

describe('forward/reverse sextant altitude consistency', () => {
  for (const testCase of cases) {
    it('recovers Hs and the correction ledger for ' + testCase.name, () => {
      const forward = correctSextantAltitude(testCase.input);
      const { hsDegrees: _hs, ...correctionInput } = testCase.input;
      const reverse = reverseSextantReading({
        ...correctionInput,
        targetHoDegrees: forward.hoDegrees,
      });

      assert.ok(Math.abs(reverse.hsDegrees - testCase.input.hsDegrees) < 1e-7,
        testCase.name + ' recovered Hs: ' + reverse.hsDegrees);
      assert.ok(Math.abs(reverse.corrected.hoDegrees - forward.hoDegrees) < 1e-8,
        testCase.name + ' recovered Ho');
      assert.equal(reverse.corrected.corrections.length, forward.corrections.length);
      for (let index = 0; index < forward.corrections.length; index += 1) {
        assert.equal(reverse.corrected.corrections[index].kind, forward.corrections[index].kind);
        assert.ok(Math.abs(
          reverse.corrected.corrections[index].valueMinutes -
          forward.corrections[index].valueMinutes,
        ) < 1e-7, testCase.name + ' correction ' + index);
      }
    });
  }

  it('round-trips supplied refraction and parallax overrides without adding computed duplicates', () => {
    const input = {
      body: 'sun' as const,
      limb: 'center' as const,
      hsDegrees: 25.75,
      indexCorrectionMinutes: 0.25,
      heightOfEyeMeters: 4,
      refractionCorrection: { valueMinutes: -1.4, source: 'manual' as const },
      parallaxCorrection: { valueMinutes: 0.08, source: 'manual' as const },
    };
    const forward = correctSextantAltitude(input);
    const reverse = reverseSextantReading({
      body: input.body,
      limb: input.limb,
      indexCorrectionMinutes: input.indexCorrectionMinutes,
      heightOfEyeMeters: input.heightOfEyeMeters,
      refractionCorrection: input.refractionCorrection,
      parallaxCorrection: input.parallaxCorrection,
      targetHoDegrees: forward.hoDegrees,
    });

    assert.ok(Math.abs(reverse.hsDegrees - input.hsDegrees) < 1e-7);
    assert.equal(reverse.corrected.corrections.filter(item => item.kind === 'refraction').length, 1);
    assert.equal(reverse.corrected.corrections.filter(item => item.kind === 'parallax').length, 1);
    assert.equal(reverse.corrected.corrections.find(item => item.kind === 'refraction')!.source, 'manual');
    assert.equal(reverse.corrected.corrections.find(item => item.kind === 'parallax')!.source, 'manual');
  });

  it('rejects a target Ho that cannot be produced by the supplied correction inputs', () => {
    assert.throws(() => reverseSextantReading({
      body: 'star',
      limb: 'not-applicable',
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      refractionCorrection: { valueMinutes: -1, source: 'manual' },
      targetHoDegrees: 90,
    }), /No valid sextant altitude/);
  });
});

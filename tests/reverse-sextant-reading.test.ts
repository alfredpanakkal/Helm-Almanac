import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';
import { reverseSextantReading } from '../src/utils/sightCalculations/reverseCalculations';

describe('reverse sextant reading integration', () => {
  it('recovers the original Hs using the shared correction engine', () => {
    const input = {
      body: 'sun' as const,
      limb: 'lower' as const,
      hsDegrees: 42.1234,
      indexCorrectionMinutes: 1.2,
      heightOfEyeMeters: 10,
      pressureHpa: 1010,
      temperatureCelsius: 10,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed' as const,
      semidiameter: { magnitudeMinutes: 16.1, source: 'computed' as const },
    };
    const forward = correctSextantAltitude(input);
    const reverse = reverseSextantReading({
      body: input.body,
      limb: input.limb,
      indexCorrectionMinutes: input.indexCorrectionMinutes,
      heightOfEyeMeters: input.heightOfEyeMeters,
      pressureHpa: input.pressureHpa,
      temperatureCelsius: input.temperatureCelsius,
      horizontalParallaxMinutes: input.horizontalParallaxMinutes,
      horizontalParallaxSource: input.horizontalParallaxSource,
      semidiameter: input.semidiameter,
      targetHoDegrees: forward.hoDegrees,
    });
    assert.ok(Math.abs(reverse.hsDegrees - input.hsDegrees) < 1e-7);
    assert.ok(Math.abs(reverse.corrected.hoDegrees - forward.hoDegrees) < 1e-8);
  });
});

describe('reverse sextant reading with UK corrections', () => {
  it('round-trips the UK total-correction workflow', () => {
    const input = {
      body: 'sun' as const,
      correctionConvention: 'uk' as const,
      limb: 'lower' as const,
      hsDegrees: 42.1234,
      indexCorrectionMinutes: 1.2,
      heightOfEyeMeters: 10,
      pressureHpa: 1010,
      temperatureCelsius: 10,
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'computed' as const,
      semidiameter: { magnitudeMinutes: 16.1, source: 'computed' as const },
    };
    const forward = correctSextantAltitude(input);
    const reverse = reverseSextantReading({
      body: input.body,
      correctionConvention: input.correctionConvention,
      limb: input.limb,
      indexCorrectionMinutes: input.indexCorrectionMinutes,
      heightOfEyeMeters: input.heightOfEyeMeters,
      pressureHpa: input.pressureHpa,
      temperatureCelsius: input.temperatureCelsius,
      horizontalParallaxMinutes: input.horizontalParallaxMinutes,
      horizontalParallaxSource: input.horizontalParallaxSource,
      semidiameter: input.semidiameter,
      targetHoDegrees: forward.hoDegrees,
    });
    assert.ok(Math.abs(reverse.hsDegrees - input.hsDegrees) < 1e-7);
    assert.ok(Math.abs(reverse.corrected.hoDegrees - forward.hoDegrees) < 1e-8);
  });
});

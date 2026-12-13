import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';

describe('atmospheric correction integration isolation', () => {
  it('changes only refraction when pressure or temperature changes', () => {
    const base = {
      body: 'planet' as const,
      limb: 'not-applicable' as const,
      hsDegrees: 20,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed' as const,
    };
    const standard = correctSextantAltitude({
      ...base, pressureHpa: 1010, temperatureCelsius: 10,
    });
    const highPressure = correctSextantAltitude({
      ...base, pressureHpa: 1030, temperatureCelsius: 10,
    });
    const warm = correctSextantAltitude({
      ...base, pressureHpa: 1010, temperatureCelsius: 25,
    });
    const value = (result: typeof standard, kind: 'refraction' | 'parallax' | 'dip') =>
      result.corrections.find(item => item.kind === kind)!.valueMinutes;

    assert.ok(value(highPressure, 'refraction') < value(standard, 'refraction'));
    assert.ok(value(warm, 'refraction') > value(standard, 'refraction'));
    assert.equal(value(highPressure, 'parallax'), value(standard, 'parallax'));
    assert.equal(value(warm, 'parallax'), value(standard, 'parallax'));
    assert.equal(value(highPressure, 'dip'), value(standard, 'dip'));
    assert.equal(value(warm, 'dip'), value(standard, 'dip'));
  });
});

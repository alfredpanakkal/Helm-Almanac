import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

describe('atmospheric inputs through the complete sight correction workflow', () => {
  it('evaluates refraction at apparent altitude after index error and dip', () => {
    const hs = 12;
    const indexMinutes = 1.2;
    const heightOfEye = 9;
    const ha = hs + (indexMinutes - 1.76 * 3) / 60;
    const expectedRefraction = -calculateRefractionMagnitudeMinutes(ha, 995, 18);
    const result = correctSextantAltitude({
      body: 'planet',
      limb: 'not-applicable',
      hsDegrees: hs,
      indexCorrectionMinutes: indexMinutes,
      heightOfEyeMeters: heightOfEye,
      pressureHpa: 995,
      temperatureCelsius: 18,
      parallaxCorrection: { valueMinutes: 0, source: 'manual' },
    });
    const actual = result.corrections.find(item => item.kind === 'refraction')!.valueMinutes;

    assert.ok(Math.abs(result.haDegrees - ha) < 1e-12);
    assert.ok(Math.abs(actual - expectedRefraction) < 1e-12);
  });

  it('changes only the refraction component when pressure or temperature changes', () => {
    const base = {
      body: 'planet' as const,
      limb: 'not-applicable' as const,
      hsDegrees: 20,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      parallaxCorrection: { valueMinutes: 0, source: 'manual' as const },
    };
    const standard = correctSextantAltitude({ ...base, pressureHpa: 1010, temperatureCelsius: 10 });
    const highPressure = correctSextantAltitude({ ...base, pressureHpa: 1030, temperatureCelsius: 10 });
    const warm = correctSextantAltitude({ ...base, pressureHpa: 1010, temperatureCelsius: 25 });
    const correction = (result: typeof standard) =>
      result.corrections.find(item => item.kind === 'refraction')!.valueMinutes;

    assert.ok(correction(highPressure) < correction(standard));
    assert.ok(correction(warm) > correction(standard));
    assert.equal(
      highPressure.corrections.find(item => item.kind === 'parallax')!.valueMinutes,
      standard.corrections.find(item => item.kind === 'parallax')!.valueMinutes,
    );
    assert.equal(
      warm.corrections.find(item => item.kind === 'dip')!.valueMinutes,
      standard.corrections.find(item => item.kind === 'dip')!.valueMinutes,
    );
  });

  it('uses a supplied refraction correction without applying atmospheric defaults', () => {
    const result = correctSextantAltitude({
      body: 'planet',
      limb: 'not-applicable',
      hsDegrees: 8,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      refractionCorrection: { valueMinutes: -1.25, source: 'manual' },
      parallaxCorrection: { valueMinutes: 0, source: 'manual' },
    });

    assert.equal(result.corrections.filter(item => item.kind === 'refraction').length, 1);
    assert.equal(result.corrections.find(item => item.kind === 'refraction')!.valueMinutes, -1.25);
    assert.equal(result.warnings.some(item => item.code === 'APPROXIMATE_REFRACTION'), false);
    assert.equal(result.warnings.some(item => item.code === 'STANDARD_ATMOSPHERE_ASSUMED'), false);
  });

  it('reports which atmospheric inputs were defaulted', () => {
    const pressureOnly = correctSextantAltitude({
      body: 'planet',
      limb: 'not-applicable',
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      pressureHpa: 1000,
      parallaxCorrection: { valueMinutes: 0, source: 'manual' },
    });
    const warning = pressureOnly.warnings.find(item => item.code === 'STANDARD_ATMOSPHERE_ASSUMED');

    assert.ok(warning);
    assert.match(warning.message, /temperature was defaulted/);
    assert.doesNotMatch(warning.message, /pressure was defaulted/);
  });

  it('rejects atmospheric values outside the declared operating envelope', () => {
    const base = {
      body: 'planet' as const,
      limb: 'not-applicable' as const,
      hsDegrees: 25,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
      parallaxCorrection: { valueMinutes: 0, source: 'manual' as const },
    };
    assert.throws(() => correctSextantAltitude({ ...base, pressureHpa: 799 }), RangeError);
    assert.throws(() => correctSextantAltitude({ ...base, pressureHpa: 1101 }), RangeError);
    assert.throws(() => correctSextantAltitude({ ...base, temperatureCelsius: -81 }), RangeError);
    assert.throws(() => correctSextantAltitude({ ...base, temperatureCelsius: 61 }), RangeError);
  });
});

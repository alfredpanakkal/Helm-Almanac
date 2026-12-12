import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoonSemidiameterAugmentationMinutes,
  calculateParallaxInAltitudeMinutes,
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

describe('dip and sextant altitude correction', () => {
  it('applies signed index correction and dip before astronomical corrections', () => {
    const result = correctSextantAltitude({
      body: 'star',
      limb: 'not-applicable',
      hsDegrees: 45 + 12.6 / 60,
      indexCorrectionMinutes: 2,
      heightOfEyeMeters: 9,
      refractionCorrection: { valueMinutes: -1, source: 'nautical-almanac' },
    });

    assert.ok(Math.abs(result.haDegrees - (45 + 9.32 / 60)) < 1e-10);
    assert.ok(Math.abs(result.hoDegrees - (45 + 8.32 / 60)) < 1e-10);
    assert.equal(result.corrections[0].kind, 'index');
    assert.equal(result.corrections[1].kind, 'dip');
    assert.ok(Math.abs(result.corrections[1].valueMinutes + 5.28) < 1e-10);
  });

  it('uses a negative dip correction and zero dip at sea level', () => {
    const result = correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: 20,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 0,
      refractionCorrection: { valueMinutes: 0, source: 'manual' },
    });
    assert.equal(result.corrections[1].valueMinutes, 0);
    assert.equal(Object.is(result.corrections[1].valueMinutes, -0), false);
    assert.equal(result.haDegrees, 20);
  });
});

describe('Bennett refraction approximation', () => {
  it('returns the expected horizon refraction under standard atmosphere', () => {
    const result = calculateRefractionMagnitudeMinutes(0);
    assert.ok(Math.abs(result - 34.48) < 0.15, 'got ' + result);
  });

  it('returns approximately one minute at 45 degrees', () => {
    const result = calculateRefractionMagnitudeMinutes(45);
    assert.ok(Math.abs(result - 0.995) < 0.03, 'got ' + result);
  });

  it('scales refraction with pressure and temperature', () => {
    const standard = calculateRefractionMagnitudeMinutes(10, 1010, 10);
    const highPressure = calculateRefractionMagnitudeMinutes(10, 1020, 10);
    const warm = calculateRefractionMagnitudeMinutes(10, 1010, 20);
    assert.ok(highPressure > standard);
    assert.ok(warm < standard);
    assert.ok(Math.abs(highPressure / standard - 1020 / 1010) < 1e-12);
  });

  it('returns zero at the zenith and rejects invalid atmospheric inputs', () => {
    assert.equal(calculateRefractionMagnitudeMinutes(90), 0);
    const zenithSight = correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: 90,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 0,
    });
    const zenithRefraction = zenithSight.corrections.find(correction => correction.kind === 'refraction')!;
    assert.equal(Object.is(zenithRefraction.valueMinutes, -0), false);
    assert.throws(() => calculateRefractionMagnitudeMinutes(91), RangeError);
    assert.throws(() => calculateRefractionMagnitudeMinutes(10, 700, 10), RangeError);
    assert.throws(() => calculateRefractionMagnitudeMinutes(10, 1010, -300), RangeError);
  });
});

describe('parallax in altitude', () => {
  it('uses horizontal parallax and apparent altitude', () => {
    const horizon = calculateParallaxInAltitudeMinutes(60, 0);
    const highAltitude = calculateParallaxInAltitudeMinutes(60, 60);
    assert.ok(Math.abs(horizon - 60) < 1e-5);
    assert.ok(Math.abs(highAltitude - 30) < 0.01);
    assert.ok(highAltitude < horizon);
  });

  it('rejects impossible inputs', () => {
    assert.throws(() => calculateParallaxInAltitudeMinutes(-1, 20), RangeError);
    assert.throws(() => calculateParallaxInAltitudeMinutes(60, 91), RangeError);
  });
});

describe('body-specific limb and correction rules', () => {
  const base = {
    hsDegrees: 30,
    indexCorrectionMinutes: 0,
    heightOfEyeMeters: 5,
    refractionCorrection: { valueMinutes: -2, source: 'manual' as const },
  };

  it('adds lower-limb and subtracts upper-limb semidiameter', () => {
    const lower = correctSextantAltitude({
      ...base, body: 'sun', limb: 'lower',
      semidiameter: { magnitudeMinutes: 16, source: 'nautical-almanac' },
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'nautical-almanac',
    });
    const upper = correctSextantAltitude({
      ...base, body: 'sun', limb: 'upper',
      semidiameter: { magnitudeMinutes: 16, source: 'nautical-almanac' },
      horizontalParallaxMinutes: 0.15,
      horizontalParallaxSource: 'nautical-almanac',
    });
    const lowerSd = lower.corrections.find(c => c.kind === 'semidiameter')!.valueMinutes;
    const upperSd = upper.corrections.find(c => c.kind === 'semidiameter')!.valueMinutes;
    assert.equal(lowerSd, 16);
    assert.equal(upperSd, -16);
    assert.ok(Math.abs((lower.hoDegrees - upper.hoDegrees) * 60 - 32) < 1e-8);
  });

  it('requires Moon horizontal parallax and limb semidiameter', () => {
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'moon', limb: 'lower',
      semidiameter: { magnitudeMinutes: 15, source: 'nautical-almanac' },
    }), /horizontal parallax/);
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'moon', limb: 'upper', horizontalParallaxMinutes: 58,
      horizontalParallaxSource: 'nautical-almanac',
    }), /semidiameter/);
  });


  it('rejects zero horizontal parallax for the Moon', () => {
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'moon', limb: 'center',
      horizontalParallaxMinutes: 0,
      horizontalParallaxSource: 'nautical-almanac',
    }), /greater than zero/);
  });

  it('does not apply semidiameter to centre sights or stars', () => {
    const sun = correctSextantAltitude({ ...base, body: 'sun', limb: 'center' });
    const star = correctSextantAltitude({
      ...base, body: 'star', limb: 'not-applicable',
    });
    assert.equal(sun.corrections.find(c => c.kind === 'semidiameter')!.valueMinutes, 0);
    assert.equal(star.corrections.find(c => c.kind === 'semidiameter')!.valueMinutes, 0);
    assert.equal(star.corrections.find(c => c.kind === 'parallax')!.valueMinutes, 0);
  });

  it('rejects invalid limb/body combinations and unlabelled limb correction', () => {
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'star', limb: 'lower',
    }), /Star sights/);
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'sun', limb: 'lower',
    }), /semidiameter/);
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'sun', limb: 'center',
      semidiameter: { magnitudeMinutes: 16, source: 'manual' },
    }), /centre/);
  });

  it('keeps manual and Nautical Almanac correction provenance', () => {
    const result = correctSextantAltitude({
      ...base, body: 'moon', limb: 'center',
      refractionCorrection: { valueMinutes: -3.2, source: 'nautical-almanac', note: 'Table value' },
      parallaxCorrection: { valueMinutes: 25, source: 'manual' },
      additionalCorrections: [{ label: 'Additional correction', valueMinutes: 0.2, source: 'manual' }],
    });
    assert.equal(result.corrections.find(c => c.kind === 'refraction')!.source, 'nautical-almanac');
    assert.equal(result.corrections.find(c => c.kind === 'parallax')!.source, 'manual');
    assert.equal(result.corrections.find(c => c.kind === 'additional')!.source, 'manual');
  });

  it('requires provenance for horizontal parallax', () => {
    assert.throws(() => correctSextantAltitude({
      ...base, body: 'sun', limb: 'center', horizontalParallaxMinutes: 0.15,
    }), /source must be identified/);
  });

  it('accepts computed provenance for ephemeris-derived SD and HP', () => {
    const result = correctSextantAltitude({
      ...base,
      body: 'moon',
      limb: 'lower',
      semidiameter: { magnitudeMinutes: 15.7, source: 'computed' },
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'computed',
    });
    assert.equal(result.corrections.find(c => c.label.startsWith('Geocentric semidiameter'))!.source, 'computed');
    assert.equal(result.corrections.find(c => c.kind === 'parallax')!.source, 'computed');
    assert.equal(result.corrections.find(c => c.label === 'Lunar semidiameter augmentation')!.source, 'computed');
  });

  it('calculates lunar semidiameter augmentation from apparent altitude and HP', () => {
    const horizon = calculateMoonSemidiameterAugmentationMinutes(15.7, 57.5, 0);
    const midAltitude = calculateMoonSemidiameterAugmentationMinutes(15.7, 57.5, 45);
    const zenith = calculateMoonSemidiameterAugmentationMinutes(15.7, 57.5, 90);
    assert.ok(horizon >= 0 && horizon < 0.01, 'horizon augmentation: ' + horizon);
    assert.ok(midAltitude > 0.15 && midAltitude < 0.22, '45° augmentation: ' + midAltitude);
    assert.ok(zenith > 0.24 && zenith < 0.30, 'zenith augmentation: ' + zenith);
    assert.ok(horizon < midAltitude && midAltitude < zenith);
  });

  it('adds lunar augmentation to lower limb and subtracts it from upper limb', () => {
    const input = {
      ...base,
      body: 'moon' as const,
      horizontalParallaxMinutes: 57.5,
      horizontalParallaxSource: 'nautical-almanac' as const,
      semidiameter: { magnitudeMinutes: 15.7, source: 'nautical-almanac' as const },
    };
    const lower = correctSextantAltitude({ ...input, limb: 'lower' });
    const upper = correctSextantAltitude({ ...input, limb: 'upper' });
    const lowerAugmentation = lower.corrections.find(c => c.label === 'Lunar semidiameter augmentation')!;
    const upperAugmentation = upper.corrections.find(c => c.label === 'Lunar semidiameter augmentation')!;
    assert.ok(lowerAugmentation.valueMinutes > 0);
    assert.ok(upperAugmentation.valueMinutes < 0);
    assert.equal(lowerAugmentation.source, 'computed');
    assert.ok(Math.abs(lowerAugmentation.valueMinutes + upperAugmentation.valueMinutes) < 1e-12);
  });

  it('preserves default US outputs, correction order and net altitude across body types', () => {
    const cases = [
      {
        body: 'sun' as const, limb: 'lower' as const, hsDegrees: 42,
        indexCorrectionMinutes: 1.2, heightOfEyeMeters: 12,
        horizontalParallaxMinutes: 0.15, horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 16.1, source: 'computed' as const },
      },
      {
        body: 'sun' as const, limb: 'upper' as const, hsDegrees: 42,
        indexCorrectionMinutes: -0.8, heightOfEyeMeters: 8,
        horizontalParallaxMinutes: 0.15, horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 16.1, source: 'computed' as const },
      },
      {
        body: 'moon' as const, limb: 'lower' as const, hsDegrees: 31,
        indexCorrectionMinutes: 0.4, heightOfEyeMeters: 10,
        horizontalParallaxMinutes: 57.5, horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
      },
      {
        body: 'moon' as const, limb: 'upper' as const, hsDegrees: 31,
        indexCorrectionMinutes: 0.4, heightOfEyeMeters: 10,
        horizontalParallaxMinutes: 57.5, horizontalParallaxSource: 'computed' as const,
        semidiameter: { magnitudeMinutes: 15.7, source: 'computed' as const },
      },
      {
        body: 'star' as const, limb: 'not-applicable' as const, hsDegrees: 35,
        indexCorrectionMinutes: 1, heightOfEyeMeters: 12,
      },
      {
        body: 'planet' as const, limb: 'center' as const, hsDegrees: 28,
        indexCorrectionMinutes: -0.5, heightOfEyeMeters: 7,
        horizontalParallaxMinutes: 0.02, horizontalParallaxSource: 'computed' as const,
      },
    ];

    for (const input of cases) {
      const defaultUs = correctSextantAltitude(input);
      const explicitUs = correctSextantAltitude({ ...input, correctionConvention: 'us' });
      assert.deepEqual(defaultUs, explicitUs, input.body + ' default US output changed');

      const mainCorrection = defaultUs.corrections
        .filter(item => item.kind !== 'index' && item.kind !== 'dip')
        .reduce((sum, item) => sum + item.valueMinutes, 0);
      assert.ok(Math.abs(defaultUs.mainCorrectionMinutes - mainCorrection) < 1e-12);
      assert.ok(Math.abs(
        defaultUs.hoDegrees - (input.hsDegrees + defaultUs.totalCorrectionMinutes / 60)
      ) < 1e-12);
    }
  });

  it('marks computed refraction and missing atmosphere inputs as approximate', () => {
    const result = correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: 30,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 5,
    });
    assert.ok(result.warnings.some(w => w.code === 'APPROXIMATE_REFRACTION'));
    assert.ok(result.warnings.some(w => w.code === 'STANDARD_ATMOSPHERE_ASSUMED'));

    const lowSight = correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: 2,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 0,
    });
    assert.ok(lowSight.warnings.some(w => w.code === 'LOW_ALTITUDE_REFRACTION'));
  });
});

describe('input validation', () => {
  it('rejects non-finite and out-of-range observation inputs', () => {
    assert.throws(() => correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: Number.NaN,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 5,
    }), RangeError);
    assert.throws(() => correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: 30,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 250,
    }), RangeError);
    assert.throws(() => correctSextantAltitude({
      body: 'star', limb: 'not-applicable', hsDegrees: 30,
      indexCorrectionMinutes: 0, heightOfEyeMeters: 5,
      refractionCorrection: { valueMinutes: 1, source: 'manual' },
    }), RangeError);
  });
});

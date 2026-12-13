import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRefractionMagnitudeMinutes,
  correctSextantAltitude,
} from '../src/utils/sightCalculations/altitudeCorrections';

function assertNear(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Number.isFinite(actual), label + ' must be finite; got ' + actual);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual);
}

describe('atmospheric refraction — pressure/temperature matrix', () => {
  const altitudes = [0, 5, 15, 30, 45, 60, 80];
  const pressures = [800, 900, 1010, 1050, 1100];
  const temperatures = [-80, -20, 0, 10, 30, 60];

  for (const altitude of altitudes) {
    for (const pressure of pressures) {
      for (const temperature of temperatures) {
        it('scales correctly at ' + altitude + '° / ' + pressure + ' hPa / ' + temperature + '°C', () => {
          const standard = calculateRefractionMagnitudeMinutes(altitude, 1010, 10);
          const actual = calculateRefractionMagnitudeMinutes(altitude, pressure, temperature);
          const expected = standard * (pressure / 1010) * (283 / (273 + temperature));
          assertNear(actual, expected, Math.max(1e-12, expected * 1e-12), 'scaled refraction');
        });
      }
    }
  }

  it('increases with pressure and decreases with temperature at fixed altitude', () => {
    for (const altitude of [0, 5, 15, 30, 45, 60, 80]) {
      const lowPressure = calculateRefractionMagnitudeMinutes(altitude, 800, 10);
      const standardPressure = calculateRefractionMagnitudeMinutes(altitude, 1010, 10);
      const highPressure = calculateRefractionMagnitudeMinutes(altitude, 1100, 10);
      const cold = calculateRefractionMagnitudeMinutes(altitude, 1010, -20);
      const warm = calculateRefractionMagnitudeMinutes(altitude, 1010, 30);
      assert.ok(lowPressure < standardPressure && standardPressure < highPressure,
        'pressure ordering at ' + altitude + '°');
      assert.ok(warm < cold, 'temperature ordering at ' + altitude + '°');
    }
  });

  it('reports which standard-atmosphere inputs were assumed', () => {
    const base = {
      body: 'star' as const,
      limb: 'not-applicable' as const,
      hsDegrees: 30,
      indexCorrectionMinutes: 0,
      heightOfEyeMeters: 0,
    };
    const bothMissing = correctSextantAltitude(base);
    const pressureMissing = correctSextantAltitude({ ...base, temperatureCelsius: 18 });
    const temperatureMissing = correctSextantAltitude({ ...base, pressureHpa: 1000 });
    const bothSupplied = correctSextantAltitude({ ...base, pressureHpa: 1000, temperatureCelsius: 18 });

    const warning = (result: ReturnType<typeof correctSextantAltitude>) =>
      result.warnings.find(item => item.code === 'STANDARD_ATMOSPHERE_ASSUMED')?.message;

    assert.match(warning(bothMissing) ?? '', /pressure and temperature were defaulted/);
    assert.match(warning(pressureMissing) ?? '', /pressure was defaulted/);
    assert.match(warning(temperatureMissing) ?? '', /temperature was defaulted/);
    assert.equal(warning(bothSupplied), undefined);
  });

  it('uses corrected apparent altitude and supplied atmospheric conditions in the full correction flow', () => {
    const input = {
      body: 'star' as const,
      limb: 'not-applicable' as const,
      hsDegrees: 30,
      indexCorrectionMinutes: 1.2,
      heightOfEyeMeters: 9,
      pressureHpa: 1020,
      temperatureCelsius: 20,
    };
    const result = correctSextantAltitude(input);
    const ha = 30 + (1.2 - 1.76 * 3) / 60;
    const expectedRefraction = -calculateRefractionMagnitudeMinutes(ha, 1020, 20);
    const actualRefraction = result.corrections.find(item => item.kind === 'refraction')!.valueMinutes;
    assertNear(result.haDegrees, ha, 1e-12, 'apparent altitude');
    assertNear(actualRefraction, expectedRefraction, 1e-12, 'applied refraction');
    assert.equal(result.warnings.some(item => item.code === 'STANDARD_ATMOSPHERE_ASSUMED'), false);
  });
});

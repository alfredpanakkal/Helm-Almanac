import { execFileSync } from 'node:child_process';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('calculation-core platform boundary', () => {
  it('imports calculation modules without browser globals', () => {
    const modules = [
      './src/utils/astronomy.ts',
      './src/utils/sightCalculations/altitudeCorrections.ts',
      './src/utils/sightCalculations/automaticCorrections.ts',
      './src/utils/sightCalculations/exMeridian.ts',
      './src/utils/sightCalculations/interceptMethod.ts',
      './src/utils/sightCalculations/longitudeByChron.ts',
      './src/utils/sightCalculations/meridianPassage.ts',
      './src/utils/sightCalculations/reverseCalculations.ts',
      './src/utils/compassError.ts',
      './src/utils/celestialNavigation.ts',
      './src/utils/inputValidation.ts',
    ];

    const script = `
      for (const name of ['window', 'document', 'localStorage', 'navigator']) {
        Object.defineProperty(globalThis, name, {
          configurable: true,
          writable: true,
          value: undefined,
        });
      }

      await Promise.all(${JSON.stringify(modules)}.map((modulePath) => import(modulePath)));
    `;

    assert.doesNotThrow(() => {
      execFileSync(
        process.execPath,
        ['--import', 'tsx', '--input-type=module', '-e', script],
        { cwd: process.cwd(), stdio: 'pipe' },
      );
    });
  });
});

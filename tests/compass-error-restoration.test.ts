import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeQuickCompassRestoreInputs } from '../src/utils/compassErrorRestoration';

describe('quick compass saved-input restoration', () => {
  it('restores all quick calculator fields from a saved snapshot', () => {
    assert.deepEqual(normalizeQuickCompassRestoreInputs({
      quickBody: 'sun',
      quickTrueBearing: '124.5',
      quickGyroBearing: '123.0',
      quickGyroHeading: '087.2',
      quickCompassHeading: '086.4',
      quickVariation: '2.5',
      quickVariationDirection: 'E',
    }), {
      body: 'sun',
      trueBearing: '124.5',
      gyroBearing: '123.0',
      gyroHeading: '087.2',
      compassHeading: '086.4',
      variation: '2.5',
      variationDirection: 'E',
    });
  });

  it('supports older generic field names and preserves zero values', () => {
    assert.deepEqual(normalizeQuickCompassRestoreInputs({
      trueBearing: 0,
      gyroBearing: 0,
      gyroHeading: 0,
      compassHeading: 0,
      variation: 0,
      variationDirection: 'W',
    }), {
      body: '',
      trueBearing: '0',
      gyroBearing: '0',
      gyroHeading: '0',
      compassHeading: '0',
      variation: '0',
      variationDirection: 'W',
    });
  });

  it('does not fabricate missing values for legacy records', () => {
    assert.deepEqual(normalizeQuickCompassRestoreInputs({}), {
      body: '',
      trueBearing: '',
      gyroBearing: '',
      gyroHeading: '',
      compassHeading: '',
      variation: '',
      variationDirection: 'W',
    });
  });
});

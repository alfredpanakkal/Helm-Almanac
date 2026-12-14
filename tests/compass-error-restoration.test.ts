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


  it('restores legacy Quick Compass records from the formatted result summary', () => {
    assert.deepEqual(normalizeQuickCompassRestoreInputs({
      inputParameters: { method: 'quick', date: '2026-12-14', time: '20:29:00' },
      resultSummary: {
        Body: 'Moon',
        TrueBearing: '247.2000°',
        GyroBearing: '247.0000°',
        GyroHeading: '218.0000°',
        CompassHeading: '225.0000°',
        Variation: '2.6° W',
      },
    }), {
      body: 'Moon',
      trueBearing: '247.2000',
      gyroBearing: '247.0000',
      gyroHeading: '218.0000',
      compassHeading: '225.0000',
      variation: '2.6',
      variationDirection: 'W',
    });
  });

  it('leaves legacy variation empty when the summary says it was not entered', () => {
    assert.equal(normalizeQuickCompassRestoreInputs({
      inputParameters: { method: 'quick' },
      resultSummary: { Variation: 'Not entered' },
    }).variation, '');
  });


  it('converts legacy DDM and DMS summary angles to decimal form values', () => {
    const ddm = normalizeQuickCompassRestoreInputs({
      inputParameters: { method: 'quick' },
      resultSummary: {
        TrueBearing: '247° 12.0′',
        GyroBearing: '247° 00.0′',
        GyroHeading: '218° 00.0′',
        CompassHeading: '225° 00.0′',
        Variation: '2.6° W',
      },
    });
    assert.equal(ddm.trueBearing, '247.2');
    assert.equal(ddm.gyroBearing, '247');
    assert.equal(ddm.gyroHeading, '218');
    assert.equal(ddm.compassHeading, '225');
    assert.equal(ddm.variation, '2.6');
    assert.equal(ddm.variationDirection, 'W');

    const dms = normalizeQuickCompassRestoreInputs({
      inputParameters: { method: 'quick' },
      resultSummary: { TrueBearing: '247° 12′ 00″' },
    });
    assert.equal(dms.trueBearing, '247.2');
  });
});

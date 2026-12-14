import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasRestoredRefractionOverride, matchesRestoredCorrectionContext } from '../src/utils/sightCalculations/restoration';

describe('restored sight correction context', () => {
  const saved = {
    body: 'moon',
    utcDate: '2026-12-14',
    utcTime: '20:29:00',
    chronometerErrorSeconds: '0',
    correctionConvention: 'uk',
    hsDegrees: '35',
    indexCorrectionMinutes: '1.2',
    heightOfEyeMeters: '9',
    targetHoDegrees: '35.9',
    mode: 'reduction',
    reverseMethod: 'meridian-hs',
    horizontalParallaxMinutes: '57.5',
  };

  it('preserves restored manual overrides while their dependent inputs match', () => {
    assert.equal(matchesRestoredCorrectionContext(saved, {
      body: 'moon', utcDate: '2026-12-14', utcTime: '20:29:00', chronometerErrorSeconds: '0',
    }, ['body', 'utcDate', 'utcTime', 'chronometerErrorSeconds']), true);
    assert.equal(matchesRestoredCorrectionContext(saved, {
      body: 'moon', correctionConvention: 'uk', horizontalParallaxMinutes: '57.5',
    }, ['body', 'correctionConvention', 'horizontalParallaxMinutes']), true);
    assert.equal(matchesRestoredCorrectionContext(saved, {
      body: 'moon', utcDate: '2026-12-14', utcTime: '20:29:00', chronometerErrorSeconds: '0',
      correctionConvention: 'uk', hsDegrees: '35', indexCorrectionMinutes: '1.2',
      heightOfEyeMeters: '9', targetHoDegrees: '35.9', mode: 'reduction', reverseMethod: 'meridian-hs',
    }, [
      'body', 'utcDate', 'utcTime', 'chronometerErrorSeconds', 'correctionConvention', 'hsDegrees',
      'indexCorrectionMinutes', 'heightOfEyeMeters', 'targetHoDegrees', 'mode', 'reverseMethod',
    ]), true);
  });

  it('allows automatic resets when a dependent input changes', () => {
    assert.equal(matchesRestoredCorrectionContext(saved, {
      body: 'sun', utcDate: '2026-12-14', utcTime: '20:29:00', chronometerErrorSeconds: '0',
    }, ['body', 'utcDate', 'utcTime', 'chronometerErrorSeconds']), false);
    assert.equal(matchesRestoredCorrectionContext(saved, {
      body: 'moon', correctionConvention: 'us', horizontalParallaxMinutes: '57.5',
    }, ['body', 'correctionConvention', 'horizontalParallaxMinutes']), false);
    assert.equal(matchesRestoredCorrectionContext(saved, {
      body: 'moon', correctionConvention: 'uk', horizontalParallaxMinutes: '56',
    }, ['body', 'correctionConvention', 'horizontalParallaxMinutes']), false);
  });

  it('opens the advanced correction section when a restored refraction override exists', () => {
    assert.equal(hasRestoredRefractionOverride({ refractionMinutes: '-1.2' }), true);
    assert.equal(hasRestoredRefractionOverride({ refractionMinutes: '0' }), true);
    assert.equal(hasRestoredRefractionOverride({ refractionMinutes: '' }), false);
    assert.equal(hasRestoredRefractionOverride({}), false);
  });

  it('does not preserve overrides for legacy records without a restoration snapshot', () => {
    assert.equal(matchesRestoredCorrectionContext(null, { body: 'moon' }, ['body']), false);
    assert.equal(matchesRestoredCorrectionContext({}, { body: 'moon' }, ['body']), false);
  });
});

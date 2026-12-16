import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSkyCondition, getStarObservability } from '../src/utils/starRecommendations';

describe('getSkyCondition', () => {
  it('classifies daylight and each twilight boundary', () => {
    assert.equal(getSkyCondition(0), 'Daylight');
    assert.equal(getSkyCondition(-0.1), 'Civil twilight');
    assert.equal(getSkyCondition(-6), 'Civil twilight');
    assert.equal(getSkyCondition(-6.01), 'Nautical twilight');
    assert.equal(getSkyCondition(-12), 'Nautical twilight');
    assert.equal(getSkyCondition(-12.01), 'Astronomical twilight');
    assert.equal(getSkyCondition(-18), 'Astronomical twilight');
    assert.equal(getSkyCondition(-18.01), 'Astronomical darkness');
  });

  it('returns unknown for invalid solar altitude', () => {
    assert.equal(getSkyCondition(Number.NaN), 'Unknown');
    assert.equal(getSkyCondition(Number.POSITIVE_INFINITY), 'Unknown');
  });
});

describe('getStarObservability', () => {
  const star = (mag: number, alt: number) => ({ name: 'Test star', mag, alt });

  it('distinguishes a star below the horizon from daylight', () => {
    assert.equal(getStarObservability(star(-1, 0), -20), 'Below horizon');
    assert.equal(getStarObservability(star(-1, 20), 5), 'Daylight');
  });

  it('uses brightness conservatively during nautical and astronomical twilight', () => {
    assert.equal(getStarObservability(star(0, 20), -10), 'Potentially observable');
    assert.equal(getStarObservability(star(1, 20), -10), 'Twilight-limited');
    assert.equal(getStarObservability(star(1, 20), -15), 'Potentially observable');
    assert.equal(getStarObservability(star(2, 20), -15), 'Twilight-limited');
  });

  it('marks bright, higher stars as favourable only in astronomical darkness', () => {
    assert.equal(getStarObservability(star(1, 30), -19), 'Favourable dark-sky conditions');
    assert.equal(getStarObservability(star(1, 10), -19), 'Potentially observable');
    assert.equal(getStarObservability(star(3, 30), -19), 'Potentially observable');
  });

  it('returns unknown for invalid inputs', () => {
    assert.equal(getStarObservability(star(Number.NaN, 20), -19), 'Unknown');
    assert.equal(getStarObservability(star(1, 20), Number.NaN), 'Unknown');
  });
});

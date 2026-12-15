import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRecommendedStars } from '../src/utils/starRecommendations';

describe('getRecommendedStars', () => {
  it('returns up to five above-horizon stars ordered by apparent brightness', () => {
    const stars = [
      { name: 'Dim visible', mag: 2.1, alt: 15 },
      { name: 'Brightest', mag: -1.4, alt: 5 },
      { name: 'Below horizon', mag: -2, alt: -1 },
      { name: 'Second', mag: -0.7, alt: 45 },
      { name: 'Third', mag: 0.1, alt: 25 },
      { name: 'Fourth', mag: 0.5, alt: 35 },
      { name: 'Fifth', mag: 0.8, alt: 10 },
      { name: 'Sixth', mag: 1.0, alt: 60 },
    ];

    assert.deepEqual(
      getRecommendedStars(stars).map((star) => star.name),
      ['Brightest', 'Second', 'Third', 'Fourth', 'Fifth'],
    );
  });

  it('uses higher altitude as the tie-breaker for equal magnitudes', () => {
    const stars = [
      { name: 'Lower', mag: 1, alt: 12 },
      { name: 'Higher', mag: 1, alt: 42 },
    ];

    assert.deepEqual(getRecommendedStars(stars).map((star) => star.name), ['Higher', 'Lower']);
  });

  it('returns an empty list when no star is above the horizon', () => {
    assert.deepEqual(getRecommendedStars([{ name: 'Hidden', mag: -1, alt: 0 }]), []);
  });
});

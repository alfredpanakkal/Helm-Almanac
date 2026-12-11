import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatNautical } from '../src/utils/formatNautical';

describe('formatNautical standalone utility', () => {
  it('formats latitude and longitude hemispheres', () => {
    assert.equal(formatNautical(51.48, true), '51° 28.8′ N');
    assert.equal(formatNautical(-33.86, true), '33° 51.6′ S');
    assert.equal(formatNautical(76.36, false), '76° 21.6′ E');
    assert.equal(formatNautical(-123.12, false), '123° 7.2′ W');
  });

  it('carries rounded 60.0 minutes into the degree value', () => {
    assert.equal(formatNautical(1.99999999, true), '2° 0.0′ N');
    assert.equal(formatNautical(-179.9999999, false), '180° 0.0′ W');
  });

  it('preserves the existing hemisphere convention for zero and negative zero', () => {
    assert.equal(formatNautical(0, true), '0° 0.0′ N');
    assert.equal(formatNautical(-0, false), '0° 0.0′ E');
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shouldPrefetchFeatureAssets } from '../src/utils/networkPolicy';

describe('optional feature prefetch network policy', () => {
  it('allows prefetch on known 3G and faster connections when online', () => {
    for (const effectiveType of ['3g', '4g', '5g']) {
      assert.equal(shouldPrefetchFeatureAssets({ effectiveType, saveData: false }, true), true);
    }
  });

  it('does not prefetch on 2G, slow-2G or unknown connections', () => {
    for (const effectiveType of ['slow-2g', '2g', undefined]) {
      assert.equal(shouldPrefetchFeatureAssets({ effectiveType, saveData: false }, true), false);
    }
    assert.equal(shouldPrefetchFeatureAssets(undefined, true), false);
  });

  it('respects data saver and offline state', () => {
    assert.equal(shouldPrefetchFeatureAssets({ effectiveType: '4g', saveData: true }, true), false);
    assert.equal(shouldPrefetchFeatureAssets({ effectiveType: '4g', saveData: false }, false), false);
  });
});

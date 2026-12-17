import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createControllerChangeHandler } from '../src/hooks/useOfflineStatus';

describe('service worker controller changes', () => {
  it('reloads after an update when the page became controlled earlier in the same session', () => {
    let controlled = false;
    let reloads = 0;
    let statusRequests = 0;
    const handleControllerChange = createControllerChangeHandler(
      false,
      () => controlled,
      () => { reloads += 1; },
      () => { statusRequests += 1; },
    );

    controlled = true;
    handleControllerChange();
    assert.equal(reloads, 0);
    assert.equal(statusRequests, 1);

    handleControllerChange();
    assert.equal(reloads, 1);
    assert.equal(statusRequests, 1);
  });

  it('reloads immediately when the page was already controlled at mount', () => {
    let reloads = 0;
    let statusRequests = 0;
    const handleControllerChange = createControllerChangeHandler(
      true,
      () => true,
      () => { reloads += 1; },
      () => { statusRequests += 1; },
    );

    handleControllerChange();
    assert.equal(reloads, 1);
    assert.equal(statusRequests, 0);
  });
});

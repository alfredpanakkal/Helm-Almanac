import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scheduleIdleTask } from '../src/utils/idleTask';
import type { IdleTaskScheduler } from '../src/utils/idleTask';

describe('scheduleIdleTask', () => {
  it('uses requestIdleCallback with a bounded timeout when available', () => {
    let scheduled: (() => void) | undefined;
    let receivedTimeout = 0;
    let called = 0;
    const scheduler: IdleTaskScheduler = {
      setTimeout: () => { throw new Error('fallback should not be used'); },
      clearTimeout: () => {},
      requestIdleCallback: (callback, options) => {
        scheduled = callback;
        receivedTimeout = options.timeout;
        return 7;
      },
      cancelIdleCallback: () => {}
    };

    scheduleIdleTask(() => { called += 1; }, scheduler);
    assert.equal(receivedTimeout, 1000);
    scheduled?.();
    assert.equal(called, 1);
  });

  it('uses a zero-delay timeout when idle callbacks are unavailable', () => {
    let scheduled: (() => void) | undefined;
    let receivedDelay = -1;
    let called = 0;
    const scheduler: IdleTaskScheduler = {
      setTimeout: (callback, delay) => {
        scheduled = callback;
        receivedDelay = delay;
        return 9;
      },
      clearTimeout: () => {}
    };

    scheduleIdleTask(() => { called += 1; }, scheduler);
    assert.equal(receivedDelay, 0);
    scheduled?.();
    assert.equal(called, 1);
  });

  it('prevents a cancelled idle callback from running', () => {
    let scheduled: (() => void) | undefined;
    let cancelledHandle = 0;
    let called = 0;
    const scheduler: IdleTaskScheduler = {
      setTimeout: () => 0,
      clearTimeout: () => {},
      requestIdleCallback: (callback) => {
        scheduled = callback;
        return 17;
      },
      cancelIdleCallback: (handle) => { cancelledHandle = handle; }
    };

    const cancel = scheduleIdleTask(() => { called += 1; }, scheduler);
    cancel();
    scheduled?.();
    assert.equal(cancelledHandle, 17);
    assert.equal(called, 0);
  });

  it('prevents a cancelled fallback timeout from running', () => {
    let scheduled: (() => void) | undefined;
    let clearedHandle = 0;
    let called = 0;
    const scheduler: IdleTaskScheduler = {
      setTimeout: (callback) => {
        scheduled = callback;
        return 23;
      },
      clearTimeout: (handle) => { clearedHandle = handle; }
    };

    const cancel = scheduleIdleTask(() => { called += 1; }, scheduler);
    cancel();
    scheduled?.();
    assert.equal(clearedHandle, 23);
    assert.equal(called, 0);
  });
});

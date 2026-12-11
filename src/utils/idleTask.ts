export interface IdleTaskScheduler {
  setTimeout(callback: () => void, timeout: number): number;
  clearTimeout(handle: number): void;
  requestIdleCallback?: (callback: () => void, options: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
}

/**
 * Schedule non-urgent work during browser idle time, with a bounded fallback.
 * The returned cleanup prevents callbacks from running after their owner unmounts
 * or invalidates the scheduled work.
 */
export function scheduleIdleTask(
  callback: () => void,
  scheduler: IdleTaskScheduler = window,
  timeoutMs = 1000
): () => void {
  let cancelled = false;
  const run = () => {
    if (!cancelled) callback();
  };

  if (scheduler.requestIdleCallback) {
    const handle = scheduler.requestIdleCallback(run, { timeout: timeoutMs });
    return () => {
      cancelled = true;
      scheduler.cancelIdleCallback?.(handle);
    };
  }

  const handle = scheduler.setTimeout(run, 0);
  return () => {
    cancelled = true;
    scheduler.clearTimeout(handle);
  };
}

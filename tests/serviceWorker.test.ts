import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const workerSource = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://example.test';
const manifest = {
  'src/main.tsx': { isEntry: true, file: 'assets/main.js', css: ['assets/main.css'], imports: ['vendor.js'], dynamicImports: ['AlmanacTab.tsx'] },
  'vendor.js': { file: 'assets/vendor.js', dynamicImports: ['TelemetryPanel.tsx'] },
  'AlmanacTab.tsx': { file: 'assets/almanac.js', css: ['assets/almanac.css'], imports: ['astronomy.js'], dynamicImports: ['StarChartTab.tsx'] },
  'astronomy.js': { file: 'assets/astronomy.js' },
  'StarChartTab.tsx': { file: 'assets/star-chart.js', imports: ['chart-vendor.js'] },
  'chart-vendor.js': { file: 'assets/chart-vendor.js' },
  'TelemetryPanel.tsx': { file: 'assets/telemetry.js' }
};

function createWorkerHarness({ failShell = false, failAsset = '', holdAsset = '' } = {}) {
  const listeners = new Map();
  const stored = new Map();
  const requested = [];
  const deleted = [];
  const clientMessages = [];
  let releaseHeldAsset;
  let signalHeldAsset;
  const heldAsset = new Promise(resolve => { signalHeldAsset = resolve; });
  let failingAsset = failAsset;
  const normalise = key => typeof key === 'string' ? new URL(key, origin).href : key.url;
  const fakeFetch = async input => {
    const url = typeof input === 'string' ? input : input.url;
    requested.push(url);
    if (url.endsWith('/manifest.json')) {
      return new Response(JSON.stringify(manifest), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url === '/' || url === origin + '/') {
      if (failShell) return new Response('unavailable', { status: 503 });
      const html = '<script type="module" src="/assets/main.js"></script><link rel="stylesheet" href="/assets/main.css"><link rel="icon" href="/favicon.svg"><link rel="canonical" href="https://example.test/"><a href="/guides/">Guides</a>';
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
    }
    if (holdAsset && url.includes(holdAsset)) {
      signalHeldAsset();
      await new Promise(resolve => { releaseHeldAsset = resolve; });
    }
    if (failingAsset && url.includes(failingAsset)) return new Response('missing', { status: 503 });
    return { ok: true, status: 200, type: 'basic', clone() { return this; } };
  };
  const cache = {
    async put(key, response) { stored.set(normalise(key), response); },
    async add(url) {
      const response = await fakeFetch(url);
      if (!response.ok) throw new Error('Cache add failed');
      stored.set(normalise(url), response);
    },
    async match(key) { return stored.get(normalise(key)); }
  };
  const caches = {
    async open() { return cache; },
    async keys() { return ['helm-almanac-shell-v4']; },
    async delete(key) { deleted.push(key); return true; }
  };
  let skipWaitingCalls = 0;
  const self = {
    location: { origin },
    addEventListener(name, handler) { listeners.set(name, handler); },
    async skipWaiting() { skipWaitingCalls += 1; },
    clients: { async claim() {}, async matchAll() { return [{ postMessage(message) { clientMessages.push(message); } }]; } }
  };
  runInNewContext(workerSource, { self, caches, fetch: fakeFetch, URL, Response, Request, Promise, Set, Object, console });
  return { listeners, stored, requested, deleted, cache, fakeFetch, clientMessages, heldAsset, releaseHeldAsset: () => releaseHeldAsset?.(), setFailAsset: value => { failingAsset = value; }, getSkipWaitingCalls: () => skipWaitingCalls };
}

async function dispatchAndWait(handler, event = {}) {
  let pending;
  handler({ ...event, waitUntil(promise) { pending = promise; } });
  await pending;
}

describe('service worker shell and feature caching', () => {
  it('precaches only the shell and its static import graph', async () => {
    const harness = createWorkerHarness();
    await dispatchAndWait(harness.listeners.get('install'));
    const urls = [...harness.stored.keys()];
    assert.ok(urls.includes(origin + '/assets/main.js'));
    assert.ok(urls.includes(origin + '/assets/vendor.js'));
    assert.ok(urls.includes(origin + '/assets/main.css'));
    assert.ok(urls.includes(origin + '/favicon.svg'));
    assert.ok(urls.includes(origin + '/assets/almanac.js'));
    assert.ok(urls.includes(origin + '/assets/astronomy.js'));
    assert.ok(!urls.some(url => /star-chart|chart-vendor|telemetry/.test(url)));
    assert.ok(!urls.includes(origin + '/guides/'));
  });

  it('prefetches the full dynamic import graph only after the explicit message', async () => {
    const harness = createWorkerHarness();
    await dispatchAndWait(harness.listeners.get('install'));
    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'PREFETCH_FEATURES' } });
    const urls = [...harness.stored.keys()];
    for (const asset of ['almanac.js', 'almanac.css', 'astronomy.js', 'star-chart.js', 'chart-vendor.js', 'telemetry.js']) {
      assert.ok(urls.includes(origin + '/assets/' + asset), `expected ${asset} to be cached`);
    }
  });

  it('reports feature download progress and a complete state to open clients', async () => {
    const harness = createWorkerHarness();
    await dispatchAndWait(harness.listeners.get('install'));
    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'PREFETCH_FEATURES' } });

    const updates = harness.clientMessages.filter(message => message.type === 'OFFLINE_PROGRESS');
    assert.ok(updates.length > 0);
    assert.equal(updates.at(-1).state, 'complete');
    assert.equal(updates.at(-1).cached, updates.at(-1).total);
    assert.equal(updates.at(-1).failed, 0);
    assert.ok(updates.some(message => message.state === 'downloading'));
  });

  it('pauses between assets and resumes the remaining download', async () => {
    const harness = createWorkerHarness({ holdAsset: 'assets/star-chart.js' });
    await dispatchAndWait(harness.listeners.get('install'));

    let prefetchPromise;
    harness.listeners.get('message')({
      data: { type: 'PREFETCH_FEATURES' },
      waitUntil(promise) { prefetchPromise = promise; },
    });
    await harness.heldAsset;

    harness.listeners.get('message')({ data: { type: 'PAUSE_FEATURE_PREFETCH' } });
    harness.releaseHeldAsset();
    await prefetchPromise;

    let status = harness.clientMessages.filter(message => message.type === 'OFFLINE_PROGRESS').at(-1);
    assert.equal(status.state, 'paused');
    assert.ok(status.cached < status.total);

    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'RESUME_FEATURE_PREFETCH' } });
    status = harness.clientMessages.filter(message => message.type === 'OFFLINE_PROGRESS').at(-1);
    assert.equal(status.state, 'complete');
    assert.equal(status.cached, status.total);
  });

  it('retries only missing feature assets after a failed download', async () => {
    const harness = createWorkerHarness({ failAsset: 'assets/star-chart.js' });
    await dispatchAndWait(harness.listeners.get('install'));
    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'PREFETCH_FEATURES' } });

    let status = harness.clientMessages.filter(message => message.type === 'OFFLINE_PROGRESS').at(-1);
    assert.equal(status.state, 'failed');
    assert.equal(status.failed, 1);

    harness.setFailAsset('');
    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'RETRY_FEATURE_PREFETCH' } });
    status = harness.clientMessages.filter(message => message.type === 'OFFLINE_PROGRESS').at(-1);
    assert.equal(status.state, 'complete');
    assert.equal(status.cached, status.total);
    assert.equal(status.failed, 0);
  });

  it('returns current offline cache status when requested by a page', async () => {
    const harness = createWorkerHarness();
    await dispatchAndWait(harness.listeners.get('install'));
    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'GET_OFFLINE_STATUS' } });

    const status = harness.clientMessages.filter(message => message.type === 'OFFLINE_PROGRESS').at(-1);
    assert.ok(status);
    assert.equal(status.state, 'partial');
    assert.equal(status.total, 6);
    assert.equal(status.cached, 3);
  });

  it('does not activate a replacement worker when the shell cannot be cached', async () => {
    const harness = createWorkerHarness({ failShell: true });
    await assert.rejects(dispatchAndWait(harness.listeners.get('install')));
    assert.deepEqual(harness.deleted, []);
  });

  it('does not activate when a required Almanac asset cannot be cached', async () => {
    const harness = createWorkerHarness({ failAsset: 'assets/almanac.js' });
    await assert.rejects(dispatchAndWait(harness.listeners.get('install')));
    assert.deepEqual(harness.deleted, []);
  });

  it('removes the previous versioned asset cache on activation', async () => {
    const harness = createWorkerHarness();
    await dispatchAndWait(harness.listeners.get('activate'));
    assert.deepEqual(harness.deleted, ['helm-almanac-shell-v4']);
  });

  it('activates an installed update only after an explicit page command', async () => {
    const harness = createWorkerHarness();
    await dispatchAndWait(harness.listeners.get('message'), { data: { type: 'ACTIVATE_UPDATE' } });
    assert.equal(harness.getSkipWaitingCalls(), 1);
  });

  it('caches a same-origin feature chunk when it is first requested', async () => {
    const harness = createWorkerHarness();
    const url = origin + '/assets/first-visited-feature.js';
    const request = new Request(url, { method: 'GET' });
    let responsePromise;
    harness.listeners.get('fetch')({ request, respondWith(promise) { responsePromise = promise; } });
    const response = await responsePromise;
    assert.equal(response.status, 200);
    assert.ok(harness.stored.has(url));
  });

  it('does not runtime-cache JSON or API responses', async () => {
    const harness = createWorkerHarness();
    const url = origin + '/api/current-data.json';
    const request = new Request(url, { method: 'GET' });
    let responded = false;
    harness.listeners.get('fetch')({
      request,
      respondWith() { responded = true; }
    });
    assert.equal(responded, false);
    assert.equal(harness.stored.has(url), false);
  });

  it('does not cache non-root navigation documents', async () => {
    const harness = createWorkerHarness();
    const request = new Request(origin + '/guides/', { method: 'GET' });
    let responded = false;
    harness.listeners.get('fetch')({
      request,
      respondWith() { responded = true; }
    });
    assert.equal(responded, false);
    assert.equal(harness.stored.has(origin + '/guides/'), false);
  });
});

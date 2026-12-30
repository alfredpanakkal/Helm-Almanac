import assert from 'node:assert/strict';
import test from 'node:test';
import config from '../capacitor.config';

test('Capacitor uses the local Vite bundle and never a hosted website URL', () => {
  assert.equal(config.webDir, 'dist');
  assert.equal(config.server?.url, undefined);
});

test('Android application identity is explicitly configured', () => {
  assert.equal(config.appId, 'com.helmology.almanac');
  assert.equal(config.appName, 'Helm Almanac');
});

test('Android WebView uses native safe-area inset handling', () => {
  assert.equal(config.plugins?.SystemBars?.insetsHandling, 'native');
});

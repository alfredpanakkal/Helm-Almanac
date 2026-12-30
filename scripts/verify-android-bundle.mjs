import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const assetsRoot = join('android', 'app', 'src', 'main', 'assets');
const publicRoot = join(assetsRoot, 'public');
const nativeConfigPath = join(assetsRoot, 'capacitor.config.json');
const indexPath = join(publicRoot, 'index.html');
const bundleAssetsPath = join(publicRoot, 'assets');

for (const path of [nativeConfigPath, indexPath, bundleAssetsPath]) {
  assert.ok(existsSync(path), `Missing packaged local asset: ${path}`);
}

const nativeConfig = JSON.parse(readFileSync(nativeConfigPath, 'utf8'));
assert.equal(nativeConfig.appId, 'com.helmology.almanac');
assert.equal(nativeConfig.server?.url, undefined, 'Android must not load a remote server URL');

const bundleAssets = readdirSync(bundleAssetsPath);
assert.ok(bundleAssets.some(file => file.endsWith('.js')), 'No local JavaScript bundle was packaged');
assert.ok(bundleAssets.some(file => file.endsWith('.css')), 'No local CSS bundle was packaged');

const indexHtml = readFileSync(indexPath, 'utf8');
assert.match(indexHtml, /\/assets\/[^"]+\.js/, 'Packaged index.html does not reference a local JS bundle');
assert.match(indexHtml, /\/assets\/[^"]+\.css/, 'Packaged index.html does not reference a local CSS bundle');

console.log('Android package verified: local Vite assets are embedded; no remote server URL is configured.');

import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

test('header uses theme-aware monograms and retains its wordmark', () => {
  const app = read('src/App.tsx');
  const css = read('src/index.css');
  assert.match(app, /\/branding\/monogram-black\.svg/);
  assert.match(app, /\/branding\/monogram-white\.svg/);
  assert.match(css, /data-theme="dark".*brand-monogram/s);
  assert.match(app, /HELM\.ALMANAC/);
});

test('browser and installable icons reference the uploaded assets', () => {
  const html = read('index.html');
  const manifest = JSON.parse(read('public/site.webmanifest'));
  assert.match(html, /\/icons\/favicon-32\.png/);
  assert.match(html, /\/icons\/apple-touch-icon\.png/);
  assert.match(html, /\/site\.webmanifest/);
  assert.deepEqual(manifest.icons.map((icon: { src: string }) => icon.src), [
    '/icons/icon-192.png',
    '/icons/icon-512.png',
  ]);
});

test('all declared monogram and installable assets exist', () => {
  for (const path of [
    'public/branding/monogram-black.png',
    'public/branding/monogram-white.png',
    'public/branding/monogram-black.svg',
    'public/branding/monogram-white.svg',
    'public/icons/favicon-32.png',
    'public/icons/favicon-48.png',
    'public/icons/apple-touch-icon.png',
    'public/icons/icon-192.png',
    'public/icons/icon-512.png',
  ]) {
    assert.equal(existsSync(join(root, path)), true, `Missing brand asset: ${path}`);
  }
});

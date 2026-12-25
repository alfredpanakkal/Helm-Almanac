import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

test('header uses the theme-aware Almanac monogram and retains its wordmark', () => {
  const app = read('src/App.tsx');
  assert.match(app, /monogram-black\.png/);
  assert.match(app, /monogram-white\.png/);
  assert.match(app, /HELM\.ALMANAC/);
});

test('browser and installable icons reference the approved monogram assets', () => {
  const html = read('index.html');
  const manifest = read('public/site.webmanifest');
  assert.match(html, /favicon-32\.png/);
  assert.match(html, /apple-touch-icon\.png/);
  assert.match(html, /site\.webmanifest/);
  assert.match(manifest, /icon-192\.png/);
  assert.match(manifest, /icon-512\.png/);
});

test('all declared monogram assets exist', () => {
  for (const path of [
    'public/branding/monogram-black.png',
    'public/branding/monogram-white.png',
    'public/favicon-32.png',
    'public/apple-touch-icon.png',
    'public/icon-192.png',
    'public/icon-512.png',
  ]) {
    assert.equal(existsSync(join(root, path)), true, `Missing brand asset: ${path}`);
  }
});

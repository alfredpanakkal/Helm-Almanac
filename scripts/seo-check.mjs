import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.resolve(root, 'public');
const siteOrigin = 'https://almanac.helmology.com';
const sitemapPath = path.join(publicRoot, 'sitemap.xml');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const errors = [];
const warnings = [];

function pageFile(pathname) {
  if (pathname === '/') return path.join(root, 'index.html');

  let relative;
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    return null;
  }

  const candidate = pathname.endsWith('/')
    ? path.join(publicRoot, relative, 'index.html')
    : path.join(publicRoot, relative);
  const resolved = path.resolve(candidate);

  if (!resolved.startsWith(publicRoot + path.sep)) return null;
  return resolved;
}

function fail(message) {
  errors.push(message);
}

function attributes(tag) {
  const values = {};
  for (const match of tag.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    values[match[1].toLowerCase()] = match[2] ?? match[3] ?? '';
  }
  return values;
}

function metaTag(html, name) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map((match) => match[0])
    .find((tag) => attributes(tag).name?.toLowerCase() === name);
}

if (urls.length === 0) fail('Sitemap contains no URLs.');
if (new Set(urls).size !== urls.length) fail('Sitemap contains duplicate URLs.');

for (const url of urls) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail('Invalid sitemap URL: ' + url);
    continue;
  }

  if (parsed.origin !== siteOrigin || parsed.search || parsed.hash) {
    fail('Unexpected or non-canonical sitemap URL: ' + url);
    continue;
  }

  const file = pageFile(parsed.pathname);
  if (!file || !fs.existsSync(file)) {
    fail('Sitemap URL has no matching HTML file: ' + url + ' -> ' + (file ? path.relative(root, file) : 'invalid path'));
    continue;
  }

  const html = fs.readFileSync(file, 'utf8');
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = attributes(metaTag(html, 'description') ?? '').content;
  const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .find((tag) => attributes(tag).rel?.toLowerCase() === 'canonical');
  const canonical = attributes(canonicalTag ?? '').href;
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;

  if (!title) fail('Missing title: ' + url);
  else if (title.length > 70) warnings.push('Long title (' + title.length + ' chars): ' + url);
  if (!description) fail('Missing meta description: ' + url);
  else if (description.length < 110 || description.length > 170) warnings.push('Meta description length ' + description.length + ': ' + url);
  if (canonical !== url) fail('Canonical does not match sitemap URL: ' + url + ' (found ' + (canonical ?? 'none') + ')');
  if (h1Count !== 1) fail('Expected exactly one H1, found ' + h1Count + ': ' + url);

  const robotsContent = attributes(metaTag(html, 'robots') ?? '').content ?? '';
  if (/\bnoindex\b/i.test(robotsContent)) fail('Indexable sitemap page contains noindex: ' + url);

  const jsonLd = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attrs]) => attributes(attrs).type?.toLowerCase() === 'application/ld+json');
  if (jsonLd.length === 0) fail('Missing JSON-LD structured data: ' + url);

  for (const [, , raw] of jsonLd) {
    try {
      JSON.parse(raw);
    } catch (error) {
      fail('Invalid JSON-LD on ' + url + ': ' + error.message);
    }
  }

  if (parsed.pathname.startsWith('/guides/') && parsed.pathname !== '/guides/') {
    const graph = jsonLd.flatMap(([, , raw]) => {
      try {
        const data = JSON.parse(raw);
        return Array.isArray(data['@graph']) ? data['@graph'] : [data];
      } catch {
        return [];
      }
    });
    const article = graph.find((item) => {
      const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
      return types.includes('Article');
    });
    if (!article) fail('Guide is missing Article structured data: ' + url);
    else {
      if (!article.author) fail('Guide is missing an author: ' + url);
      if (!article.dateModified) fail('Guide is missing dateModified: ' + url);
    }
  }

  const hrefs = [...html.matchAll(/\bhref=["']([^"']+)["']/gi)].map((match) => match[1]);
  for (const href of hrefs) {
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    let linkPath;
    try {
      linkPath = new URL(href, siteOrigin).pathname;
    } catch {
      fail('Invalid internal link in ' + url + ': ' + href);
      continue;
    }
    const target = pageFile(linkPath);
    if (!target || !fs.existsSync(target)) fail('Broken internal link in ' + url + ': ' + href);
  }
}

const robotsPath = path.join(publicRoot, 'robots.txt');
if (!fs.existsSync(robotsPath)) {
  fail('Missing public/robots.txt.');
} else {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  if (!robots.includes('Sitemap: https://almanac.helmology.com/sitemap.xml')) {
    fail('robots.txt does not reference the canonical sitemap.');
  }
}

for (const warning of warnings) console.warn('SEO warning: ' + warning);
if (errors.length) {
  for (const error of errors) console.error('SEO error: ' + error);
  console.error('SEO check failed with ' + errors.length + ' error(s).');
  process.exit(1);
}

console.log('SEO check passed: ' + urls.length + ' sitemap URLs, metadata, indexability, JSON-LD and internal links verified.');

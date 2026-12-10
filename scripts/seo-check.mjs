import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.resolve(root, 'public');
const siteOrigin = 'https://almanac.helmology.com';
const sitemapPath = path.join(root, 'public', 'sitemap.xml');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const errors = [];
const warnings = [];
const seenTitles = new Map();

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

if (urls.length === 0) fail('Sitemap contains no URLs.');
if (new Set(urls).size !== urls.length) fail('Sitemap contains duplicate URLs.');

for (const url of urls) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail(`Invalid sitemap URL: ${url}`);
    continue;
  }

  if (parsed.origin !== siteOrigin) {
    fail(`Unexpected sitemap host: ${url}`);
    continue;
  }

  const file = pageFile(parsed.pathname);
  if (!fs.existsSync(file)) {
    fail(`Sitemap URL has no matching HTML file: ${url} -> ${path.relative(root, file)}`);
    continue;
  }

  const html = fs.readFileSync(file, 'utf8');
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]);
  const descriptionTag = metaTags.find((tag) => /\bname=["']description["']/i.test(tag));
  const description = descriptionTag?.match(/\bcontent=(["'])(.*?)\1/i)?.[2];
  const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .find((tag) => /\brel=["']canonical["']/i.test(tag));
  const canonical = canonicalTag?.match(/\bhref=(["'])(.*?)\1/i)?.[2];
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;

  if (!title) fail(`Missing title: ${url}`);
  else {
    if (seenTitles.has(title)) fail(`Duplicate title shared by ${seenTitles.get(title)} and ${url}: ${title}`);
    else seenTitles.set(title, url);
    if (title.length > 70) warnings.push(`Long title (${title.length} chars): ${url}`);
  }
  if (!description) fail(`Missing meta description: ${url}`);
  else if (description.length < 110 || description.length > 170) warnings.push(`Meta description length ${description.length}: ${url}`);
  if (canonical !== url) fail(`Canonical does not match sitemap URL: ${url} (found ${canonical ?? 'none'})`);
  if (h1Count !== 1) fail(`Expected exactly one H1, found ${h1Count}: ${url}`);
  const robotsTag = metaTags.find((tag) => /\bname=["']robots["']/i.test(tag));
  const robotsContent = robotsTag?.match(/\bcontent=(["'])(.*?)\1/i)?.[2] ?? '';
  if (/\bnoindex\b/i.test(robotsContent)) fail(\`Indexable sitemap page contains noindex: \${url}\`);

  const jsonLd = [...html.matchAll(/<script\s+type=["']application\/ld\+json["']\s*>([\s\S]*?)<\/script>/gi)];
  if (jsonLd.length === 0) fail(`Missing JSON-LD structured data: ${url}`);
  for (const [, raw] of jsonLd) {
    try {
      JSON.parse(raw);
    } catch (error) {
      fail(`Invalid JSON-LD on ${url}: ${error.message}`);
    }
  }

  if (parsed.pathname.startsWith('/guides/') && parsed.pathname !== '/guides/') {
    const graph = jsonLd.flatMap(([, raw]) => {
      try {
        const data = JSON.parse(raw);
        return Array.isArray(data['@graph']) ? data['@graph'] : [data];
      } catch {
        return [];
      }
    });
    const article = graph.find((item) => item['@type'] === 'Article');
    if (!article) fail(`Guide is missing Article structured data: ${url}`);
    else {
      if (!article.author) fail(`Guide is missing an author: ${url}`);
      if (!article.dateModified) fail(`Guide is missing dateModified: ${url}`);
    }
  }

  const internalLinks = [...html.matchAll(/\bhref=["'](\/[^"'#?]*)(?:[?#][^"']*)?["']/gi)].map((match) => match[1]);
  for (const linkPath of internalLinks) {
    if (linkPath.startsWith('//')) continue;
    const target = pageFile(linkPath);
    if (!target || !fs.existsSync(target)) fail(`Broken internal link in ${url}: ${linkPath}`);
  }
}

const llmsPath = path.join(root, 'public', 'llms.txt');
if (!fs.existsSync(llmsPath)) {
  fail('Missing public/llms.txt.');
} else {
  const llms = fs.readFileSync(llmsPath, 'utf8');
  if (llms.trimStart().startsWith('<!doctype html') || llms.trimStart().startsWith('<html')) {
    fail('public/llms.txt contains HTML instead of plain text.');
  }
  if (!llms.includes('https://almanac.helmology.com/')) {
    fail('public/llms.txt is missing the canonical site URL.');
  }
}

const robots = fs.readFileSync(path.join(root, 'public', 'robots.txt'), 'utf8');
if (!robots.includes('Sitemap: https://almanac.helmology.com/sitemap.xml')) {
  fail('robots.txt does not reference the canonical sitemap.');
}

for (const warning of warnings) console.warn(`SEO warning: ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`SEO error: ${error}`);
  console.error(`SEO check failed with ${errors.length} error(s).`);
  process.exit(1);
}

console.log(`SEO check passed: ${urls.length} sitemap URLs, canonical metadata, H1s, JSON-LD and internal links verified.`);

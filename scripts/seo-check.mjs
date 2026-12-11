import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.join(root, 'public');
const siteOrigin = 'https://almanac.helmology.com';
const sitemapPath = path.join(publicRoot, 'sitemap.xml');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
const errors = [];
const warnings = [];
const seenTitles = new Map();
const seenDescriptions = new Map();

function pageFile(pathname) {
  if (pathname === '/') return path.join(root, 'index.html');
  let relative;
  try {
    relative = decodeURIComponent(pathname).replace(/^\\/+/, '');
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

function metaTag(tags, attribute, name) {
  return tags.find((tag) => new RegExp('\\\\b' + attribute + '=["\\\\']' + name + '["\\\\']', 'i').test(tag));
}

function attr(tag, name) {
  return tag?.match(new RegExp('\\\\b' + name + '=["\\\\']([^"\\\\']*)["\\\\']', 'i'))?.[1];
}

const urls = [...sitemap.matchAll(/<url>([\\s\\S]*?)<\\/url>/g)].map(([, block]) => ({
  loc: block.match(/<loc>([^<]+)<\\/loc>/)?.[1],
  lastmod: block.match(/<lastmod>([^<]+)<\\/lastmod>/)?.[1],
}));
if (urls.length === 0) fail('Sitemap contains no URLs.');
const locations = urls.map((item) => item.loc).filter(Boolean);
if (new Set(locations).size !== locations.length) fail('Sitemap contains duplicate URLs.');

for (const item of urls) {
  const url = item.loc;
  if (!url) {
    fail('Sitemap entry is missing <loc>.');
    continue;
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail(`Invalid sitemap URL: ${url}`);
    continue;
  }
  if (parsed.origin !== siteOrigin || parsed.protocol !== 'https:') {
    fail(`Unexpected sitemap URL origin or protocol: ${url}`);
    continue;
  }
  if (parsed.search || parsed.hash) fail(`Sitemap URL must not contain query or hash: ${url}`);
  if (parsed.pathname !== '/' && !parsed.pathname.endsWith('/')) {
    fail(`Sitemap URL should use the trailing-slash convention: ${url}`);
  }
  if (!item.lastmod || !/^\\d{4}-\\d{2}-\\d{2}$/.test(item.lastmod) || Number.isNaN(Date.parse(item.lastmod))) {
    fail(`Missing or invalid ISO date in lastmod: ${url}`);
  }

  const file = pageFile(parsed.pathname);
  if (!file || !fs.existsSync(file)) {
    fail(`Sitemap URL has no matching HTML file: ${url}`);
    continue;
  }
  const html = fs.readFileSync(file, 'utf8');
  const title = html.match(/<title>([\\s\\S]*?)<\\/title>/i)?.[1]?.trim();
  const tags = [...html.matchAll(/<meta\\b[^>]*>/gi)].map((match) => match[0]);
  const description = attr(metaTag(tags, 'name', 'description'), 'content');
  const canonical = attr([...html.matchAll(/<link\\b[^>]*>/gi)].map((match) => match[0]).find((tag) => /\\brel=["']canonical["']/i.test(tag)), 'href');
  const h1Count = (html.match(/<h1\\b/gi) ?? []).length;

  if (!title) fail(`Missing title: ${url}`);
  else {
    if (seenTitles.has(title)) fail(`Duplicate title shared by ${seenTitles.get(title)} and ${url}: ${title}`);
    else seenTitles.set(title, url);
    if (title.length > 65) warnings.push(`Long title (${title.length} chars): ${url}`);
  }
  if (!description) fail(`Missing meta description: ${url}`);
  else {
    if (seenDescriptions.has(description)) fail(`Duplicate description shared by ${seenDescriptions.get(description)} and ${url}`);
    else seenDescriptions.set(description, url);
    if (description.length < 110 || description.length > 170) warnings.push(`Meta description length ${description.length}: ${url}`);
  }
  if (canonical !== url) fail(`Canonical does not match sitemap URL: ${url} (found ${canonical ?? 'none'})`);
  if (h1Count !== 1) fail(`Expected exactly one H1, found ${h1Count}: ${url}`);
  const robots = attr(metaTag(tags, 'name', 'robots'), 'content') ?? '';
  if (/\\bnoindex\\b/i.test(robots)) fail(`Indexable sitemap page contains noindex: ${url}`);

  for (const [property, label] of [['og:title', 'Open Graph title'], ['og:description', 'Open Graph description'], ['og:url', 'Open Graph URL'], ['og:image', 'Open Graph image']]) {
    if (!metaTag(tags, 'property', property)) fail(`Missing ${label}: ${url}`);
  }
  for (const [name, label] of [['twitter:card', 'Twitter card'], ['twitter:title', 'Twitter title'], ['twitter:description', 'Twitter description'], ['twitter:image', 'Twitter image']]) {
    if (!metaTag(tags, 'name', name)) fail(`Missing ${label}: ${url}`);
  }
  const ogUrl = attr(metaTag(tags, 'property', 'og:url'), 'content');
  if (ogUrl !== url) fail(`Open Graph URL does not match canonical: ${url}`);
  const ogImage = attr(metaTag(tags, 'property', 'og:image'), 'content');
  if (ogImage) {
    try {
      const imageUrl = new URL(ogImage);
      if (imageUrl.origin === siteOrigin && !fs.existsSync(path.join(publicRoot, imageUrl.pathname.replace(/^\\/+/, '')))) {
        fail(`Open Graph image is missing locally: ${ogImage}`);
      }
    } catch {
      fail(`Invalid Open Graph image URL: ${ogImage}`);
    }
  }

  for (const [, imageTag] of [...html.matchAll(/<img\\b[^>]*>/gi)]) {
    if (attr(imageTag, 'alt') === undefined) fail(`Image is missing alt text: ${url}`);
  }

  const jsonLd = [...html.matchAll(/<script\\s+type=["']application\\/ld\\+json["']\\s*>([\\s\\S]*?)<\\/script>/gi)];
  if (jsonLd.length === 0) fail(`Missing JSON-LD structured data: ${url}`);
  const graph = [];
  for (const [, raw] of jsonLd) {
    try {
      const data = JSON.parse(raw);
      graph.push(...(Array.isArray(data['@graph']) ? data['@graph'] : [data]));
    } catch (error) {
      fail(`Invalid JSON-LD on ${url}: ${error.message}`);
    }
  }
  if (!graph.some((item) => item['@type'] === 'WebPage')) fail(`Missing WebPage structured data: ${url}`);
  if (parsed.pathname.startsWith('/guides/') && parsed.pathname !== '/guides/') {
    const article = graph.find((item) => item['@type'] === 'Article');
    if (!article) fail(`Guide is missing Article structured data: ${url}`);
    else {
      if (!article.author) fail(`Guide is missing an author: ${url}`);
      if (!article.datePublished) fail(`Guide is missing datePublished: ${url}`);
      if (!article.dateModified) fail(`Guide is missing dateModified: ${url}`);
    }
  }

  const internalLinks = [...html.matchAll(/\\bhref=["'](\\/[^"'#?]*)(?:[?#][^"']*)?["']/gi)].map((match) => match[1]);
  for (const linkPath of internalLinks) {
    if (linkPath.startsWith('//')) continue;
    const target = pageFile(linkPath);
    if (!target || !fs.existsSync(target)) fail(`Broken internal link in ${url}: ${linkPath}`);
  }
}

const llmsPath = path.join(publicRoot, 'llms.txt');
if (!fs.existsSync(llmsPath)) fail('Missing public/llms.txt.');
else {
  const llms = fs.readFileSync(llmsPath, 'utf8');
  if (llms.trimStart().startsWith('<!doctype html') || llms.trimStart().startsWith('<html')) fail('public/llms.txt contains HTML instead of plain text.');
  if (!llms.includes(siteOrigin + '/')) fail('public/llms.txt is missing the canonical site URL.');
}
const robotsPath = path.join(publicRoot, 'robots.txt');
if (!fs.existsSync(robotsPath)) fail('Missing public/robots.txt.');
else if (!fs.readFileSync(robotsPath, 'utf8').includes('Sitemap: ' + siteOrigin + '/sitemap.xml')) fail('robots.txt does not reference the canonical sitemap.');

for (const warning of warnings) console.warn(`SEO warning: ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`SEO error: ${error}`);
  console.error(`SEO check failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`SEO check passed: ${urls.length} URLs, unique titles/descriptions, canonical metadata, social tags, JSON-LD, sitemap dates and internal links verified.`);

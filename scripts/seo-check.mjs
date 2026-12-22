import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.join(root, 'public');
const siteOrigin = 'https://almanac.helmology.com';
const sitemap = fs.readFileSync(path.join(publicRoot, 'sitemap.xml'), 'utf8');
const errors = [];
const warnings = [];
const seenTitles = new Map();
const seenDescriptions = new Map();

function fail(message) { errors.push(message); }
function readAttr(tag, name) {
  return tag?.match(new RegExp("\\b" + name + "=\"([^\"]*)\"", 'i'))?.[1];
}
function findMeta(tags, attribute, value) {
  return tags.find((tag) => new RegExp("\\b" + attribute + "=\"" + value + "\"", 'i').test(tag));
}
function pageFile(pathname) {
  if (pathname === '/') return path.join(root, 'index.html');
  let relative;
  try { relative = decodeURIComponent(pathname).replace(/^\/+/, ''); }
  catch { return null; }
  const candidate = pathname.endsWith('/')
    ? path.join(publicRoot, relative, 'index.html')
    : path.join(publicRoot, relative);
  const resolved = path.resolve(candidate);
  return resolved.startsWith(publicRoot + path.sep) ? resolved : null;
}

const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({
  loc: block.match(/<loc>([^<]+)<\/loc>/)?.[1],
  lastmod: block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1],
}));
const urls = entries.map((entry) => entry.loc).filter(Boolean);
if (!urls.length) fail('Sitemap contains no URLs.');
if (new Set(urls).size !== urls.length) fail('Sitemap contains duplicate URLs.');

// Keep the complete educational library discoverable through both the sitemap and Guides index.
const guideIndex = fs.readFileSync(path.join(publicRoot, 'guides', 'index.html'), 'utf8');
for (const pathname of ["/guides/gha-sha-declination/","/guides/latitude-longitude-celestial-navigation/","/guides/sun-sights/","/guides/star-sight-planning/","/guides/sight-reduction-intercept-method/","/guides/compass-error-calculations/","/guides/twilight-calculations/","/knowledge/compass-corrections/","/knowledge/gha-sha-declination/","/knowledge/latitude-longitude/","/knowledge/sight-reduction/","/knowledge/sun-and-star-sights/","/knowledge/twilight-planning/"]) {
  const canonicalUrl = siteOrigin + pathname;
  if (!urls.includes(canonicalUrl)) fail('Article missing from sitemap: ' + canonicalUrl);
  if (!guideIndex.includes('href="' + pathname + '"')) fail('Article missing from Guides index: ' + pathname);
}
const aboutTab = fs.readFileSync(path.join(root, 'src', 'components', 'AboutTab.tsx'), 'utf8');
if (!aboutTab.includes('https://almanac.helmology.com/guides/')) fail('In-app About tab is missing the Guides library link.');

// Keep concise knowledge references connected to their longer practical guides in both directions.
const relatedArticlePairs = [
  ['/knowledge/compass-corrections/', '/guides/compass-error-calculations/'],
  ['/knowledge/gha-sha-declination/', '/guides/gha-sha-declination/'],
  ['/knowledge/latitude-longitude/', '/guides/latitude-longitude-celestial-navigation/'],
  ['/knowledge/sight-reduction/', '/guides/sight-reduction-intercept-method/'],
  ['/knowledge/sun-and-star-sights/', '/guides/sun-sights/'],
  ['/knowledge/sun-and-star-sights/', '/guides/star-sight-planning/'],
  ['/knowledge/twilight-planning/', '/guides/twilight-calculations/'],
];
for (const [knowledgePath, guidePath] of relatedArticlePairs) {
  const knowledgeHtml = fs.readFileSync(pageFile(knowledgePath), 'utf8');
  const guideHtml = fs.readFileSync(pageFile(guidePath), 'utf8');
  if (!knowledgeHtml.includes('href="' + guidePath + '"')) fail('Knowledge article missing practical guide link: ' + knowledgePath + ' -> ' + guidePath);
  if (!guideHtml.includes('href="' + knowledgePath + '"')) fail('Practical guide missing knowledge reference link: ' + guidePath + ' -> ' + knowledgePath);
}

for (const entry of entries) {
  const url = entry.loc;
  if (!url) { fail('Sitemap entry is missing <loc>.'); continue; }
  let parsed;
  try { parsed = new URL(url); }
  catch { fail('Invalid sitemap URL: ' + url); continue; }
  if (parsed.origin !== siteOrigin || parsed.protocol !== 'https:') fail('Unexpected sitemap URL: ' + url);
  if (parsed.search || parsed.hash) fail('Sitemap URL contains query or hash: ' + url);
  if (parsed.pathname !== '/' && !parsed.pathname.endsWith('/')) fail('Sitemap URL should end in a slash: ' + url);
  if (!entry.lastmod || !/^\d{4}-\d{2}-\d{2}$/.test(entry.lastmod) || Number.isNaN(Date.parse(entry.lastmod))) fail('Missing or invalid lastmod date: ' + url);

  const file = pageFile(parsed.pathname);
  if (!file || !fs.existsSync(file)) { fail('Sitemap URL has no matching HTML file: ' + url); continue; }
  const html = fs.readFileSync(file, 'utf8');
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const tags = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]);
  const description = readAttr(findMeta(tags, 'name', 'description'), 'content');
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((match) => match[0]);
  const canonical = readAttr(links.find((tag) => /\brel="canonical"/i.test(tag)), 'href');
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;

  if (!title) fail('Missing title: ' + url);
  else {
    if (seenTitles.has(title)) fail('Duplicate title: ' + url + ' and ' + seenTitles.get(title));
    else seenTitles.set(title, url);
    if (title.length > 65) warnings.push('Long title (' + title.length + '): ' + url);
  }
  if (!description) fail('Missing meta description: ' + url);
  else {
    if (seenDescriptions.has(description)) fail('Duplicate meta description: ' + url);
    else seenDescriptions.set(description, url);
    if (description.length < 110 || description.length > 170) warnings.push('Meta description length ' + description.length + ': ' + url);
  }
  if (canonical !== url) fail('Canonical mismatch: ' + url + ' (found ' + (canonical || 'none') + ')');
  if (h1Count !== 1) fail('Expected one H1, found ' + h1Count + ': ' + url);
  if (/\bnoindex\b/i.test(readAttr(findMeta(tags, 'name', 'robots'), 'content') || '')) fail('Sitemap page has noindex: ' + url);

  for (const property of ['og:title', 'og:description', 'og:url', 'og:image']) {
    if (!findMeta(tags, 'property', property)) fail('Missing ' + property + ': ' + url);
  }
  for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
    if (!findMeta(tags, 'name', name)) fail('Missing ' + name + ': ' + url);
  }
  if (readAttr(findMeta(tags, 'property', 'og:url'), 'content') !== url) fail('og:url mismatch: ' + url);
  const ogImage = readAttr(findMeta(tags, 'property', 'og:image'), 'content');
  if (ogImage) {
    try {
      const imageUrl = new URL(ogImage);
      if (imageUrl.origin === siteOrigin && !fs.existsSync(path.join(publicRoot, imageUrl.pathname.replace(/^\/+/, '')))) fail('Missing Open Graph image: ' + ogImage);
    } catch { fail('Invalid Open Graph image URL: ' + ogImage); }
  }
  for (const [, imageTag] of html.matchAll(/<img\b[^>]*>/gi)) {
    if (readAttr(imageTag, 'alt') === undefined) fail('Image missing alt text: ' + url);
  }

  const graph = [];
  const jsonLd = [...html.matchAll(/<script\s+type="application\/ld\+json"\s*>([\s\S]*?)<\/script>/gi)];
  if (!jsonLd.length) fail('Missing JSON-LD: ' + url);
  for (const [, raw] of jsonLd) {
    try {
      const data = JSON.parse(raw);
      graph.push(...(Array.isArray(data['@graph']) ? data['@graph'] : [data]));
    } catch (error) { fail('Invalid JSON-LD on ' + url + ': ' + error.message); }
  }
  if (!graph.some((item) => item['@type'] === 'WebPage')) fail('Missing WebPage schema: ' + url);
  if (parsed.pathname.startsWith('/guides/') && parsed.pathname !== '/guides/') {
    const article = graph.find((item) => item['@type'] === 'Article');
    if (!article?.author) fail('Guide missing Article author: ' + url);
    if (!article?.datePublished || !article?.dateModified) fail('Guide missing publication/update dates: ' + url);
  }

  const internalLinks = [...html.matchAll(/\bhref="(\/[^"'#?]*)(?:[?#][^"]*)?"/gi)].map((match) => match[1]);
  for (const linkPath of internalLinks) {
    const target = pageFile(linkPath);
    if (!target || !fs.existsSync(target)) fail('Broken internal link in ' + url + ': ' + linkPath);
  }
}

const llmsPath = path.join(publicRoot, 'llms.txt');
if (!fs.existsSync(llmsPath)) fail('Missing public/llms.txt.');
else if (!fs.readFileSync(llmsPath, 'utf8').includes(siteOrigin + '/')) fail('llms.txt missing canonical site URL.');
const robotsPath = path.join(publicRoot, 'robots.txt');
if (!fs.existsSync(robotsPath)) fail('Missing public/robots.txt.');
else if (!fs.readFileSync(robotsPath, 'utf8').includes('Sitemap: ' + siteOrigin + '/sitemap.xml')) fail('robots.txt does not reference the canonical sitemap.');

for (const warning of warnings) console.warn('SEO warning: ' + warning);
if (errors.length) {
  for (const error of errors) console.error('SEO error: ' + error);
  console.error('SEO check failed with ' + errors.length + ' error(s).');
  process.exit(1);
}
console.log('SEO check passed: ' + urls.length + ' sitemap URLs, unique metadata, social tags, schema, assets, dates and internal links verified.');

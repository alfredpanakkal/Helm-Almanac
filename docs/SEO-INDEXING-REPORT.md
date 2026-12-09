# Google Indexing Readiness — Helm Almanac

Repository-side indexing work is complete. Anything requiring Google account access is listed at the end.

## What the repository now guarantees

- **Crawl permissions.** `robots.txt` allows all user agents and points to the production sitemap.
- **Sitemap.** `https://almanac.helmology.com/sitemap.xml` lists all 14 intended indexable URLs (app home, 5 landing pages, guides index, 7 guides, About) with `lastmod` dates. No parameter, duplicate or non-indexable URLs are listed.
- **Canonicals.** Every page has a unique self-referencing canonical on `https://almanac.helmology.com`. No page emits a second canonical signal; there are no cross-domain duplicates in the repo.
- **Duplicate control.** The SPA serves one HTML shell at `/`; static pages each have unique titles, descriptions and content. The legacy Vercel domain is referenced nowhere; once the old domain 308-redirects (account-side), no duplicate origin remains.
- **Metadata.** 14 unique title tags and meta descriptions; OG/Twitter tags complete on every page with a 1200×630 image.
- **Crawler-visible content.** All navigation, content and links on the static pages are plain HTML — no JS required. The app shell also carries server-rendered heading, description and link list inside `<div id="root">`.

## URL inventory checked for indexability

| URL | Canonical | Indexable | Notes |
| --- | --- | --- | --- |
| `/` | self | yes | SPA home, SoftwareApplication schema |
| `/nautical-almanac/` | self | yes | WebPage + FAQPage schema |
| `/celestial-navigation/` | self | yes | WebPage + FAQPage schema |
| `/star-chart/` | self | yes | WebPage + FAQPage schema |
| `/compass-error/` | self | yes | WebPage + FAQPage schema |
| `/about/` | self | yes | WebPage schema |
| `/guides/` | self | yes | WebPage schema, links all 7 articles |
| `/guides/…` (7 articles) | self | yes | Article + WebPage + BreadcrumbList schema |

All pages return static HTML (HTTP 200 expected on Cloudflare Workers static asset hosting; `not_found_handling: single-page-application` covers deep links).

## Remaining actions requiring Search Console access

1. **Verify the production property.** Add `https://almanac.helmology.com` as a *Domain* property (DNS TXT) or *URL prefix* property. The repository already includes the `google-site-verification` meta tag in `index.html`; if the existing verification token belongs to the old property, replace it with the token from the new property after adding the property. URL-prefix verification via the existing meta tag needs no DNS change.
2. **Submit the sitemap.** Search Console → Sitemaps → enter `https://almanac.helmology.com/sitemap.xml`.
3. **Request indexing** for a handful of key URLs after deployment (home, `/nautical-almanac/`, `/guides/`) using URL Inspection → Request indexing.
4. **Redirect the legacy domain.** In the Vercel dashboard, add a 308 redirect from `helmalmanac.vercel.app` to `https://almanac.helmology.com` (or remove the domain from the Vercel project). Until then the old origin serves duplicate content; Google may keep it in the index.
5. **Monitor.** After ~2 weeks, review Coverage/Page indexing and the Core Web Vitals report; resubmit any URL discovered as "Crawled – currently not indexed".

No DNS, hosting or Cloudflare configuration was changed as part of this work.

# Maritime Content Inventory and Discovery Audit

Date: 2026-12-22  
Branch baseline: `build/integration` at the Phase 1 merge baseline  
Scope: public guide and knowledge HTML pages, public About page, in-app About tab, and sitemap. This is a content/discovery audit only; no article was deleted or rewritten.

## Inventory

There are 13 standalone educational articles: seven under `/guides/` and six under `/knowledge/`.

| Section | URL | Main subject | Current discovery |
|---|---|---|---|
| Guides | `/guides/gha-sha-declination/` | GHA, SHA, declination, LHA and worked star example | Guides index + sitemap |
| Guides | `/guides/latitude-longitude-celestial-navigation/` | Geographic position, circles of equal altitude, assumed position | Guides index + sitemap |
| Guides | `/guides/sun-sights/` | Sun observations, Hs-to-Ho, noon sight and position line | Guides index + sitemap; About page link |
| Guides | `/guides/star-sight-planning/` | Star selection and twilight observation sequence | Guides index + sitemap |
| Guides | `/guides/sight-reduction-intercept-method/` | Hc, Zn, intercept and plotting workflow | Guides index + sitemap |
| Guides | `/guides/compass-error-calculations/` | Variation, deviation, CDMVT and azimuth checks | Guides index + sitemap |
| Guides | `/guides/twilight-calculations/` | Civil, nautical and astronomical twilight planning | Guides index + sitemap |
| Knowledge | `/knowledge/compass-corrections/` | Variation/deviation, correction application and FAQs | Not linked from Guides index or sitemap |
| Knowledge | `/knowledge/gha-sha-declination/` | Celestial coordinates and FAQs | Not linked from Guides index or sitemap |
| Knowledge | `/knowledge/latitude-longitude/` | Terrestrial coordinates, notation and assumed position | Not linked from Guides index or sitemap |
| Knowledge | `/knowledge/sight-reduction/` | Intercept method, toward/away logic and FAQs | Not linked from Guides index or sitemap |
| Knowledge | `/knowledge/sun-and-star-sights/` | Taking sights, Hs-to-Ho, noon and twilight observations | Not linked from Guides index or sitemap |
| Knowledge | `/knowledge/twilight-planning/` | Twilight windows, observation planning and FAQs | Not linked from Guides index or sitemap |

## Findings

### F1 — Six knowledge URLs are not discoverable through the sitemap or main guide index
The sitemap contains the seven guide article URLs and the Guides index, but none of the six `/knowledge/` article URLs. The Guides index lists only its seven guide pages. The in-app About tab has no article-library link or article inventory. The public About page links to the Guides index and one Sun-sights guide, but not to the knowledge section.

**Impact:** the knowledge pages are less discoverable through the site's primary navigation and sitemap, despite having canonical URLs and substantive content.

**Recommended action:** retain all 13 URLs, add a clear knowledge/article section to the Guides index (with all six knowledge pages represented), and add all six canonical knowledge URLs to the sitemap. Add a compact link from the in-app About tab to the public Guides index. Avoid duplicating full article text inside the app.

### F2 — Six topic pairs overlap, but are not proven exact duplicates
The following pairs cover the same broad subject:

| Guide page | Related knowledge page | Distinguishing emphasis observed from titles and section headings |
|---|---|---|
| `/guides/compass-error-calculations/` | `/knowledge/compass-corrections/` | Guide includes worked course/bearing examples, amplitudes and gyro comparison; knowledge page emphasizes applying corrections and FAQs. |
| `/guides/gha-sha-declination/` | `/knowledge/gha-sha-declination/` | Guide includes LHA, reference data and practice; knowledge page emphasizes conceptual coordinate framing and FAQs. |
| `/guides/latitude-longitude-celestial-navigation/` | `/knowledge/latitude-longitude/` | Guide explains circles of equal altitude and meridian passage; knowledge page emphasizes notation and coordinate edge cases. |
| `/guides/sight-reduction-intercept-method/` | `/knowledge/sight-reduction/` | Guide has a longer step-by-step numerical walkthrough and plotting; knowledge page explains toward/away logic and FAQs. |
| `/guides/sun-sights/` + `/guides/star-sight-planning/` | `/knowledge/sun-and-star-sights/` | Guides split Sun and star workflows; knowledge page provides a combined overview and correction FAQs. |
| `/guides/twilight-calculations/` + `/guides/star-sight-planning/` | `/knowledge/twilight-planning/` | Guides cover twilight calculation and star-round execution separately; knowledge page gives a shorter planning overview and FAQs. |

This inventory and heading-level comparison does not establish verbatim or paragraph-level duplication. Do not delete, redirect, canonicalize one URL to another, or merge articles based only on topic overlap.

**Recommended action:** position the Guides pages as detailed worked guides and the Knowledge pages as concise explainers/FAQ references. Add reciprocal “Related reading” links where useful. Only consolidate text after a separate full-body comparison confirms duplicated passages and an editorial decision is made.

### F3 — Public About and in-app About have different roles and both need a discovery path
The public About page already covers author, methodology, references, limitations and project links. The in-app About tab covers getting started, offline use, safety and accuracy verification. Neither currently exposes the full article inventory. They should link to the existing Guides index rather than repeat the content.

### F4 — Existing SEO foundations are present
All inspected guide and knowledge article pages have page titles, descriptions and self-referencing canonical URLs. The Guides index and public About page also have canonical metadata and structured data. The sitemap currently includes the Guides index and seven guide URLs, but omits the six knowledge URLs. This audit did not validate deployed HTTP responses, robots directives, sitemap fetchability, or Google indexing status.

## Recommended implementation order

1. **Discovery:** add a compact Knowledge section to `/guides/`, listing the six existing knowledge URLs with distinct descriptions; retain the seven detailed guide cards.
2. **Sitemap:** add the six existing `/knowledge/` canonical URLs without changing any existing entry.
3. **In-app About:** add one compact link to `/guides/`; do not embed article content or create a new navigation system.
4. **Cross-links:** add reciprocal links only where the paired page offers genuinely useful additional depth.
5. **Verification:** add tests for all 13 article URLs in the sitemap and Guides index, canonical consistency, and preservation of existing URLs. Run full CI and inspect the preview on mobile and desktop.

## Non-goals and safeguards

- Do not delete or rename any article or URL.
- Do not add a CMS, backend, cloud integration, dependency or runtime fetch.
- Do not duplicate full article content in the app.
- Do not assume similar topics are duplicate content without paragraph-level evidence.
- Do not alter navigation calculation or local/offline data behaviour.
- Do not claim Google indexing or production deployment without live verification.

## Audit outcome

**Content inventory complete.** Seven guide pages are currently surfaced in the Guides index and sitemap; six knowledge pages are published with self-canonical metadata but absent from those primary discovery surfaces. The next implementation should prioritize discovery and sitemap completeness, not content deletion.
